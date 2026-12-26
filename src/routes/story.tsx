import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  ArrowUp,
  Coins,
  Crown,
  Lock,
  Star,
  X,
  Zap,
} from "lucide-react";
import {
  letters,
  parseResult,
  TR_LETTERS,
  trUpper,
  type LetterResult,
} from "@/lib/game";
import { canonicalLink, pageTitle, BRAND } from "@/config/brand";
import { getStoryProgress, startStoryStage, submitStoryGuess, type StoryProfileState } from "@/lib/story.functions";
import {
  canPlayStage,
  countRealmStars,
  getRealmForStage,
  getStageConfig,
  type StoryStageProgress,
} from "@/lib/story";
import { describeError } from "@/lib/messages";
import { ConfettiBurst } from "@/components/confetti-burst";
import { GameKeyboard } from "@/components/game-keyboard";
import { StoryMap } from "@/components/story-map";
import { announceGold, flyGoldToWallet } from "@/lib/gold-flight";
import { setStoryPlaying } from "@/lib/game-chrome";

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

const REVEAL_STEP_MS = 120;
const REVEAL_FLIP_MS = 550;

function StoryPage() {
  const fetchProgress = useServerFn(getStoryProgress);
  const beginStage = useServerFn(startStoryStage);
  const sendGuess = useServerFn(submitStoryGuess);

  const [signedIn, setSignedIn] = useState(false);
  const [profile, setProfile] = useState<StoryProfileState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [view, setView] = useState<View>("map");
  const [selectedStage, setSelectedStage] = useState<number | null>(null);
  const [playStage, setPlayStage] = useState<number>(1);
  const [sessionId, setSessionId] = useState("");

  // Kelime sunucuda kalır; burada yalnızca aynı uzunlukta bir yer tutucu bulunur.
  const [target, setTarget] = useState<string>("");
  const [guesses, setGuesses] = useState<Array<{ guess: string; result: LetterResult[] }>>([]);
  const [draft, setDraft] = useState("");
  const [flipRow, setFlipRow] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [playError, setPlayError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<ResultState | null>(null);
  const activeNodeRef = useRef<HTMLDivElement | null>(null);
  const [showTop, setShowTop] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const flyingRef = useRef(false);
  const goldChipRef = useRef<HTMLSpanElement | null>(null);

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
  // Kazanma ekranı açıkken yeni bakiye, altın göstergeye ulaşınca görünür.
  const pendingGold = view === "result" && !leaving ? (lastResult?.goldEarned ?? 0) : 0;
  const shownGold = Math.max(0, (profile?.gold ?? 0) - pendingGold);

  // Oyun ekranında oyun kipi düzenine geç (alt menü ve footer gizlenir); çıkınca geri al
  useLayoutEffect(() => {
    setStoryPlaying(view === "play");
    return () => setStoryPlaying(false);
  }, [view]);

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

  /** Kazanılan altını bakiyeye uçurur, ardından haritaya döner. */
  async function leaveResult() {
    if (flyingRef.current) return;
    flyingRef.current = true;
    await flyGoldToWallet(goldChipRef.current, lastResult?.goldEarned ?? 0);
    setLeaving(true);
    if (profile) announceGold(profile.gold);
    if (lastResult?.goldEarned) await new Promise((r) => setTimeout(r, 260));
    flyingRef.current = false;
    setView("map");
  }

  async function startStage(stage: number) {
    if (!signedIn) {
      setSelectedStage(stage);
      return;
    }
    if (busy) return;
    const check = canPlayStage(stage, storyStage, storyStars);
    if (!check.ok) {
      setError(check.reason ?? "Bu bölüm kilitli.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const started = await beginStage({ data: { stage } });
      setSessionId(started.sessionId);
      setPlayStage(stage);
      setTarget("?".repeat(started.length));
      setGuesses(started.guesses.map((g) => ({ guess: g.guess, result: parseResult(g.result) })));
      setDraft("");
      setFlipRow(null);
      setPlayError(null);
      setLastResult(null);
      setLeaving(false);
      if (profile) announceGold(profile.gold);
      setView("play");
    } catch (e) {
      setError(describeError(e, "Bölüm başlatılamadı. Tekrar dene."));
    } finally {
      setSelectedStage(null);
      setBusy(false);
    }
  }

  const submitGuess = useCallback(async () => {
    if (view !== "play" || !target || busy) return;
    const word = trUpper(draft.trim());
    if (letters(word).length !== target.length) {
      setPlayError(`${target.length} harfli geçerli bir kelime gir.`);
      return;
    }
    setPlayError(null);
    setBusy(true);
    try {
      const res = await sendGuess({ data: { sessionId, guess: word } });
      setGuesses((prev) => [...prev, { guess: word, result: parseResult(res.result) }]);
      setFlipRow(guesses.length);
      setDraft("");
      const reward = res.reward;
      if (reward) {
        // Sonuç ekranı, son satırın harf animasyonu bitmeden açılmasın
        await new Promise((r) =>
          setTimeout(r, (target.length - 1) * REVEAL_STEP_MS + REVEAL_FLIP_MS + 250),
        );
        setProfile((p) =>
          p
            ? {
                ...p,
                xp: reward.totalXp,
                level: reward.level,
                story_stage: reward.storyStage,
                story_stars: reward.storyStars,
                trophies: reward.trophies,
                gold: reward.gold,
              }
            : p,
        );
        setLastResult({
          stage: playStage,
          won: res.won,
          stars: reward.stars,
          xpEarned: reward.xpEarned,
          goldEarned: reward.goldEarned,
          target: res.target ?? "",
        });
        setView("result");
      }
    } catch (e) {
      setPlayError(describeError(e, "Tahmin gönderilemedi. Tekrar dene."));
    } finally {
      setBusy(false);
    }
  }, [view, target, busy, draft, guesses.length, sessionId, playStage, sendGuess]);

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

  const onKey = useCallback(
    (k: string) => {
      if (k === "ENTER") void submitGuess();
      else if (k === "BACK") handleDelete();
      else handleChar(k);
    },
    [submitGuess, handleDelete, handleChar],
  );

  useEffect(() => {
    if (view !== "play") return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Enter") {
        e.preventDefault();
        onKey("ENTER");
      } else if (e.key === "Backspace") {
        e.preventDefault();
        onKey("BACK");
      } else {
        const ch = trUpper(e.key);
        if (ch.length === 1 && TR_LETTERS.includes(ch)) {
          e.preventDefault();
          onKey(ch);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [view, onKey]);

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
    <main
      className={
        view === "play"
          ? "relative h-full min-h-0 overflow-y-auto overflow-x-hidden bg-transparent"
          : "relative min-h-screen pb-28 overflow-x-clip bg-transparent"
      }
    >
      {/* Fixed top bar */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-[#18141E]/85 border-b border-[#F5B027]/20">
        <div className={`mx-auto max-w-xl px-4 flex items-center gap-3 ${view === "play" ? "py-1.5" : "py-3"}`}>
          {view !== "map" ? (
            <button
              onClick={() => (view === "result" ? void leaveResult() : setView("map"))}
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
              <span className="truncate">{view === "play" ? `Bölüm ${playStage}` : "Kraliyet Yolculuğu"}</span>
            </div>
            <p className="text-[11px] text-[#F7CC72]/80 truncate">
              {view === "play" ? getStageConfig(playStage).realmName : activeRealm.name}
            </p>
          </div>
          {view === "play" ? (
            <span className="shrink-0 rounded-xl bg-white/5 border border-white/10 px-3 py-1.5 text-xs font-bold text-[#D7D2E2]">
              {target.length} harf • {guesses.length}/6
            </span>
          ) : (
            <div className="flex items-center gap-2 shrink-0 text-xs font-bold">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F5B027]/12 border border-[#F5B027]/30 px-2.5 py-1.5 text-[#F5B027]">
                <Star className="h-3.5 w-3.5 fill-[#F5B027]" />
                {realmStars}/30
              </span>
              <span
                data-gold-wallet
                className="inline-flex items-center gap-1 rounded-full bg-white/5 border border-white/10 px-2.5 py-1.5 text-[#F7E7D3]"
              >
                <Coins className="h-3.5 w-3.5 text-[#F5B027]" />
                {shownGold}
              </span>
            </div>
          )}
        </div>
      </header>

      {error && (
        <div className="mx-auto max-w-xl px-4 pt-3">
          <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">{error}</p>
        </div>
      )}

      {view === "map" && (
        <div className="relative mx-auto w-full max-w-6xl px-4 py-6">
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
            player={
              profile
                ? { name: profile.display_name, avatarUrl: profile.avatar_url, level: profile.level }
                : null
            }
            onSelect={(stage) => setSelectedStage(stage)}
          />
          </div>
        </div>
      )}

      {view === "play" && (
        <div
          className="game-fit mx-auto max-w-2xl px-3 sm:px-4 py-2 sm:py-3"
          style={{ "--cols": target.length || 5 } as CSSProperties}
        >
          <div
            className="mx-auto grid w-fit gap-1.5 rounded-2xl border border-[#F5B027]/20 bg-[#18141E]/75 p-2.5"
            style={{ gridTemplateColumns: `repeat(${target.length || 5}, var(--tile-size))` }}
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
                        className={`flex aspect-square items-center justify-center rounded-lg border border-white/10 text-xl font-extrabold text-white ${
                          flipRow === row ? "tile-reveal" : ""
                        }`}
                        style={
                          {
                            backgroundColor: bg,
                            "--tile-bg": bg,
                            animationDelay: `${col * REVEAL_STEP_MS}ms`,
                          } as CSSProperties
                        }
                      >
                        {ch}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {playError && <p className="mt-2 text-center text-xs text-red-300">{playError}</p>}

          <div className="mt-3">
            <GameKeyboard onKey={onKey} keyState={keyState} disabled={busy} />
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
              <span
                ref={goldChipRef}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F5B027]/10 border border-[#F5B027]/25 px-3 py-2 text-sm font-bold text-[#F5B027]"
              >
                <Coins className="h-4 w-4" />+{lastResult.goldEarned} Altın
              </span>
            </div>

            <div className="mt-6 flex flex-col gap-2">
              <button
                onClick={() => startStage(playStage)}
                className="h-11 rounded-xl bg-[#F5B027] text-[#18141E] text-sm font-extrabold"
              >
                Tekrar Oyna (Farklı Kelime)
              </button>
              <button
                onClick={() => void leaveResult()}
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
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
            onClick={() => setSelectedStage(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Bölüm ${selectedStage}`}
              className="relative w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-[#F5B027]/40 bg-[#18141E] px-6 py-5 shadow-[0_24px_70px_rgba(0,0,0,0.7),0_0_34px_rgba(245,176,39,0.14)]"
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

              <StageRewards stage={selectedStage} storyStars={storyStars} />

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

function StageRewards({ stage, storyStars }: { stage: number; storyStars: Record<string, StoryStageProgress> }) {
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
