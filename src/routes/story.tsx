import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useServerFn } from "@tanstack/react-start";
﻿import {
  ArrowLeft,
  ArrowUp,
  Coins,
  Crown,
  Lock,
  Sparkles,
  Star,
  Trophy,
  X,
  Zap,
} from "lucide-react";
import {
  evaluateGuess,
  isTurkishWord,
  isValidWord,
  letters,
  TR_LETTERS,
  trUpper,
  type LetterResult,
} from "@/lib/game";
import { canonicalLink, pageTitle, BRAND } from "@/config/brand";
import { getStoryProgress, submitStoryStageResult, type StoryProfileState } from "@/lib/story.functions";
import {
  canPlayStage,
  countRealmStars,
  getRealmForStage,
  getStageConfig,
  isGateAfterStage,
  isRealmGateOpen,
  REALMS,
  REALM_GATE_STARS,
  starsForGuesses,
  type StoryStageProgress,
} from "@/lib/story";
import { isStoryGuessWord, pickStoryLength, pickStoryTarget } from "@/lib/story-words";
import { ConfettiBurst } from "@/components/confetti-burst";

export const Route = createFileRoute("/story")({
  head: () => ({
    meta: [
      { title: pageTitle("Kraliyet Yolculuğu") },
      { name: "description", content: `${BRAND.name} Kraliyet Yolculuğu: 5 diyar, 50 bölüm, yıldızlar ve krallık kupaları.` },
      { property: "og:title", content: pageTitle("Kraliyet Yolculuğu") },
    ],
    links: [canonicalLink("/story")],
  }),
  component: StoryPage,
});

type View = "map" | "play" | "result";
type ResultState = {
  stage: number;
  won: boolean;
  stars: number;
  xpEarned: number;
  goldEarned: number;
  target: string;
};

const KEYBOARD_ROWS = [
  ["E", "R", "T", "Y", "U", "I", "O", "P", "Ğ", "Ü"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L", "Ş", "İ"],
  ["ENTER", "Z", "C", "V", "B", "N", "M", "Ö", "Ç", "SİL"],
];

function StoryPage() {
  const fetchProgress = useServerFn(getStoryProgress);
  const submitResult = useServerFn(submitStoryStageResult);

  const [signedIn, setSignedIn] = useState(false);
  const [profile, setProfile] = useState<StoryProfileState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [view, setView] = useState<View>("map");
  const [selectedStage, setSelectedStage] = useState<number | null>(null);
  const [playStage, setPlayStage] = useState<number>(1);
  const [attempt, setAttempt] = useState(0);
  const [excludeWords, setExcludeWords] = useState<string[]>([]);

  const [target, setTarget] = useState<string>("");
  const [guesses, setGuesses] = useState<Array<{ guess: string; result: LetterResult[] }>>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [playError, setPlayError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<ResultState | null>(null);
  const activeNodeRef = useRef<HTMLDivElement | null>(null);
  const [showTop, setShowTop] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchProgress();
      setSignedIn(data.signedIn);
      setProfile(data.profile);
    } catch {
      setError("Yolculuk durumu yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, [fetchProgress]);

  useEffect(() => {
    void load();
  }, [load]);

  const storyStars = useMemo<Record<string, StoryStageProgress>>(() => profile?.story_stars ?? {}, [profile?.story_stars]);
  const storyStage = profile?.story_stage ?? 1;
  const activeRealm = getRealmForStage(Math.min(storyStage, 50));
  const realmStars = countRealmStars(storyStars, activeRealm.index);

  // Oyun ekranına geçince klavye/tahtanın tam görünmesi için en üste kaydır
  useEffect(() => {
    if (view === "play") {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [view, playStage]);

  // Harita açıldığında en üstteki kilitli bölüm yerine aktif bölüme yumuşakça odaklan
  useEffect(() => {
    if (loading || view !== "map") return;
    const frame = requestAnimationFrame(() => {
      activeNodeRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [loading, view, storyStage]);

  function startStage(stage: number, isRetry = false, previousWord?: string) {
    if (!signedIn) {
      setSelectedStage(stage);
      return;
    }
    const cfg = getStageConfig(stage);
    const check = canPlayStage(stage, storyStage, storyStars);
    if (!check.ok) {
      setError(check.reason ?? "Bu bölüm kilitli.");
      return;
    }
    const len = pickStoryLength(cfg.stage, cfg.lengths);
    const completed = Boolean(storyStars[String(stage)]);
    const sameSessionReplay = !isRetry && Boolean(target) && playStage === stage;
    const shouldVary = isRetry || completed || sameSessionReplay;
    const prev = previousWord ?? (shouldVary ? target : undefined);
    const nextAttempt = isRetry ? attempt + 1 : shouldVary ? Math.max(1, attempt + 1) : 0;
    const nextExclude = prev ? [...excludeWords, prev].filter(Boolean) : isRetry ? excludeWords : [];
    const word = pickStoryTarget({ stage, length: len, attempt: nextAttempt, exclude: nextExclude });
    setPlayStage(stage);
    setAttempt(nextAttempt);
    setExcludeWords(nextExclude);
    setTarget(word);
    setGuesses([]);
    setDraft("");
    setPlayError(null);
    setLastResult(null);
    setSelectedStage(null);
    setView("play");
  }

  const submitGuess = useCallback(async () => {
    if (view !== "play" || !target || busy) return;
    const word = trUpper(draft.trim());
    const len = target.length;
    if (word.length !== len || !isValidWord(word)) {
      setPlayError(`${len} harfli geçerli bir kelime gir.`);
      return;
    }
    setPlayError(null);
    const inDict = target.length === 5 ? await isTurkishWord(word) : isStoryGuessWord(word, target.length);
    if (!inDict) {
      setPlayError("Bu kelime Türkçe sözlükte yok.");
      return;
    }
    const result = evaluateGuess(word, target);
    const next = [...guesses, { guess: word, result }];
    setGuesses(next);
    setDraft("");
    const won = result.every((r) => r === "correct");
    if (won || next.length >= 6) {
      setBusy(true);
      try {
        const res = await submitResult({ data: { stage: playStage, won, guesses: next.length } });
        setProfile((p) =>
          p
            ? {
                ...p,
                xp: res.totalXp,
                level: res.level,
                story_stage: res.storyStage,
                story_stars: res.storyStars,
                trophies: res.trophies,
                gold: res.gold,
              }
            : p,
        );
        setLastResult({
          stage: playStage,
          won,
          stars: res.stars,
          xpEarned: res.xpEarned,
          goldEarned: res.goldEarned,
          target,
        });
        setView("result");
      } catch (e) {
        setPlayError(e instanceof Error && e.message !== "UNKNOWN" ? e.message : "Sonuç kaydedilemedi.");
      } finally {
        setBusy(false);
      }
    }
  }, [view, target, busy, draft, guesses, playStage, submitResult]);

  const handleChar = useCallback(
    (ch: string) => {
      if (view !== "play" || busy || !target) return;
      setDraft((v) => (letters(v).length < target.length ? v + ch : v));
    },
    [view, busy, target],
  );
  const handleDelete = useCallback(() => {
    if (view !== "play" || busy) return;
    setDraft((v) => letters(v).slice(0, -1).join(""));
  }, [view, busy]);

  useEffect(() => {
    if (view !== "play") return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Enter") {
        e.preventDefault();
        void submitGuess();
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleDelete();
      } else {
        const ch = trUpper(e.key);
        if (ch.length === 1 && TR_LETTERS.includes(ch)) {
          e.preventDefault();
          handleChar(ch);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [view, submitGuess, handleDelete, handleChar]);

  useEffect(() => {
    function onScroll() {
      setShowTop(window.scrollY > 420);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const keyState = useMemo(() => {
    const map: Record<string, LetterResult> = {};
    for (const g of guesses) {
      const ls = letters(g.guess);
      ls.forEach((ch, i) => {
        const prev = map[ch];
        const cur = g.result[i];
        if (prev === "correct") return;
        if (prev === "present" && cur === "absent") return;
        map[ch] = cur;
      });
    }
    return map;
  }, [guesses]);

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center text-[#D7D2E2]">
        Yolculuk hazırlanıyor...
      </main>
    );
  }

  return (
    <main className="relative min-h-screen pb-28 overflow-x-hidden bg-transparent">
      {/* Fixed top bar */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-[#18141E]/85 border-b border-[#F5B027]/20">
        <div className="mx-auto max-w-xl px-4 py-3 flex items-center gap-3">
          {view !== "map" ? (
            <button
              onClick={() => setView("map")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/5 border border-white/10 text-white"
              aria-label="Haritaya dön"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          ) : (
            <Link
              to="/"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/5 border border-white/10 text-white"
              aria-label="Ana sayfaya dön"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-sm font-extrabold text-white">
              <Crown className="h-4 w-4 text-[#F5B027] shrink-0" />
              <span className="truncate">Kraliyet Yolculuğu</span>
            </div>
            <p className="text-[11px] text-[#F7CC72]/80 truncate">{activeRealm.name}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F5B027]/12 border border-[#F5B027]/30 px-2.5 py-1.5 text-[#F5B027]">
              <Star className="h-3.5 w-3.5 fill-[#F5B027]" />
              {realmStars}/30
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/5 border border-white/10 px-2.5 py-1.5 text-[#F7E7D3]">
              <Coins className="h-3.5 w-3.5 text-[#F5B027]" />
              {profile?.gold ?? 0}
            </span>
          </div>
        </div>
      </header>

      {error && (
        <div className="mx-auto max-w-xl px-4 pt-3">
          <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">{error}</p>
        </div>
      )}

      {view === "map" && (
        <div className="relative mx-auto w-full max-w-6xl px-4 py-6">
          <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 hidden w-[calc((100%-36rem)/2)] lg:block">
            <div className="sticky top-24 h-[70vh]">
              <div className="absolute right-6 top-10 h-56 w-56 rounded-full border border-[#F5B027]/10" />
              <div className="absolute right-10 top-24 h-36 w-36 rounded-full border border-[#A68DF0]/10" />
              <div className="absolute right-20 top-40 text-[#FFE7A6]/20 text-xl">✦</div>
              <div className="absolute right-8 top-72 text-[#A68DF0]/20 text-sm">✦</div>
              <div className="absolute right-24 top-[22rem] text-[#FFE7A6]/15 text-2xl">✧</div>
              <svg className="absolute right-4 top-8 h-72 w-44 opacity-30" viewBox="0 0 120 260" fill="none">
                <path d="M20 240 L50 170 L35 120 L70 70 L55 20" stroke="#A68DF0" strokeWidth="0.8" strokeDasharray="3 5" />
                <circle cx="20" cy="240" r="2" fill="#FFE7A6" />
                <circle cx="50" cy="170" r="2.5" fill="#D7CBFF" />
                <circle cx="35" cy="120" r="2" fill="#FFE7A6" />
                <circle cx="70" cy="70" r="2.5" fill="#D7CBFF" />
                <circle cx="55" cy="20" r="2" fill="#FFE7A6" />
              </svg>
            </div>
          </div>
          <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 hidden w-[calc((100%-36rem)/2)] lg:block">
            <div className="sticky top-24 h-[70vh]">
              <div className="absolute left-6 top-24 h-56 w-56 rounded-full border border-[#F5B027]/10" />
              <div className="absolute left-12 top-48 h-32 w-32 rounded-full border border-[#A68DF0]/10" />
              <div className="absolute left-16 top-16 text-[#FFE7A6]/20 text-2xl">✦</div>
              <div className="absolute left-8 top-80 text-[#A68DF0]/20 text-sm">✧</div>
              <div className="absolute left-24 top-[20rem] text-[#FFE7A6]/15 text-xl">✦</div>
              <svg className="absolute left-4 top-10 h-72 w-44 opacity-30" viewBox="0 0 120 260" fill="none">
                <path d="M90 240 L60 180 L85 120 L45 65 L70 15" stroke="#F5B027" strokeWidth="0.8" strokeDasharray="3 5" />
                <circle cx="90" cy="240" r="2" fill="#D7CBFF" />
                <circle cx="60" cy="180" r="2.5" fill="#FFE7A6" />
                <circle cx="85" cy="120" r="2" fill="#D7CBFF" />
                <circle cx="45" cy="65" r="2.5" fill="#FFE7A6" />
                <circle cx="70" cy="15" r="2" fill="#D7CBFF" />
              </svg>
            </div>
          </div>
          <div className="relative mx-auto max-w-xl">
          {!signedIn && (
            <div className="mb-6 rounded-2xl border border-[#F5B027]/40 bg-[linear-gradient(160deg,#25202E,#3a2a1a)] p-5 text-center">
              <Crown className="mx-auto h-8 w-8 text-[#F5B027]" />
              <h2 className="mt-2 text-lg font-extrabold text-white">Giriş Yap ve İlerlemeni Kaydet</h2>
              <p className="mt-1 text-xs text-[#E8DCCB]">
                Haritayı inceleyebilirsin; bölümleri oynamak, yıldız ve ödüllerini saklamak için giriş yap.
              </p>
              <Link
                to="/profile"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#F5B027] px-5 py-2.5 text-sm font-extrabold text-[#18141E]"
              >
                Giriş Yap
              </Link>
            </div>
          )}

          <StoryMap
            storyStage={storyStage}
            storyStars={storyStars}
            activeNodeRef={activeNodeRef}
            onSelect={(stage) => setSelectedStage(stage)}
          />
          </div>
        </div>
      )}

      {view === "play" && (
        <div className="mx-auto max-w-md px-4 py-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#F7CC72]">Bölüm {playStage}</p>
              <h2 className="text-lg font-extrabold text-white">{getStageConfig(playStage).realmName}</h2>
            </div>
            <span className="rounded-xl bg-white/5 border border-white/10 px-3 py-1.5 text-xs font-bold text-[#D7D2E2]">
              {target.length} harf • {guesses.length}/6
            </span>
          </div>

          <div
            className="grid gap-1.5 mx-auto"
            style={{ gridTemplateColumns: `repeat(${target.length || 5}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: 6 }).map((_, row) => {
              const g = guesses[row];
              const current = row === guesses.length;
              return (
                <div key={row} className="contents">
                  {Array.from({ length: target.length || 5 }).map((__, col) => {
                    const res = g?.result[col];
                    const ch = current ? (draft[col] ?? "") : (g?.guess[col] ?? "");
                    const bg =
                      res === "correct" ? "#538d4e" : res === "present" ? "#b59f3b" : res === "absent" ? "#3a3a3c" : "#25202E";
                    return (
                      <div
                        key={col}
                        className="flex aspect-square items-center justify-center rounded-lg border border-white/10 text-xl font-extrabold text-white"
                        style={{ backgroundColor: bg }}
                      >
                        {ch}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {playError && <p className="mt-3 text-center text-xs text-red-300">{playError}</p>}

          <div className="mt-5 space-y-1.5">
            {KEYBOARD_ROWS.map((row, rowIndex) => (
              <div key={rowIndex} className="flex justify-center gap-1">
                {row.map((key) => {
                  const isSpecial = key === "ENTER" || key === "SİL";
                  const result = keyState[key];
                  const cls = isSpecial
                    ? "px-2.5 sm:px-3 bg-[#A68DF0]/25 hover:bg-[#A68DF0]/35 text-[#E7DEFF] border border-[#A68DF0]/30 font-extrabold"
                    : result === "correct"
                      ? "flex-1 bg-[#538d4e] border-[#538d4e] text-white"
                      : result === "present"
                        ? "flex-1 bg-[#b59f3b] border-[#b59f3b] text-white"
                        : result === "absent"
                          ? "flex-1 bg-[#2f2a39] border-[#2f2a39] text-[#8a8596]"
                          : "flex-1 bg-[#4a4458] border-[#5a5468] text-white hover:bg-[#5a5468]";
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        if (key === "ENTER") void submitGuess();
                        else if (key === "SİL") handleDelete();
                        else handleChar(key);
                      }}
                      disabled={busy}
                      className={`h-12 rounded-lg font-bold text-xs sm:text-sm transition flex items-center justify-center active:scale-95 disabled:opacity-50 ${cls}`}
                    >
                      {key}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {view === "result" && lastResult && (
        <div className="mx-auto max-w-md px-4 py-8">
          <div className="card-soft p-6 text-center relative overflow-hidden">
            <ConfettiBurst show={lastResult.won} />
            <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-[#F5B027]/15 border border-[#F5B027]/40">
              {lastResult.won ? <Crown className="h-8 w-8 text-[#F5B027]" /> : <Lock className="h-7 w-7 text-[#A68DF0]" />}
            </div>
            <h2 className="mt-4 text-2xl font-extrabold text-white">
              {lastResult.won ? "Bölüm Tamamlandı!" : "Bu Sefer Olmadı"}
            </h2>
            <p className="mt-1 text-sm text-[#9E98A8]">Bölüm {lastResult.stage}</p>
            {!lastResult.won && (
              <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[#F5B027]/45 bg-[#F5B027]/10 px-4 py-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#F7CC72]">Doğru Kelime</span>
                <span className="text-lg font-extrabold tracking-[0.12em] text-[#F5B027]">{lastResult.target}</span>
              </div>
            )}

            {lastResult.won && (
              <div className="mt-4 flex justify-center gap-1.5">
                {[1, 2, 3].map((i) => (
                  <Star
                    key={i}
                    className={`h-7 w-7 ${i <= lastResult.stars ? "fill-[#F5B027] text-[#F5B027]" : "text-white/15"}`}
                  />
                ))}
              </div>
            )}

            <div className="mt-5 flex justify-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#A68DF0]/10 border border-[#A68DF0]/25 px-3 py-2 text-sm font-bold text-[#CBB7FF]">
                <Zap className="h-4 w-4" />+{lastResult.xpEarned} XP
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#F5B027]/10 border border-[#F5B027]/25 px-3 py-2 text-sm font-bold text-[#F5B027]">
                <Coins className="h-4 w-4" />+{lastResult.goldEarned} Altın
              </span>
            </div>

            <div className="mt-6 flex flex-col gap-2">
              <button
                onClick={() => startStage(playStage, true, target)}
                className="h-11 rounded-xl bg-[#F5B027] text-[#18141E] text-sm font-extrabold"
              >
                Tekrar Oyna (Farklı Kelime)
              </button>
              <button
                onClick={() => setView("map")}
                className="h-11 rounded-xl bg-white/8 border border-white/10 text-white text-sm font-bold"
              >
                Haritaya Dön
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedStage !== null &&
        view === "map" &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 backdrop-blur-[2px]"
            onClick={() => setSelectedStage(null)}
          >
            <div
              className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl border-t border-[#F5B027]/40 bg-[#18141E] px-6 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-[0_-16px_50px_rgba(0,0,0,0.65)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-transparent via-[#F5B027] to-transparent shadow-[0_0_14px_rgba(245,176,39,0.75)]" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#F7CC72]">
                    {getStageConfig(selectedStage).realmName}
                  </p>
                  <h3 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-white">
                    BÖLÜM {selectedStage}
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedStage(null)}
                  className="rounded-lg p-1.5 text-[#9E98A8] hover:bg-white/5 hover:text-white"
                  aria-label="Kapat"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 flex items-center justify-center gap-2">
                {[1, 2, 3].map((i) => (
                  <Star
                    key={i}
                    className={`h-9 w-9 ${
                      i <= (storyStars[String(selectedStage)]?.stars ?? 0)
                        ? "fill-[#F5B027] text-[#F5B027] drop-shadow-[0_0_10px_rgba(245,176,39,0.65)]"
                        : "text-white/15"
                    }`}
                  />
                ))}
              </div>

              <BottomSheetRewards stage={selectedStage} storyStars={storyStars} />

              {(() => {
                const check = canPlayStage(selectedStage, storyStage, storyStars);
                const progress = storyStars[String(selectedStage)];
                if (!signedIn) {
                  return (
                    <Link
                      to="/profile"
                      className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#F5B027] text-base font-extrabold text-[#18141E] shadow-[0_10px_28px_rgba(245,176,39,0.35)] hover:brightness-110 transition"
                    >
                      Giriş Yap ve İlerlemeni Kaydet
                    </Link>
                  );
                }
                if (!check.ok) {
                  return (
                    <p className="mt-6 flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-xs text-[#CFC9D8]">
                      <Lock className="h-4 w-4 text-[#F5B027] shrink-0" />
                      {check.reason}
                    </p>
                  );
                }
                return (
                  <button
                    onClick={() => startStage(selectedStage)}
                    className="mt-6 h-12 w-full rounded-2xl bg-[#F5B027] text-base font-extrabold text-[#18141E] shadow-[0_10px_28px_rgba(245,176,39,0.35)] hover:brightness-110 hover:shadow-[0_0_30px_rgba(245,176,39,0.6)] transition"
                  >
                    {progress?.stars === 3 ? "Tekrar Oyna" : progress?.stars ? "Yıldız Yükselt" : "Oyna"}
                  </button>
                );
              })()}
            </div>
          </div>,
          document.body,
        )}

      {showTop && view === "map" && (
        <button
          type="button"
          aria-label="Yukarı çık"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="fixed right-4 z-40 inline-flex items-center gap-2 rounded-full border border-[#F5B027]/45 bg-[#25202E]/95 px-4 py-3 text-xs font-extrabold text-[#F5B027] shadow-[0_10px_28px_rgba(0,0,0,0.4)] backdrop-blur-md hover:bg-[#332B3F] transition bottom-[calc(env(safe-area-inset-bottom)+5.75rem)] md:bottom-6"
        >
          <ArrowUp className="h-4 w-4" />
          <span className="hidden sm:inline">Yukarı Çık</span>
        </button>
      )}
    </main>
  );
}

function BottomSheetRewards({ stage, storyStars }: { stage: number; storyStars: Record<string, StoryStageProgress> }) {
  const cfg = getStageConfig(stage);
  const progress = storyStars[String(stage)];
  const xp = cfg.isRealmEnd ? 200 : cfg.isBoss ? 100 : 40;
  const gold = cfg.isRealmEnd ? 100 : cfg.isBoss ? 50 : 15;
  return (
    <div className="mt-5 space-y-3">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-[#A68DF0]/30 bg-[#A68DF0]/10 px-3 py-3 text-center">
          <div className="flex items-center justify-center gap-1.5 text-lg font-extrabold text-[#CBB7FF]">
            <Zap className="h-5 w-5" />+{xp} XP
          </div>
          <p className="mt-0.5 text-[11px] font-semibold text-[#A9A1B8]">Deneyim</p>
        </div>
        <div className="rounded-2xl border border-[#F5B027]/30 bg-[#F5B027]/10 px-3 py-3 text-center">
          <div className="flex items-center justify-center gap-1.5 text-lg font-extrabold text-[#F5B027]">
            <Coins className="h-5 w-5" />+{gold} Altın
          </div>
          <p className="mt-0.5 text-[11px] font-semibold text-[#C8BDA8]">Ödül</p>
        </div>
      </div>
      <div className="rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2.5 text-center text-[11px] leading-relaxed text-[#CFC9D8]">
        <p>
          {cfg.lengths.join(" / ")} harfli •{" "}
          {cfg.isRealmEnd
            ? "Diyar sonu: ekstra Kupa"
            : cfg.isBoss
              ? "Mini patron bölümü"
              : "3 yıldız bonusu: +60 XP ve +25 Altın"}
        </p>
        <p className="mt-1 text-[#9E98A8]">1-4. tahmin 3★ • 5. tahmin 2★ • 6. tahmin 1★</p>
        {progress && (
          <p className="mt-1 font-bold text-[#F7CC72]">
            En iyi: {progress.stars} yıldız • {progress.bestGuesses || "-"} tahmin
          </p>
        )}
      </div>
    </div>
  );
}

type PathPoint = { stage: number; x: number; y: number };

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

const NODE_GOLD =
  "border-[3px] border-[#F5B027] bg-[radial-gradient(circle_at_32%_25%,#6B4A22_0%,#3A2B2E_48%,#1E1727_100%)] text-[#FFE7A6] shadow-[inset_0_2px_6px_rgba(255,225,150,0.45),inset_0_-4px_8px_rgba(12,8,18,0.75),0_6px_18px_rgba(245,176,39,0.42)]";
const NODE_OPEN =
  "border-[3px] border-[#A68DF0]/85 bg-[radial-gradient(circle_at_32%_25%,#4A3E63_0%,#2B2438_60%,#1E182B_100%)] text-white shadow-[inset_0_2px_5px_rgba(210,195,255,0.35),inset_0_-4px_8px_rgba(12,8,18,0.7),0_6px_14px_rgba(166,141,240,0.3)]";
const NODE_LOCKED =
  "border-[3px] border-[#4A4258] bg-[radial-gradient(circle_at_32%_25%,#3B344A_0%,#282234_70%,#211C2B_100%)] text-[#9A93AA] shadow-[inset_0_2px_4px_rgba(255,255,255,0.05),0_4px_10px_rgba(0,0,0,0.35)]";

function StoryMap({
  storyStage,
  storyStars,
  activeNodeRef,
  onSelect,
}: {
  storyStage: number;
  storyStars: Record<string, StoryStageProgress>;
  activeNodeRef: RefObject<HTMLDivElement | null>;
  onSelect: (stage: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const [points, setPoints] = useState<PathPoint[]>([]);
  const [size, setSize] = useState({ width: 400, height: 5200 });
  const [amplitude, setAmplitude] = useState(92);

  // Bottom-to-top belirgin S-eğrisi (stage 1 altta); mobil ve masaüstüne göre salınım
  const positions = useMemo(() => {
    const arr: Array<{ stage: number; offset: number }> = [];
    for (let s = 50; s >= 1; s--) {
      const idx = s - 1;
      const offset = Math.round(Math.sin(idx / 1.7) * amplitude);
      arr.push({ stage: s, offset });
    }
    return arr;
  }, [amplitude]);

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const box = container.getBoundingClientRect();
    setAmplitude(box.width < 420 ? 64 : 92);
    const next: PathPoint[] = [];
    for (let s = 1; s <= 50; s++) {
      const node = nodeRefs.current[s];
      if (!node) continue;
      const r = node.getBoundingClientRect();
      next.push({ stage: s, x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 });
    }
    setPoints(next);
    setSize({ width: box.width, height: box.height });
  }, []);

  useLayoutEffect(() => {
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro && containerRef.current) ro.observe(containerRef.current);
    window.addEventListener("resize", measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure, amplitude]);

  const fullPath = useMemo(() => buildSmoothPath(points), [points]);
  const goldPath = useMemo(
    () => buildSmoothPath(points.filter((p) => p.stage <= Math.min(storyStage, 50))),
    [points, storyStage],
  );

  return (
    <div ref={containerRef} className="relative bg-transparent py-6">
      <NightSkyDecor />

      {/* Kalın, taş dokulu, kıvrımlı S-eğrisi patika */}
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[1] h-full w-full overflow-visible"
        viewBox={`0 0 ${size.width} ${size.height}`}
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="story-path-gold" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#C9A461" />
            <stop offset="45%" stopColor="#F5B027" />
            <stop offset="100%" stopColor="#C9A461" />
          </linearGradient>
          <filter id="story-path-glow" x="-40%" y="-10%" width="180%" height="120%">
            <feGaussianBlur stdDeviation="10" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <pattern id="story-cobble-locked" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">
            <rect x="2" y="2" width="19" height="18" rx="5" fill="#3F3652" stroke="#241E31" strokeWidth="2" />
            <rect x="23" y="23" width="19" height="18" rx="5" fill="#3F3652" stroke="#241E31" strokeWidth="2" />
            <rect x="23" y="2" width="19" height="18" rx="5" fill="#2E273E" stroke="#241E31" strokeWidth="2" />
            <rect x="2" y="23" width="19" height="18" rx="5" fill="#2E273E" stroke="#241E31" strokeWidth="2" />
          </pattern>
          <pattern id="story-cobble-gold" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">
            <rect x="2" y="2" width="19" height="18" rx="5" fill="rgba(255,232,170,0.28)" stroke="rgba(92,54,10,0.45)" strokeWidth="2" />
            <rect x="23" y="23" width="19" height="18" rx="5" fill="rgba(255,232,170,0.28)" stroke="rgba(92,54,10,0.45)" strokeWidth="2" />
            <rect x="23" y="2" width="19" height="18" rx="5" fill="rgba(245,176,39,0.22)" stroke="rgba(92,54,10,0.45)" strokeWidth="2" />
            <rect x="2" y="23" width="19" height="18" rx="5" fill="rgba(245,176,39,0.22)" stroke="rgba(92,54,10,0.45)" strokeWidth="2" />
          </pattern>
        </defs>
        {fullPath && (
          <>
            <path d={fullPath} fill="none" stroke="#15111F" strokeWidth="58" strokeLinecap="round" strokeLinejoin="round" />
            <path d={fullPath} fill="none" stroke="#241D31" strokeWidth="52" strokeLinecap="round" strokeLinejoin="round" />
            <path d={fullPath} fill="none" stroke="#342C44" strokeWidth="46" strokeLinecap="round" strokeLinejoin="round" />
            <path d={fullPath} fill="none" stroke="url(#story-cobble-locked)" strokeWidth="44" strokeLinecap="round" strokeLinejoin="round" opacity="0.92" />
          </>
        )}
        {goldPath && (
          <>
            <path d={goldPath} fill="none" stroke="#F5B027" strokeWidth="58" strokeLinecap="round" opacity="0.28" filter="url(#story-path-glow)" />
            <path d={goldPath} fill="none" stroke="#8C631F" strokeWidth="50" strokeLinecap="round" strokeLinejoin="round" />
            <path d={goldPath} fill="none" stroke="url(#story-path-gold)" strokeWidth="46" strokeLinecap="round" strokeLinejoin="round" />
            <path d={goldPath} fill="none" stroke="url(#story-cobble-gold)" strokeWidth="44" strokeLinecap="round" strokeLinejoin="round" opacity="0.95" />
            <path d={goldPath} fill="none" stroke="#FFE7A6" strokeWidth="3" strokeLinecap="round" strokeDasharray="10 34" opacity="0.55" />
          </>
        )}
      </svg>

      <div className="relative z-10 space-y-4">
        {positions.map(({ stage, offset }) => {
          const cfg = getStageConfig(stage);
          const progress = storyStars[String(stage)];
          const check = canPlayStage(stage, storyStage, storyStars);
          const isCurrent = stage === storyStage;
          const isSpecial = cfg.isBoss || cfg.isRealmEnd;
          const stars = progress?.stars ?? 0;
          const nodeTone = progress ? NODE_GOLD : check.ok ? NODE_OPEN : NODE_LOCKED;
          const isFirstOfRealm = ((stage - 1) % 10) + 1 === 1;

          return (
            <div key={stage}>
              {isGateAfterStage(stage) && <GateBand realmIndex={cfg.realmIndex} storyStars={storyStars} />}
              {isFirstOfRealm && <RealmSignpost realmIndex={cfg.realmIndex} storyStars={storyStars} />}
              <div ref={isCurrent ? activeNodeRef : undefined} className="flex justify-center" style={{ transform: `translateX(${offset}px)` }}>
                <button
                  type="button"
                  onClick={() => onSelect(stage)}
                  aria-label={`Bölüm ${stage}${isCurrent ? " (aktif)" : ""}`}
                  className={`relative flex flex-col items-center rounded-2xl px-3 py-1.5 transition hover:bg-white/[0.04] ${
                    isCurrent ? "bg-[#F5B027]/[0.09]" : ""
                  }`}
                >
                  {isCurrent && (
                    <>
                      <img
                        src="/avatars/buyucu.png?v=2"
                        alt="Büyücü"
                        className="absolute -right-11 -top-2 z-20 h-12 w-12 rounded-full border-2 border-[#F5B027] object-cover shadow-[0_0_24px_rgba(245,176,39,0.85)]"
                      />
                      <span className="pointer-events-none absolute right-full top-0 mr-2 z-20 whitespace-nowrap rounded-full border border-[#F5B027]/50 bg-[#241C2E]/95 px-2.5 py-1 text-[11px] font-bold text-[#FFE29B] shadow-[0_4px_14px_rgba(0,0,0,0.45)]">
                        Bölüm {stage}: {cfg.lengths.join("/")} Harfli
                      </span>
                      <span className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F5B027]/30 blur-xl animate-pulse" />
                    </>
                  )}

                  {isSpecial ? (
                    <div
                      ref={(el) => {
                        nodeRefs.current[stage] = el;
                      }}
                      className={`relative flex h-[86px] w-[76px] items-center justify-center ${
                        isCurrent ? "drop-shadow-[0_0_28px_rgba(245,176,39,0.9)]" : "drop-shadow-[0_6px_16px_rgba(0,0,0,0.5)]"
                      }`}
                    >
                      <svg viewBox="0 0 76 86" className="absolute inset-0 h-full w-full" aria-hidden>
                        <defs>
                          <linearGradient id={`story-shield-${stage}`} x1="0" y1="0" x2="0.4" y2="1">
                            {progress || check.ok ? (
                              <>
                                <stop offset="0%" stopColor="#FFF0BE" />
                                <stop offset="45%" stopColor="#F5B027" />
                                <stop offset="100%" stopColor="#A36610" />
                              </>
                            ) : (
                              <>
                                <stop offset="0%" stopColor="#443C56" />
                                <stop offset="100%" stopColor="#231D2E" />
                              </>
                            )}
                          </linearGradient>
                        </defs>
                        <path
                          d="M38 2 L70 14 V43 C70 64 56 77 38 84 C20 77 6 64 6 43 V14 Z"
                          fill={`url(#story-shield-${stage})`}
                          stroke={progress || check.ok ? "#FFE7A6" : "#554B69"}
                          strokeWidth="3"
                        />
                        <path
                          d="M38 9 L63 19 V42 C63 59 51 70 38 76 C25 70 13 59 13 42 V19 Z"
                          fill="rgba(24,20,30,0.32)"
                          stroke="rgba(255,230,160,0.55)"
                          strokeWidth="1.2"
                        />
                      </svg>
                      <div
                        className={`relative z-10 flex h-14 w-14 flex-col items-center justify-center rounded-full border-[3px] ${nodeTone} ${
                          isCurrent ? "ring-2 ring-[#FFE29B]/85" : ""
                        }`}
                      >
                        {!check.ok ? (
                          <Lock className="h-6 w-6" />
                        ) : (
                          <Trophy className="h-7 w-7 text-[#FFE29B] drop-shadow-[0_0_6px_rgba(245,176,39,0.7)]" />
                        )}
                        <span className="text-[9px] font-extrabold leading-none">{stage}</span>
                      </div>
                    </div>
                  ) : (
                    <div
                      ref={(el) => {
                        nodeRefs.current[stage] = el;
                      }}
                      className={`relative flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border-[3px] text-sm font-extrabold transition ${nodeTone} ${
                        isCurrent ? "ring-2 ring-[#FFE29B]/85 shadow-[0_0_34px_rgba(245,176,39,0.8)]" : ""
                      }`}
                    >
                      {!check.ok ? <Lock className="h-5 w-5" /> : stage}
                    </div>
                  )}

                  <div className="mt-1.5 flex items-center gap-0.5">
                    {[1, 2, 3].map((i) => (
                      <Star
                        key={i}
                        className={`h-4 w-4 ${i <= stars ? "fill-[#F5B027] text-[#F5B027] drop-shadow-[0_0_5px_rgba(245,176,39,0.7)]" : "text-[#F5B027]/30"}`}
                      />
                    ))}
                  </div>
                  <span className="mt-1 text-[11px] sm:text-[10px] font-bold text-[#C8C1D8] leading-tight text-center">
                    {cfg.isRealmEnd ? `Bölüm ${stage} • Kupa` : cfg.isBoss ? `Bölüm ${stage} • Patron` : `Bölüm ${stage}`}
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RealmSignpost({ realmIndex, storyStars }: { realmIndex: number; storyStars: Record<string, StoryStageProgress> }) {
  const realm = REALMS[realmIndex - 1];
  if (!realm) return null;
  const open = isRealmGateOpen(storyStars, realm.index);
  return (
    <div className={`my-5 sm:my-6 flex ${realm.index % 2 === 1 ? "justify-start pl-1" : "justify-end pr-1"}`}>
      <div
        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 shadow-[0_6px_20px_rgba(0,0,0,0.35)] ${
          open
            ? "border-[#F5B027]/40 bg-[linear-gradient(90deg,rgba(37,32,46,0.95),rgba(58,42,26,0.95),rgba(37,32,46,0.95))]"
            : "border-white/10 bg-[#211C2B]/90"
        }`}
      >
        {open ? (
          <Crown className="h-4 w-4 text-[#F5B027] shrink-0" />
        ) : (
          <Lock className="h-4 w-4 text-[#9A93AA] shrink-0" />
        )}
        <span className={`text-[11px] sm:text-[13px] leading-snug font-extrabold ${open ? "text-[#F7CC72]" : "text-[#B8B1C6]"}`}>
          {open
            ? `Diyar ${realm.index}: ${realm.name}`
            : `${realm.index}. Diyar: ${realm.name}`}
          <span className="ml-1.5 font-semibold opacity-70">({realm.lengths.join("/")} Harfli)</span>
        </span>
      </div>
    </div>
  );
}

function NightSkyDecor() {
  const clusters = [
    { top: "3%", left: "2%", flip: false },
    { top: "22%", right: "2%", flip: true },
    { top: "46%", left: "3%", flip: false },
    { top: "70%", right: "3%", flip: true },
    { top: "90%", left: "4%", flip: false },
  ];
  const sparkles = [
    { top: "8%", left: "86%", size: 10 },
    { top: "17%", left: "14%", size: 7 },
    { top: "34%", left: "82%", size: 9 },
    { top: "58%", left: "11%", size: 8 },
    { top: "78%", left: "88%", size: 7 },
    { top: "94%", left: "78%", size: 9 },
  ];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      {clusters.map((c, i) => (
        <svg
          key={i}
          viewBox="0 0 120 90"
          className="absolute h-[90px] w-[120px] opacity-45"
          style={{ top: c.top, left: c.left, right: c.right, transform: c.flip ? "scaleX(-1)" : undefined }}
        >
          <path d="M 14 62 L 38 36 L 66 52 L 92 18 L 108 34" fill="none" stroke="#A68DF0" strokeWidth="0.8" strokeDasharray="2 3" opacity="0.7" />
          <path d="M 38 36 L 52 12" fill="none" stroke="#F5B027" strokeWidth="0.7" opacity="0.55" />
          {[
            [14, 62, 1.6],
            [38, 36, 2.4],
            [52, 12, 1.3],
            [66, 52, 1.8],
            [92, 18, 2.2],
            [108, 34, 1.4],
          ].map(([cx, cy, r], j) => (
            <circle key={j} cx={cx} cy={cy} r={r} fill={j % 3 === 0 ? "#FFE29B" : "#D7CBFF"} />
          ))}
        </svg>
      ))}
      {sparkles.map((s, i) => (
        <span
          key={i}
          className="absolute text-[#FFE7A6] animate-pulse"
          style={{ top: s.top, left: s.left, fontSize: s.size, animationDelay: `${i * 0.4}s`, opacity: 0.55 }}
        >
          ✦
        </span>
      ))}
    </div>
  );
}

function GateBand({ realmIndex, storyStars }: { realmIndex: number; storyStars: Record<string, StoryStageProgress> }) {
  const stars = countRealmStars(storyStars, realmIndex);
  const open = stars >= REALM_GATE_STARS;
  const missing = Math.max(0, REALM_GATE_STARS - stars);
  const pct = Math.min(100, (stars / REALM_GATE_STARS) * 100);
  return (
    <div className="relative my-4">
      <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-gradient-to-r from-transparent via-[#F5B027]/70 to-transparent" />
      <div className="relative w-full overflow-hidden rounded-2xl border-2 border-[#F5B027]/70 bg-[linear-gradient(115deg,#3D2E18_0%,#251C2B_55%,#18141E_100%)] px-4 py-3.5 shadow-[0_0_34px_rgba(245,176,39,0.25),inset_0_1px_0_rgba(255,230,160,0.4)]">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-b from-[#FFE29B] via-[#F5B027] to-[#8F5E12]" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-2 bg-gradient-to-b from-[#FFE29B] via-[#F5B027] to-[#8F5E12]" />
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-[#FFE29B]/80 bg-[radial-gradient(circle_at_30%_25%,#FFF0BE,#F5B027_55%,#9C6110)] shadow-[0_0_22px_rgba(245,176,39,0.55),inset_0_2px_4px_rgba(255,255,255,0.6)]">
            {open ? (
              <Sparkles className="h-7 w-7 text-[#2B1E12]" />
            ) : (
              <Lock className="h-7 w-7 text-[#2B1E12]" />
            )}
          </div>
          <div className="min-w-0 flex-1 text-left">
            <h3 className="font-display text-base sm:text-lg font-extrabold tracking-[0.12em] text-[#FFE29B] [text-shadow:0_0_14px_rgba(245,176,39,0.55)]">
              YILDIZ KAPISI
            </h3>
            <p className="mt-0.5 flex items-center justify-between gap-2 text-xs font-bold text-[#F7CC72]">
              <span>{REALM_GATE_STARS} Yıldız Gerekli</span>
              <span className="rounded-full bg-black/35 px-2 py-0.5 text-white/95">
                {stars} / {REALM_GATE_STARS}
              </span>
            </p>
            <div className="relative mt-2 h-2.5 overflow-hidden rounded-full border border-[#F5B027]/40 bg-black/45">
              <div
                className="relative h-full rounded-full bg-[linear-gradient(90deg,#C9871B,#F5B027,#FFE7A6)] shadow-[0_0_14px_rgba(245,176,39,0.8)] transition-all duration-500"
                style={{ width: `${pct}%` }}
              >
                <span className="absolute inset-y-0 left-0 w-1/2 bg-[linear-gradient(110deg,transparent_20%,rgba(255,255,255,0.7)_50%,transparent_80%)] [animation:story-shimmer_2.2s_linear_infinite]" />
              </div>
            </div>
            <p className="mt-1.5 text-[11px] text-[#D7D2E2]">
              {open
                ? "Kapı açık! Sonraki diyara geçebilirsin."
                : `Kapıyı açmak için ${missing} yıldız daha gerekli.`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
