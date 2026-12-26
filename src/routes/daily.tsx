import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BarChart3, CalendarDays, Coins, Flame, Shield, Sparkles, Store } from "lucide-react";
import { getDailyState, submitDailyGuess, type DailyState } from "@/lib/daily.functions";
import { getGuestKey } from "@/lib/guest";
import { parseResult, trUpper, WORD_LEN, type LetterResult } from "@/lib/game";
import { describeError } from "@/lib/messages";
import { DailyStatsModal } from "@/components/daily-stats-modal";
import { pageTitle, BRAND, canonicalLink } from "@/config/brand";
import { ConfettiBurst } from "@/components/confetti-burst";

export const Route = createFileRoute("/daily")({
  head: () => ({
    meta: [
      { title: pageTitle("Günlük Mod") },
      {
        name: "description",
        content: `${BRAND.name} günlük modu: her gün tek kelime, 6 tahmin hakkı. Serini koru ve liderlik tablosunda yüksel.`,
      },
      { property: "og:title", content: pageTitle("Günlük Mod") },
      { property: "og:description", content: "Her gün tek kelime, 6 tahmin hakkı." },
    ],
    links: [canonicalLink("/daily")],
  }),
  component: DailyPage,
});

const MAX_TRIES = 6;

const KEYBOARD_ROWS = [
  ["E", "R", "T", "Y", "U", "I", "O", "P", "Ğ", "Ü"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L", "Ş", "İ"],
  ["ENTER", "Z", "C", "V", "B", "N", "M", "Ö", "Ç", "SİL"],
];

function statusClass(result: LetterResult): string {
  if (result === "correct") return "bg-emerald-600 border-emerald-500 text-white";
  if (result === "present") return "bg-amber-500 border-amber-400 text-white";
  return "bg-slate-700 border-slate-600 text-slate-300";
}

function DailyPage() {
  const fetchState = useServerFn(getDailyState);
  const sendGuess = useServerFn(submitDailyGuess);

  const [guestKey, setGuestKey] = useState("");
  const [state, setState] = useState<DailyState | null>(null);
  const [currentGuess, setCurrentGuess] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [lastReward, setLastReward] = useState<{ goldEarned: number; shieldUsed: boolean }>({
    goldEarned: 0,
    shieldUsed: false,
  });
  const [shieldNotice, setShieldNotice] = useState(0);

  useEffect(() => {
    setGuestKey(getGuestKey());
  }, []);

  const load = useCallback(async () => {
    if (!guestKey) return;
    try {
      const res = await fetchState({ data: { guestKey } });
      setState(res);
      if (res.shieldsConsumed > 0) {
        setShieldNotice((n) => Math.max(n, res.shieldsConsumed));
      }
      setErr(null);
    } catch (e) {
      setErr(describeError(e));
    } finally {
      setLoading(false);
    }
  }, [fetchState, guestKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const guesses = useMemo(() => state?.guesses ?? [], [state?.guesses]);
  const finished = state?.finished ?? false;
  const won = state?.won ?? false;
  const isCurrentRow = guesses.length;

  const keyState = useMemo(() => {
    const map: Record<string, LetterResult> = {};
    for (const g of guesses) {
      const result = parseResult(g.result);
      [...g.guess].forEach((ch, i) => {
        const prev = map[ch];
        const cur = result[i];
        if (prev === "correct") return;
        if (prev === "present" && cur === "absent") return;
        map[ch] = cur;
      });
    }
    return map;
  }, [guesses]);

  const handleChar = useCallback(
    (char: string) => {
      if (finished || submitting) return;
      setCurrentGuess((prev) => (prev.length >= WORD_LEN ? prev : prev + char));
    },
    [finished, submitting],
  );

  const handleDelete = useCallback(() => {
    if (finished || submitting) return;
    setCurrentGuess((prev) => prev.slice(0, -1));
  }, [finished, submitting]);

  const handleSubmit = useCallback(async () => {
    if (finished || submitting) return;
    if (currentGuess.length !== WORD_LEN) {
      setErr("Kelime 5 harfli olmalı.");
      return;
    }
    setErr(null);
    setSubmitting(true);
    try {
      const res = await sendGuess({ data: { guess: trUpper(currentGuess), guestKey } });
      if (res.shieldsConsumed > 0) {
        setShieldNotice((n) => Math.max(n, res.shieldsConsumed));
      }
      setCurrentGuess("");
      await load();
      if (res.finished) {
        setLastReward({ goldEarned: res.goldEarned ?? 0, shieldUsed: res.shieldUsed ?? false });
        setModalOpen(true);
      }
    } catch (e) {
      setErr(describeError(e));
    } finally {
      setSubmitting(false);
    }
  }, [currentGuess, finished, guestKey, load, sendGuess, submitting]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (finished) return;
      if (e.key === "Enter") {
        void handleSubmit();
      } else if (e.key === "Backspace") {
        handleDelete();
      } else {
        const char = trUpper(e.key);
        if (char.length === 1 && /^[A-ZÇĞİÖŞÜ]$/.test(char)) handleChar(char);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleChar, handleDelete, handleSubmit, finished]);

  if (loading) {
    return (
      <main className="min-h-full flex items-center justify-center text-slate-400">
        Yükleniyor…
      </main>
    );
  }

  return (
    <div className="h-full min-h-0 overflow-hidden bg-transparent text-white flex flex-col items-center justify-between p-3 sm:p-4 relative">
      <ConfettiBurst show={modalOpen && won} />
      <div className="w-full max-w-lg flex items-center justify-between mt-2 mb-4">
        <Link to="/" className="text-sm text-slate-400 hover:text-white transition">
          ← Ana Sayfa
        </Link>
        <div className="text-center">
          <h1 className="text-2xl font-extrabold flex items-center gap-2 justify-center">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-6 w-6 text-[#2DD4BF]" />
              <span>Günlük Mod</span>
            </span>
          </h1>
          <p className="text-xs text-[#9BCFCC] mt-0.5">
            {state?.stats ? (
              <span className="inline-flex items-center gap-1.5">
                <Flame className="h-4 w-4 text-amber-400" />
                <span>
                  {state.stats.currentStreak} günlük seri · {state.stats.wins}/{state.stats.games}
                </span>
              </span>
            ) : (
              "Her gün tek hakkın var!"
            )}
          </p>
          {state?.signedIn && state.wallet && (
            <div className="mt-1 flex items-center justify-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-300">
                <Coins className="h-4 w-4 text-[#F5B027]" />
                <span>{state.wallet.gold} altın</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-2 py-0.5 font-semibold text-sky-300">
                <Shield className="h-4 w-4 text-sky-400" />
                <span>{state.wallet.shields} kalkan</span>
              </span>
            </div>
          )}
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#2DD4BF]/20 bg-[#133C42]/60 text-[#9BE7DB] hover:bg-[#2DD4BF]/10 hover:text-white transition"
          aria-label="İstatistikleri gör"
        >
          <BarChart3 className="h-4 w-4" />
        </button>
      </div>

      {state?.signedIn && (
        <div className="mb-2 flex items-center gap-3 text-[11px] text-[#9BCFCC]">
          <Link to="/magaza" className="inline-flex items-center gap-1.5 hover:text-[#7FE7D8] transition">
            <Store className="h-4 w-4" />
            <span>Mağaza</span>
          </Link>
          {state?.shieldUsed && (
            <span className="inline-flex items-center gap-1.5 text-sky-300">
              <Shield className="h-4 w-4 text-sky-400" />
              <span>Bugün kalkan kullanıldı</span>
            </span>
          )}
        </div>
      )}

      {shieldNotice > 0 && (
        <div className="mb-2 w-full max-w-md flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-center text-xs font-semibold text-sky-200">
          <Shield className="h-4 w-4 text-sky-300 shrink-0" />
          <span>
            Seri Kalkanı kullanıldı ({shieldNotice} gün), serin korundu!
          </span>
        </div>
      )}

      {err && <p className="mb-2 text-sm text-rose-400 text-center max-w-sm">{err}</p>}

      <section className="card-soft border border-[#2DD4BF]/15 p-3 sm:p-4 my-auto">
        <div className="grid grid-rows-6 gap-2">
          {Array.from({ length: MAX_TRIES }).map((_, rowIndex) => {
            const g = guesses[rowIndex];
            const isRow = rowIndex === isCurrentRow && !finished;
            const result = g ? parseResult(g.result) : null;

            return (
              <div key={rowIndex} className="grid grid-cols-5 gap-2">
                {Array.from({ length: WORD_LEN }).map((_, colIndex) => {
                  let letter = "";
                  let cls = "bg-slate-900 border-slate-800 text-white";
                  if (g) {
                    letter = g.guess[colIndex] ?? "";
                    cls = statusClass(result![colIndex] ?? "absent");
                  } else if (isRow && currentGuess[colIndex]) {
                    letter = currentGuess[colIndex];
                    cls = "bg-slate-800 border-slate-500 text-white animate-pulse";
                  }
                  return (
                    <div
                      key={colIndex}
                      className={`w-12 h-12 sm:w-14 sm:h-14 border-2 rounded-xl flex items-center justify-center text-xl sm:text-2xl font-black uppercase transition-all duration-300 ${cls}`}
                    >
                      {letter}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </section>

      {finished && (
        <div className="mb-2 text-center">
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex h-11 items-center justify-center gap-1.5 px-5 rounded-xl bg-[#2DD4BF] hover:bg-[#14B8A6] text-[#081C1E] font-extrabold transition"
          >
            <span>{won ? "Sonucu Gör" : `Kelime: ${state?.target ?? "?????"} · Sonucu Gör`}</span>
            <Sparkles className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="w-full max-w-lg mb-2 flex flex-col gap-1.5 px-1">
        {KEYBOARD_ROWS.map((row, rowIndex) => (
          <div key={rowIndex} className="flex justify-center gap-1">
            {row.map((key) => {
              const isSpecial = key === "ENTER" || key === "SİL";
              const result = keyState[key];
              const cls = isSpecial
                ? "px-3 bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#081C1E] font-extrabold"
                : `flex-1 ${
                    result === "correct"
                      ? "bg-emerald-600 text-white"
                      : result === "present"
                        ? "bg-amber-500 text-white"
                        : result === "absent"
                          ? "bg-slate-900 text-slate-500 border border-slate-800"
                          : "bg-slate-800 text-white hover:bg-slate-700"
                  }`;
              return (
                <button
                  key={key}
                  onClick={() => {
                    if (key === "ENTER") void handleSubmit();
                    else if (key === "SİL") handleDelete();
                    else handleChar(key);
                  }}
                  disabled={finished || submitting}
                  className={`h-12 rounded-lg font-bold text-xs sm:text-sm transition flex items-center justify-center active:scale-95 disabled:opacity-50 ${cls}`}
                >
                  {key}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <DailyStatsModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        stats={state?.stats ?? { games: 0, wins: 0, currentStreak: 0, maxStreak: 0 }}
        isWin={won}
        targetWord={state?.target ?? null}
        goldEarned={lastReward.goldEarned}
        shieldUsed={lastReward.shieldUsed || (state?.shieldUsed ?? false)}
        signedIn={state?.signedIn ?? false}
      />
    </div>
  );
}
