import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BarChart3, CalendarDays, Coins, Flame, Shield, Sparkles, Store } from "lucide-react";
import { getDailyState, submitDailyGuess, type DailyState } from "@/lib/daily.functions";
import { getGuestKey } from "@/lib/guest";
import { parseResult, trUpper, WORD_LEN, type LetterResult } from "@/lib/game";
import { describeError } from "@/lib/messages";
import { DailyStatsModal } from "@/components/daily-stats-modal";
import { pageTitle, BRAND, canonicalLink } from "@/config/brand";
import { ConfettiBurst } from "@/components/confetti-burst";
import { GameKeyboard } from "@/components/game-keyboard";
import { announceGold } from "@/lib/gold-flight";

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

const REVEAL_STEP_MS = 110;
const REVEAL_FLIP_MS = 550;

const RESULT_COLORS: Record<LetterResult, string> = {
  correct: "#538d4e",
  present: "#b59f3b",
  absent: "#3a3a3c",
};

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
  const [flipRow, setFlipRow] = useState<number | null>(null);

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
      setFlipRow(res.attempts - 1);
      setCurrentGuess("");
      await load();
      if (res.finished) {
        // Sonuç penceresi, son satırın harfleri dönmeden açılmasın.
        await new Promise((r) =>
          setTimeout(r, (WORD_LEN - 1) * REVEAL_STEP_MS + REVEAL_FLIP_MS + 200),
        );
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
      <main className="min-h-full flex items-center justify-center text-[#9E98A8]">
        Yükleniyor…
      </main>
    );
  }

  return (
    <div className="h-full min-h-0 overflow-y-auto overflow-x-hidden bg-transparent text-white px-3 py-1.5 sm:px-4 sm:py-3 relative flex flex-col">
      <ConfettiBurst show={modalOpen && won} />
      {/* Başlık, tahta ve klavye tek öbek: boşluk aralarına değil çevresine dağılır */}
      <div className="game-fit m-auto flex w-full flex-col items-center">
        <div className="w-full max-w-[40rem] flex items-center justify-between mb-1">
          <Link to="/" className="text-sm text-[#C8C1D8] hover:text-white transition">
            ← Ana Sayfa
          </Link>
          <div className="text-center">
            <h1 className="text-lg sm:text-xl font-extrabold flex items-center gap-2 justify-center">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-5 w-5 text-[#F5B027]" />
                <span>Günlük Mod</span>
              </span>
            </h1>
          </div>
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-[#D7D2E2] hover:bg-white/10 hover:text-white transition"
            aria-label="İstatistikleri gör"
          >
            <BarChart3 className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-semibold text-[#DDD6E8]">
          {state?.stats ? (
            <span className="inline-flex items-center gap-1">
              <Flame className="h-3.5 w-3.5 text-[#F5B027]" />
              {state.stats.currentStreak} günlük seri · {state.stats.wins}/{state.stats.games}
            </span>
          ) : (
            <span>Her gün tek hakkın var!</span>
          )}
          {state?.signedIn && state.wallet && (
            <span className="inline-flex items-center gap-1">
              <Shield className="h-3.5 w-3.5 text-[#A68DF0]" />
              {state.wallet.shields} kalkan
            </span>
          )}
          {state?.signedIn && (
            <Link
              to="/magaza"
              className="inline-flex items-center gap-1 hover:text-white transition"
            >
              <Store className="h-3.5 w-3.5" />
              Mağaza
            </Link>
          )}
          {state?.signedIn && state.shieldUsed && (
            <span className="inline-flex items-center gap-1 text-[#CBB7FF]">
              <Shield className="h-3.5 w-3.5 text-[#A68DF0]" />
              Bugün kalkan kullanıldı
            </span>
          )}
        </div>

        {shieldNotice > 0 && (
          <div className="mb-2 w-full max-w-md flex items-center justify-center gap-1.5 rounded-xl border border-[#A68DF0]/40 bg-[#25202E]/90 px-3 py-2 text-center text-xs font-semibold text-[#DDD0FF]">
            <Shield className="h-4 w-4 text-[#A68DF0] shrink-0" />
            <span>Seri Kalkanı kullanıldı ({shieldNotice} gün), serin korundu!</span>
          </div>
        )}

        {err && (
          <p className="mb-2 rounded-lg bg-[#18141E]/85 px-3 py-1 text-sm text-rose-300 text-center max-w-sm">
            {err}
          </p>
        )}

        <section className="rounded-2xl border border-[#F5B027]/25 bg-[#18141E]/75 p-2.5 shadow-[0_18px_50px_rgba(0,0,0,0.45)] backdrop-blur-[3px] sm:p-3">
          <div className="grid grid-rows-6 gap-1.5">
            {Array.from({ length: MAX_TRIES }).map((_, rowIndex) => {
              const g = guesses[rowIndex];
              const isRow = rowIndex === isCurrentRow && !finished;
              const result = g ? parseResult(g.result) : null;

              return (
                <div key={rowIndex} className="grid grid-cols-5 gap-1.5">
                  {Array.from({ length: WORD_LEN }).map((_, colIndex) => {
                    let letter = "";
                    let cls = "bg-[#25202E]/90 border-white/15";
                    let style: CSSProperties | undefined;
                    if (g) {
                      letter = g.guess[colIndex] ?? "";
                      const color = RESULT_COLORS[result![colIndex] ?? "absent"];
                      cls =
                        flipRow === rowIndex
                          ? "tile-reveal border-transparent"
                          : "border-transparent";
                      style = {
                        backgroundColor: color,
                        "--tile-bg": color,
                        animationDelay: `${colIndex * REVEAL_STEP_MS}ms`,
                      } as CSSProperties;
                    } else if (isRow && currentGuess[colIndex]) {
                      letter = currentGuess[colIndex];
                      cls = "tile-filled bg-[#3A3149]";
                    }
                    return (
                      <div key={colIndex} className={`tile ${cls}`} style={style}>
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
          <div className="mt-2 text-center">
            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex h-11 items-center justify-center gap-1.5 px-5 rounded-xl bg-[#F5B027] hover:brightness-110 text-[#18141E] font-extrabold shadow-[0_8px_24px_rgba(245,176,39,0.32)] transition"
            >
              <span>{won ? "Sonucu Gör" : `Kelime: ${state?.target ?? "?????"} · Sonucu Gör`}</span>
              <Sparkles className="h-4 w-4" />
            </button>
          </div>
        )}

        <GameKeyboard
          onKey={(k) => {
            if (k === "ENTER") void handleSubmit();
            else if (k === "BACK") handleDelete();
            else handleChar(k);
          }}
          keyState={keyState}
          disabled={finished || submitting}
          className="mt-3"
        />
      </div>

      <DailyStatsModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        stats={state?.stats ?? { games: 0, wins: 0, currentStreak: 0, maxStreak: 0 }}
        isWin={won}
        targetWord={state?.target ?? null}
        goldEarned={lastReward.goldEarned}
        onGoldLanded={() => {
          if (state?.wallet) announceGold(state.wallet.gold);
        }}
        shieldUsed={lastReward.shieldUsed || (state?.shieldUsed ?? false)}
        signedIn={state?.signedIn ?? false}
      />
    </div>
  );
}
