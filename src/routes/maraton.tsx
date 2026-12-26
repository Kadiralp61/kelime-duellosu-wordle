import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  evaluateGuess,
  isAllCorrect,
  letters,
  parseResult,
  trUpper,
  TR_LETTERS,
  type LetterResult,
} from "@/lib/game";
import { pickWord } from "@/lib/solo-words";
import { stageConfig } from "@/lib/marathon";
import {
  finishMarathonRun,
  startMarathonStage,
  submitMarathonGuess,
} from "@/lib/marathon.functions";
import { supabase } from "@/integrations/supabase/client";
import { pageTitle, canonicalLink, BRAND } from "@/config/brand";
import { describeError, errorCode } from "@/lib/messages";
import { Clock3, Coins, Flag, Flame, Play, RotateCcw, Trophy } from "lucide-react";
import { ConfettiBurst } from "@/components/confetti-burst";

const MAX_GUESSES = 6;
const MAX_REWARDED_STAGES = 15;

export const Route = createFileRoute("/maraton")({
  head: () => ({
    meta: [
      { title: pageTitle("Maraton") },
      {
        name: "description",
        content: `${BRAND.name} Maraton modu: süreye karşı aşama aşama kelime çöz, altın kazan.`,
      },
      { property: "og:title", content: pageTitle("Maraton") },
    ],
    links: [canonicalLink("/maraton")],
  }),
  component: MarathonPage,
});

type Row = { guess: string; result: LetterResult[] };
type Status = "idle" | "playing" | "won_stage" | "lost" | "timeout";

function rewardForStages(passed: number): number {
  let total = 0;
  for (let i = 1; i <= passed; i++) total += stageConfig(i).reward;
  return total;
}

function formatTime(totalSeconds: number): string {
  const m = Math.floor(Math.max(0, totalSeconds) / 60);
  const s = Math.max(0, totalSeconds) % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function newRunId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `run_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  }
}

function MarathonPage() {
  const submitRun = useServerFn(finishMarathonRun);
  const beginStage = useServerFn(startMarathonStage);
  const sendGuess = useServerFn(submitMarathonGuess);

  // Giriş yapmış oyuncuda kelime ve sonuçlar sunucudadır; konukta null kalır.
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [userId, setUserId] = useState<string | null>(null);
  const [runId, setRunId] = useState<string>(() => newRunId());
  const [stage, setStage] = useState(1);
  const [passed, setPassed] = useState(0);
  const [target, setTarget] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [current, setCurrent] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [flipRow, setFlipRow] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(150);
  const [usedWords, setUsedWords] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    goldEarned: number;
    rewarded: boolean;
    rewardedRunsToday: number;
  } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const config = useMemo(() => stageConfig(stage), [stage]);
  const wordLen = config.length;

  useEffect(() => {
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setUserId(data.session?.user.id ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setUserId(session?.user.id ?? null);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const finishRun = useCallback(
    async () => {
      if (!sessionId) return;
      setSubmitting(true);
      setSubmitError(null);
      try {
        const res = await submitRun({ data: { runId } });
        setPassed(res.stagesPassed);
        setTarget(res.target);
        setSubmitResult({
          goldEarned: res.goldEarned,
          rewarded: res.rewarded,
          rewardedRunsToday: res.rewardedRunsToday,
        });
      } catch (e) {
        setSubmitError(describeError(e, "Ödül kaydedilemedi."));
      } finally {
        setSubmitting(false);
      }
    },
    [runId, sessionId, submitRun],
  );

  // Timer
  useEffect(() => {
    if (status !== "playing") return;
    if (timeLeft <= 0) {
      setStatus("timeout");
      return;
    }
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [status, timeLeft]);

  // When time hits 0 while playing
  useEffect(() => {
    if (status === "playing" && timeLeft <= 0) {
      setStatus("timeout");
    }
  }, [status, timeLeft]);

  // Submit on end
  const ended = status === "lost" || status === "timeout";
  const submittedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!ended) return;
    if (submittedRef.current === runId) return;
    submittedRef.current = runId;
    void finishRun();
  }, [ended, finishRun, runId]);

  async function startStage(nextStage: number, carryUsed: string[], nextRunId?: string) {
    if (busy) return;
    const cfg = stageConfig(nextStage);
    let word: string;
    let nextSession: string | null = null;
    setBusy(true);
    try {
      let online = Boolean(sessionId);
      if (nextRunId) online = Boolean((await supabase.auth.getSession()).data.session);
      if (online) {
        const res = await beginStage({ data: { runId: nextRunId ?? runId, stage: nextStage } });
        nextSession = res.sessionId;
        word = "?".repeat(cfg.length);
      } else {
        word = pickWord(cfg.length, cfg.difficulty, carryUsed);
      }
    } catch (e) {
      setErr(describeError(e, "Aşama başlatılamadı. Tekrar dene."));
      return;
    } finally {
      setBusy(false);
    }
    setSessionId(nextSession);
    const actualRunId = nextRunId ?? runId;
    if (nextRunId) setRunId(nextRunId);
    setStage(nextStage);
    setTarget(word);
    setRows([]);
    setCurrent("");
    setStatus("playing");
    setFlipRow(null);
    setErr(null);
    setTimeLeft(cfg.seconds);
    setUsedWords((prev) => {
      const base = nextRunId ? [] : prev;
      return [...base, word].slice(-60);
    });
    if (nextRunId) {
      setPassed(0);
      setSubmitResult(null);
      setSubmitError(null);
      submittedRef.current = null;
    }
    // ensure runId state is aligned
    if (actualRunId !== runId && !nextRunId) setRunId(actualRunId);
  }

  function startRun() {
    void startStage(1, [], newRunId());
  }

  const isValidShape = useCallback(
    (w: string) => {
      const ls = letters(w);
      if (ls.length !== wordLen) return false;
      return ls.every((c) => TR_LETTERS.includes(c));
    },
    [wordLen],
  );

  const submitGuess = useCallback(async () => {
    if (status !== "playing" || !target || busy) return;
    const g = trUpper(current);
    if (!isValidShape(g)) {
      setErr(`${wordLen} harfli Türkçe bir kelime gir.`);
      return;
    }
    setErr(null);
    let result: LetterResult[];
    if (sessionId) {
      setBusy(true);
      try {
        const res = await sendGuess({ data: { sessionId, guess: g } });
        result = parseResult(res.result);
      } catch (e) {
        if (errorCode(e) === "TIME_UP") setStatus("timeout");
        else setErr(describeError(e, "Tahmin gönderilemedi. Tekrar dene."));
        return;
      } finally {
        setBusy(false);
      }
    } else {
      result = evaluateGuess(g, target);
    }
    const next = [...rows, { guess: g, result }];
    setRows(next);
    setFlipRow(next.length - 1);
    setCurrent("");

    if (isAllCorrect(result)) {
      const newPassed = passed + 1;
      setPassed(newPassed);
      setStatus("won_stage");
      return;
    }
    if (next.length >= MAX_GUESSES) {
      setStatus("lost");
    }
  }, [busy, current, isValidShape, passed, rows, sendGuess, sessionId, status, target, wordLen]);

  const onKey = useCallback(
    (k: string) => {
      if (status !== "playing" || busy) return;
      if (k === "ENTER") {
        void submitGuess();
        return;
      }
      if (k === "BACK") {
        setCurrent((c) => letters(c).slice(0, -1).join(""));
        return;
      }
      setCurrent((c) => {
        const ls = letters(c);
        if (ls.length >= wordLen) return c;
        return c + k;
      });
    },
    [busy, status, submitGuess, wordLen],
  );

  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if (status !== "playing") return;
      if (e.key === "Enter") onKey("ENTER");
      else if (e.key === "Backspace") onKey("BACK");
      else if (e.key.length === 1) {
        const up = trUpper(e.key);
        if (up.length === 1 && /[A-ZÇĞİÖŞÜ]/.test(up)) onKey(up);
      }
    }
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onKey, status]);

  const keyState = useMemo(() => {
    const state: Record<string, LetterResult> = {};
    for (const row of rows) {
      const ls = letters(row.guess);
      ls.forEach((ch, i) => {
        const prev = state[ch];
        const cur = row.result[i];
        if (prev === "correct") return;
        if (prev === "present" && cur === "absent") return;
        state[ch] = cur;
      });
    }
    return state;
  }, [rows]);

  const potentialGold = rewardForStages(passed);
  const nextReward = stageConfig(stage + 1).reward;
  const rewardCapped = !userId ? false : (submitResult?.rewardedRunsToday ?? 0) > 15;

  // Idle screen
  if (status === "idle") {
    return (
      <main className="min-h-full px-4 py-10 pt-20">
        <div className="mx-auto max-w-lg card-soft p-7 sm:p-8 text-center animate-fade-in">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F5B027]/15 text-[#F5B027]">
            <Flame className="h-7 w-7" />
          </div>
          <h1 className="text-3xl font-extrabold text-white">Maraton</h1>
          <p className="mt-2 text-sm text-[#B8B2C6]">
            Süreye karşı aşama aşama kelime çöz. Her aşama biraz daha zorlaşır.
          </p>

          <div className="mt-6 grid grid-cols-3 gap-3 text-left">
            <InfoBox label="İlk 3 aşama" value="2.5 dk" />
            <InfoBox label="Sonraki aşamalar" value="2 dk" />
            <InfoBox label="Tahmin hakkı" value="6" />
          </div>

          <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left">
            <p className="text-xs font-bold uppercase tracking-wider text-[#9E98A8] mb-2">Ödül</p>
            <ul className="space-y-1.5 text-sm text-[#D7D2E2]">
              <li>• 1-3. aşama: her biri <span className="text-[#F5B027] font-semibold">3 altın</span></li>
              <li>• 4. aşamadan itibaren: her biri <span className="text-[#F5B027] font-semibold">5 altın</span></li>
              <li>• Günde en fazla <span className="font-semibold text-white">15 koşu</span> ödül verir (sonrası pratik)</li>
            </ul>
          </div>

          {!userId && (
            <p className="mt-4 text-xs text-[#F7CC72] bg-[#F5B027]/10 border border-[#F5B027]/20 rounded-xl px-3 py-2">
              Giriş yapmadan oynayabilirsin, ama altın kazanmak için giriş yapmalısın.
            </p>
          )}

          {err && <p className="mt-4 text-xs text-[#ffb0b0]">{err}</p>}

          <button
            onClick={startRun}
            disabled={busy}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#F5B027] px-6 py-3.5 text-sm font-extrabold text-[#18141E] hover:brightness-105 transition"
          >
            <Play className="h-4 w-4" />
            Maratona Başla
          </button>

          <Link to="/" className="mt-4 inline-block text-sm text-[#9E98A8] hover:text-white">
            ← Ana sayfa
          </Link>
        </div>
      </main>
    );
  }

  // End screen
  if (ended) {
    const reason = status === "timeout" ? "Süre doldu" : "Hakların bitti";
    return (
      <main className="min-h-full px-4 py-10 pt-20 overflow-y-auto">
        <div className="mx-auto max-w-lg card-soft p-7 sm:p-8 text-center animate-fade-in">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/8 text-[#F5B027]">
            <Flag className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">Maraton Bitti</h1>
          <p className="mt-1 text-sm text-[#B8B2C6]">{reason}</p>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/[0.04] border border-white/8 p-4">
              <div className="text-3xl font-extrabold text-white">{passed}</div>
              <div className="text-[11px] uppercase tracking-wider text-[#9E98A8] mt-1">Geçilen aşama</div>
            </div>
            <div className="rounded-2xl bg-[#F5B027]/10 border border-[#F5B027]/20 p-4">
              <div className="text-3xl font-extrabold text-[#F5B027]">+{potentialGold}</div>
              <div className="text-[11px] uppercase tracking-wider text-[#9E98A8] mt-1">Kazanılan altın</div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl bg-white/[0.03] border border-white/8 p-4 text-left space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#9E98A8]">Doğru kelime</span>
              <span className="font-bold tracking-[0.2em] text-white">{target}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#9E98A8]">Ulaşılan aşama</span>
              <span className="font-semibold text-white">{stage}. aşama ({config.length} harf)</span>
            </div>
          </div>

          <div className="mt-4">
            {!userId && (
              <p className="text-xs text-[#F7CC72] bg-[#F5B027]/10 border border-[#F5B027]/20 rounded-xl px-3 py-2">
                Giriş yapmadığın için bu koşunun altını kaydedilmedi.{" "}
                <Link to="/profile" className="underline font-semibold">Giriş yap</Link>
              </p>
            )}
            {userId && submitting && (
              <p className="text-xs text-[#9E98A8]">Ödül kaydediliyor...</p>
            )}
            {userId && !submitting && submitResult && (
              <div className={`text-sm rounded-xl px-3 py-3 border ${submitResult.rewarded ? "bg-[#F5B027]/10 border-[#F5B027]/20 text-[#F7CC72]" : "bg-white/[0.04] border-white/10 text-[#D7D2E2]"}`}>
                {submitResult.rewarded ? (
                  <span><span className="font-bold">+{submitResult.goldEarned} altın</span> cüzdanına eklendi. (Bugün ödüllü koşu: {submitResult.rewardedRunsToday}/15)</span>
                ) : (
                  <span>Bu koşu kaydedildi ama ödül verilmedi (günlük 15 ödüllü koşu sınırına ulaştın). Pratik oynamaya devam edebilirsin.</span>
                )}
              </div>
            )}
            {userId && !submitting && submitError && (
              <p className="text-xs text-[#ff9b9b] bg-[#3a1f28] border border-[#7a3142] rounded-xl px-3 py-2">
                {submitError}
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-3">
            <button
              onClick={startRun}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F5B027] px-6 py-3.5 text-sm font-extrabold text-[#18141E] hover:brightness-105 transition"
            >
              <RotateCcw className="h-4 w-4" />
              Tekrar Dene
            </button>
            <div className="flex items-center justify-center gap-4 text-sm">
              <Link to="/liderlik" className="text-[#CBB7FF] hover:text-white">Liderlik</Link>
              <Link to="/" className="text-[#9E98A8] hover:text-white">Ana sayfa</Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  // Playing / won_stage
  const showStageClear = status === "won_stage";

  return (
    <main className="h-full min-h-0 overflow-y-auto px-4 py-4 pt-4 sm:pt-6 relative">
      <ConfettiBurst show={status === "won_stage"} />
      <div className="mx-auto max-w-xl">
        {/* Top bar */}
        <div className="mb-4 flex items-center justify-between gap-3">
          <Link to="/" className="text-sm text-[#9E98A8] hover:text-white">← Çık</Link>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] border border-white/10 px-3 py-1.5 text-xs font-semibold text-white">
              <Trophy className="h-3.5 w-3.5 text-[#F5B027]" />
              Aşama {stage}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] border border-white/10 px-3 py-1.5 text-xs font-semibold text-white">
              <Coins className="h-3.5 w-3.5 text-[#F5B027]" />
              {potentialGold}
            </span>
          </div>
          <div className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border ${timeLeft <= 15 ? "bg-[#3a1f28] border-[#7a3142] text-[#ffb0b0]" : "bg-white/[0.06] border-white/10 text-white"}`}>
            <Clock3 className="h-3.5 w-3.5" />
            {formatTime(timeLeft)}
          </div>
        </div>

        <div className="card-soft p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#CBB7FF]">
                {config.length} harf • {config.difficulty}
              </p>
              <h2 className="text-lg font-extrabold text-white mt-1">Kelimeyi bul</h2>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-[#9E98A8]">Geçilen</p>
              <p className="text-xl font-extrabold text-[#F5B027]">{passed}</p>
            </div>
          </div>

          {/* Grid */}
          <div className="flex flex-col items-center gap-2">
            {Array.from({ length: MAX_GUESSES }).map((_, rowIdx) => {
              const row = rows[rowIdx];
              const isCurrent = rowIdx === rows.length && status === "playing";
              const guess = row ? row.guess : isCurrent ? current : "";
              const guessLetters = letters(guess).concat(Array(Math.max(0, wordLen - letters(guess).length)).fill(""));
              return (
                <div key={rowIdx} className="flex gap-2">
                  {Array.from({ length: wordLen }).map((__, colIdx) => {
                    const ch = guessLetters[colIdx] || "";
                    const res = row?.result[colIdx];
                    let cls = "bg-[#2f2a39] border border-white/10 text-white";
                    if (res === "correct") cls = "bg-[#538d4e] border-[#538d4e] text-white";
                    else if (res === "present") cls = "bg-[#b59f3b] border-[#b59f3b] text-white";
                    else if (res === "absent") cls = "bg-[#3a3a3c] border-[#3a3a3c] text-white";
                    else if (ch) cls = "bg-[#3a3447] border-white/25 text-white";
                    const size = wordLen >= 7 ? "h-10 w-10 sm:h-12 sm:w-12 text-lg" : "h-12 w-12 sm:h-14 sm:w-14 text-xl";
                    return (
                      <div
                        key={colIdx}
                        className={`${size} rounded-xl flex items-center justify-center font-extrabold uppercase transition ${cls} ${flipRow === rowIdx ? "animate-flip-in" : ""}`}
                        style={flipRow === rowIdx ? { animationDelay: `${colIdx * 90}ms` } : undefined}
                      >
                        {ch}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {err && (
            <p className="mt-3 text-center text-xs text-[#ffb0b0]">{err}</p>
          )}

          {showStageClear && (
            <div className="mt-4 rounded-2xl border border-[#7ED7A6]/25 bg-[#1f3a30] p-4 text-center">
              <p className="text-sm font-bold text-[#A7E8C5]">Aşama {stage} tamamlandı! +{config.reward} altın</p>
              <p className="mt-1 text-xs text-[#cfe8dc]">Sonraki: {stageConfig(stage + 1).length} harf • {stageConfig(stage + 1).difficulty} • {formatTime(stageConfig(stage + 1).seconds)}</p>
              <button
                onClick={() => void startStage(stage + 1, usedWords)}
                disabled={busy}
                className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#7ED7A6] px-5 py-2.5 text-sm font-extrabold text-[#18141E] hover:brightness-105 transition"
              >
                Sonraki Aşama
              </button>
            </div>
          )}

          {/* Keyboard */}
          {!showStageClear && (
            <div className="mt-5 space-y-1.5">
              {KEY_ROWS.map((row, i) => (
                <div key={i} className="flex justify-center gap-1.5">
                  {row.map((k) => {
                    const st = keyState[k];
                    let cls = "bg-[#4a4458] text-white hover:bg-[#5a5468]";
                    if (st === "correct") cls = "bg-[#538d4e] text-white";
                    else if (st === "present") cls = "bg-[#b59f3b] text-white";
                    else if (st === "absent") cls = "bg-[#2f2a39] text-[#8a8596]";
                    const wide = k === "ENTER" || k === "BACK";
                    return (
                      <button
                        key={k}
                        onClick={() => onKey(k)}
                        className={`${wide ? "px-2 sm:px-3 text-[11px]" : "w-8 sm:w-9"} h-11 sm:h-12 rounded-lg font-bold text-sm transition ${cls}`}
                      >
                        {k === "BACK" ? "⌫" : k}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        <p className="mt-4 text-center text-[11px] text-[#7f7a8a]">
          {passed >= MAX_REWARDED_STAGES
            ? "15 aşamayı geçtin! Oynamaya devam edebilirsin, ödül limiti doldu."
            : `Bu koşuda potansiyel ödül: ${potentialGold} altın (max 15 aşama).`}
        </p>
      </div>
    </main>
  );
}

const KEY_ROWS = [
  ["E", "R", "T", "Y", "U", "I", "O", "P", "Ğ", "Ü"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L", "Ş", "İ"],
  ["ENTER", "Z", "C", "V", "B", "N", "M", "Ö", "Ç", "BACK"],
];

function InfoBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] border border-white/8 p-3">
      <div className="text-lg font-extrabold text-white">{value}</div>
      <div className="mt-1 text-[11px] text-[#9E98A8] leading-snug">{label}</div>
    </div>
  );
}
