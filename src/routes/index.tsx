import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { WizardOnboarding } from "@/components/wizard-onboarding";
import { useServerFn } from "@tanstack/react-start";
import { createRoom, joinRoom } from "@/lib/room.functions";
import { trUpper } from "@/lib/game";
import { describeError } from "@/lib/messages";
import { supabase } from "@/integrations/supabase/client";
import { BRAND, canonicalLink, pageTitle } from "@/config/brand";
import { getLeaderboard, type LeaderboardPayload } from "@/lib/leaderboard.functions";
import { DailySpinWheel } from "@/components/daily-spin-wheel";
import { DailyArt, DuelArt, MarathonArt, SoloArt, StoryArt } from "@/components/mode-art";
import { MODE_ACCENTS, MODE_ACTION_CLASS, ModeCard, modeActionStyle } from "@/components/mode-card";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Crown,
  Flame,
  HelpCircle,
  KeyRound,
  PencilLine,
  Shield,
  Sparkles,
  Star,
  Swords,
  Timer,
  TrendingUp,
  Trophy,
  UserRound,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: pageTitle("Türkçe Kelime Oyunu") },
      { name: "description", content: BRAND.description },
      { property: "og:title", content: pageTitle("Türkçe Kelime Oyunu") },
      { property: "og:description", content: BRAND.description },
    ],
    links: [canonicalLink("/")],
  }),
  component: HomePage,
});

function HomePage() {
  const navigate = useNavigate();
  const createRoomFn = useServerFn(createRoom);
  const joinRoomFn = useServerFn(joinRoom);
  const fetchBoard = useServerFn(getLeaderboard);

  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [board, setBoard] = useState<LeaderboardPayload | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [dragging, setDragging] = useState(false);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef({ active: false, startX: 0, startLeft: 0, moved: false });

  useEffect(() => {
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setUserId(data.session?.user.id ?? null);
      setReady(true);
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

  useEffect(() => {
    let mounted = true;
    void fetchBoard()
      .then((res) => {
        if (mounted) setBoard(res);
      })
      .catch(() => {
        // Leaderboard preview is best-effort on home.
      });
    return () => {
      mounted = false;
    };
  }, [fetchBoard]);

  const topWeekly = useMemo(() => {
    const rows = board?.dailyWeekly ?? [];
    return rows.slice(0, 3);
  }, [board]);

  const topModeLabel = "Günlük";

  async function onCreate() {
    setErr(null);
    if (!userId) return navigate({ to: "/profile" });
    setLoading(true);
    try {
      const res = await createRoomFn({ data: {} });
      await navigate({ to: "/room/$code", params: { code: res.code } });
    } catch (e) {
      setErr(describeError(e));
    } finally {
      setLoading(false);
    }
  }

  async function onJoin() {
    setErr(null);
    if (!userId) return navigate({ to: "/profile" });
    const clean = trUpper(code).replace(/[^A-Z\u00C7\u011E\u0130\u00D6\u015E\u00DC0-9]/g, "");
    if (clean.length < 4) return setErr("Oda kodu en az 4 karakter olmalı.");
    setLoading(true);
    try {
      const res = await joinRoomFn({ data: { code: clean } });
      await navigate({ to: "/room/$code", params: { code: res.code } });
    } catch (e) {
      setErr(describeError(e));
    } finally {
      setLoading(false);
    }
  }

  function getCardsPerPage() {
    if (typeof window === "undefined") return 1;
    return window.innerWidth >= 1024 ? 2 : 1;
  }

  function getPageCount() {
    const el = carouselRef.current;
    const total = el?.children.length ?? slides.length;
    return Math.max(1, Math.ceil(total / getCardsPerPage()));
  }

  function scrollToPage(page: number) {
    const el = carouselRef.current;
    if (!el) return;
    const perPage = getCardsPerPage();
    const totalPages = Math.max(1, Math.ceil(el.children.length / perPage));
    const clamped = Math.max(0, Math.min(page, totalPages - 1));
    const childIndex = Math.min(clamped * perPage, el.children.length - 1);
    const child = el.children.item(childIndex) as HTMLElement | null;
    if (!child) return;
    el.scrollTo({ left: child.offsetLeft - 16, behavior: "smooth" });
    setActiveSlide(clamped);
  }

  function handleCarouselScroll() {
    const el = carouselRef.current;
    if (!el) return;
    const children = Array.from(el.children) as HTMLElement[];
    if (children.length === 0) return;
    const perPage = getCardsPerPage();
    const totalPages = Math.max(1, Math.ceil(children.length / perPage));
    const left = el.scrollLeft + 24;
    let nearestPage = 0;
    let min = Number.POSITIVE_INFINITY;
    for (let page = 0; page < totalPages; page++) {
      const childIndex = Math.min(page * perPage, children.length - 1);
      const child = children[childIndex];
      const d = Math.abs(child.offsetLeft - left);
      if (d < min) {
        min = d;
        nearestPage = page;
      }
    }
    setActiveSlide(nearestPage);
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return; // touch already scrolls natively
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest("button, input, a, textarea, select, label")) return;
    const el = carouselRef.current;
    if (!el) return;
    dragRef.current = { active: true, startX: e.clientX, startLeft: el.scrollLeft, moved: false };
    setDragging(true);
    el.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = carouselRef.current;
    const drag = dragRef.current;
    if (!el || !drag.active) return;
    const dx = e.clientX - drag.startX;
    if (Math.abs(dx) > 6) drag.moved = true;
    el.scrollLeft = drag.startLeft - dx;
  }

  function endDrag(e: React.PointerEvent<HTMLDivElement>) {
    const el = carouselRef.current;
    if (!el || !dragRef.current.active) return;
    dragRef.current.active = false;
    setDragging(false);
    try {
      el.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }

  function onCarouselClickCapture(e: React.MouseEvent<HTMLDivElement>) {
    if (dragRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      dragRef.current.moved = false;
    }
  }

  const slides = [
    {
      key: "marathon",
      eyebrow: "Süreye karşı",
      title: "Maraton",
      desc: "Aşama aşama kelime çöz, süreyi yen. Her aşama biraz daha zor.",
      action: "Meydan Oku",
    },
    {
      key: "story",
      eyebrow: "5 Diyar • 50 Bölüm",
      title: "Kraliyet Yolculuğu",
      desc: "Diyarları fethet, yıldız topla ve taht yolunda ilerle.",
      action: "Maceraya Başla",
    },
    {
      key: "daily",
      eyebrow: "Her gün yeni kelime",
      title: "Günlük Kelime",
      desc: "Herkes aynı kelimeyi çözer. Serini koru, ödül kazan.",
      action: "Günü Çöz",
    },
    {
      key: "duel",
      eyebrow: "Canlı düello",
      title: "Arkadaşla Oyna",
      desc: "Oda kur, kodu paylaş, aynı kelimeyi birlikte çöz.",
      action: "Hemen Oyna",
    },
    {
      key: "solo",
      eyebrow: "Pratik modu",
      title: "Tek Kişilik",
      desc: "İstediğin kadar oyna, yeni kelimelerle kendini geliştir.",
      action: "Pratik Yap",
    },
  ];

  return (
    <main className="min-h-screen px-4 py-5 sm:py-8 pb-28 md:pb-10">
      <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">
        {/* Günlük Meydan Okuma Banner */}
        <Link
          to="/daily"
          className="group block rounded-[20px] border border-white/10 bg-[#25202E] px-4 sm:px-5 py-4 shadow-[0_12px_40px_rgba(0,0,0,0.25)] hover:border-[#F5B027]/35 transition"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-[17px] sm:text-lg font-extrabold text-white tracking-tight">
                Günlük Meydan Okuma
              </h2>
              <p className="mt-1 text-[13px] text-[#9E98A8] flex items-center gap-1.5">
                Günün kelimesini bul
                <Sparkles aria-hidden className="h-3.5 w-3.5 text-[#F5B027]" />
              </p>
            </div>
            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <div className="hidden sm:flex h-10 w-10 items-center justify-center rounded-full bg-[#F5B027]/15 text-[#F5B027]">
                <Sparkles className="h-5 w-5" />
              </div>
              <span className="inline-flex items-center justify-center rounded-[14px] bg-[#F5B027] px-5 py-2.5 text-sm font-extrabold text-[#15111C]! shadow-[0_8px_20px_rgba(245,176,39,0.28)] group-hover:brightness-105 transition">
                Oyna
              </span>
            </div>
          </div>
        </Link>

        {/* Modlar */}
        <div className="flex items-center justify-between px-1 gap-3">
          <h2 className="text-[28px] sm:text-3xl font-extrabold tracking-tight text-white">
            Modlar
          </h2>
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                aria-label="Önceki modlar"
                onClick={() => scrollToPage(activeSlide - 1)}
                disabled={activeSlide === 0}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/12 bg-[#25202E] text-[#CFC9D8] hover:bg-white/8 hover:text-white transition disabled:opacity-35 disabled:pointer-events-none"
              >
                <ChevronLeft className="h-4.5 w-4.5" />
              </button>
              <button
                type="button"
                aria-label="Sonraki modlar"
                onClick={() => scrollToPage(activeSlide + 1)}
                disabled={activeSlide >= getPageCount() - 1}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/12 bg-[#25202E] text-[#CFC9D8] hover:bg-white/8 hover:text-white transition disabled:opacity-35 disabled:pointer-events-none"
              >
                <ChevronRight className="h-4.5 w-4.5" />
              </button>
            </div>
            <Link
              to="/kilavuz"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/12 bg-[#25202E] text-[#CFC9D8] hover:bg-white/8 hover:text-white transition"
              aria-label="Kılavuz"
            >
              <HelpCircle className="h-4.5 w-4.5" />
            </Link>
          </div>
        </div>

        {/* Carousel */}
        <div className="relative">
          <div
            ref={carouselRef}
            data-tour-carousel
            onScroll={handleCarouselScroll}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerLeave={endDrag}
            onPointerCancel={endDrag}
            onClickCapture={onCarouselClickCapture}
            className={`flex gap-4 lg:gap-6 overflow-x-auto snap-x snap-mandatory hide-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 select-none ${dragging ? "cursor-grabbing snap-none" : "cursor-grab"}`}
          >
            {/* Kart 1: Maraton */}
            <ModeCard
              tour="marathon"
              accent={MODE_ACCENTS.marathon}
              badgeIcon={Timer}
              badge={slides[0].eyebrow}
              title={slides[0].title}
              desc={slides[0].desc}
              pills={[
                { icon: Clock3, text: "2.5 dk / 2 dk" },
                { icon: TrendingUp, text: "Aşama aşama zorlaşır" },
              ]}
              art={<MarathonArt />}
            >
              <Link
                to="/maraton"
                className={MODE_ACTION_CLASS}
                style={modeActionStyle(MODE_ACCENTS.marathon)}
              >
                <Flame className="h-4 w-4" />
                {slides[0].action}
              </Link>
            </ModeCard>

            {/* Kart 2: Kraliyet Yolculuğu */}
            <ModeCard
              tour="story"
              accent={MODE_ACCENTS.story}
              badgeIcon={Crown}
              badge={slides[1].eyebrow}
              title={slides[1].title}
              desc={slides[1].desc}
              pills={[
                { icon: Shield, text: "50 Bölüm" },
                { icon: Star, text: "Yıldız & Kupa" },
              ]}
              art={<StoryArt />}
            >
              <Link
                to="/story"
                className={MODE_ACTION_CLASS}
                style={modeActionStyle(MODE_ACCENTS.story)}
              >
                <Crown className="h-4 w-4" />
                {slides[1].action}
              </Link>
            </ModeCard>

            {/* Kart 3: Günlük */}
            <ModeCard
              tour="daily"
              accent={MODE_ACCENTS.daily}
              badgeIcon={CalendarDays}
              badge={slides[2].eyebrow}
              title={slides[2].title}
              desc={slides[2].desc}
              art={<DailyArt />}
            >
              <Link
                to="/daily"
                className={MODE_ACTION_CLASS}
                style={modeActionStyle(MODE_ACCENTS.daily)}
              >
                <CalendarDays className="h-4 w-4" />
                {slides[2].action}
              </Link>
            </ModeCard>

            {/* Kart 4: Düello */}
            <ModeCard
              tour="duel"
              accent={MODE_ACCENTS.duel}
              badgeIcon={Swords}
              badge={slides[3].eyebrow}
              title={slides[3].title}
              desc={slides[3].desc}
              art={<DuelArt />}
            >
              <div className="space-y-3">
                {ready && userId ? (
                  <>
                    <button
                      onClick={onCreate}
                      disabled={loading}
                      className={MODE_ACTION_CLASS}
                      style={modeActionStyle(MODE_ACCENTS.duel)}
                    >
                      <Swords className="h-4 w-4" />
                      {loading ? "Kuruluyor..." : "Oda Kur"}
                    </button>
                    <div className="flex items-center gap-2 max-w-[320px]">
                      <div className="relative flex-1">
                        <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9E98A8]" />
                        <input
                          value={code}
                          onChange={(e) => setCode(trUpper(e.target.value).slice(0, 8))}
                          onKeyDown={(e) => e.key === "Enter" && void onJoin()}
                          placeholder="ODA KODU"
                          className="h-11 w-full rounded-xl bg-black/20 border border-white/10 pl-9 pr-3 text-sm font-semibold tracking-[0.18em] placeholder:tracking-normal placeholder:text-[#8f89a0] outline-none focus:ring-2 focus:ring-[#A68DF0]/50"
                        />
                      </div>
                      <button
                        onClick={onJoin}
                        disabled={loading || code.trim().length < 4}
                        className="h-11 px-4 rounded-xl bg-[#A68DF0] text-[#18141E] text-sm font-extrabold hover:brightness-105 transition disabled:opacity-45"
                      >
                        Katıl
                      </button>
                    </div>
                  </>
                ) : (
                  <Link
                    to="/profile"
                    className={MODE_ACTION_CLASS}
                    style={modeActionStyle(MODE_ACCENTS.duel)}
                  >
                    <PencilLine className="h-4 w-4" />
                    Giriş yap ve oyna
                  </Link>
                )}
              </div>
            </ModeCard>

            {/* Kart 5: Tek kişilik */}
            <ModeCard
              tour="solo"
              accent={MODE_ACCENTS.solo}
              badgeIcon={UserRound}
              badge={slides[4].eyebrow}
              title={slides[4].title}
              desc={slides[4].desc}
              art={<SoloArt />}
            >
              <Link
                to="/solo"
                className={MODE_ACTION_CLASS}
                style={modeActionStyle(MODE_ACCENTS.solo)}
              >
                <UserRound className="h-4 w-4" />
                {slides[4].action}
              </Link>
            </ModeCard>
          </div>

          {/* Pagination dots */}
          <div className="mt-3 flex items-center justify-center gap-2 lg:hidden">
            {slides.map((s, i) => (
              <button
                key={s.key}
                aria-label={`${s.title} kartına git`}
                onClick={() => scrollToPage(i)}
                className={`h-1.5 rounded-full transition-all ${i === activeSlide ? "w-5 bg-[#F5B027]" : "w-1.5 bg-white/20 hover:bg-white/35"}`}
              />
            ))}
          </div>
          <div className="mt-3 hidden lg:flex items-center justify-center gap-2">
            {Array.from({ length: Math.max(1, Math.ceil(slides.length / 2)) }).map((_, i) => {
              const label = slides
                .slice(i * 2, i * 2 + 2)
                .map((s) => s.title)
                .join(" & ");
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`${label} sayfasına git`}
                  onClick={() => scrollToPage(i)}
                  className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 transition ${i === activeSlide ? "bg-white/[0.07] text-white" : "text-[#9E98A8] hover:text-white"}`}
                >
                  <span
                    className={`h-1.5 rounded-full transition-all ${i === activeSlide ? "w-5 bg-[#F5B027]" : "w-1.5 bg-white/20"}`}
                  />
                  <span className="text-[11px] font-bold">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {err && (
          <p className="text-sm text-[#ff9b9b] bg-[#3a1f28] border border-[#7a3142] rounded-xl px-3 py-2">
            {err}
          </p>
        )}

        <DailySpinWheel isSignedIn={Boolean(userId)} />

        {/* Liderlik önizleme */}
        <section className="rounded-[20px] border border-white/10 bg-[#25202E] p-4 sm:p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#332D3F] text-[#CBB7FF] border border-white/6">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-[17px] font-extrabold text-white">Liderlik tablosu</h3>
                <p className="mt-0.5 text-xs text-[#9E98A8]">
                  Bu haftanın en iyileri - {topModeLabel} sıralaması
                </p>
              </div>
            </div>
            <Link
              to="/liderlik"
              className="inline-flex items-center gap-1 text-sm font-bold text-[#F5B027] hover:brightness-110 transition shrink-0"
            >
              Tümünü gör
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-4 space-y-2">
            {topWeekly.length > 0 ? (
              topWeekly.map((row, index) => (
                <div
                  key={row.id}
                  className="flex items-center gap-3 rounded-xl bg-white/[0.03] border border-white/6 px-3 py-2.5"
                >
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold ${index === 0 ? "bg-[#F5B027]/18 text-[#F5B027]" : index === 1 ? "bg-[#A68DF0]/18 text-[#CBB7FF]" : "bg-white/8 text-[#D7D2E2]"}`}
                  >
                    {index === 0 ? <Crown className="h-3.5 w-3.5" /> : index + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{row.display_name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-white">{row.wins} galibiyet</p>
                    <p className="text-[11px] text-[#9E98A8]">{row.games} oyun</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-xl bg-white/[0.03] border border-white/6 px-4 py-5 text-center">
                <p className="text-sm font-semibold text-white">Bu hafta ilk sırayı sen al</p>
                <p className="mt-1 text-xs text-[#9E98A8]">
                  Birkaç oyun oyna, haftalık liderlikte adın görünsün.
                </p>
              </div>
            )}
          </div>

          <Link
            to="/liderlik"
            className="mt-4 flex items-center justify-center gap-2 w-full rounded-xl bg-[#332D3F] border border-white/8 px-4 py-3 text-sm font-semibold text-white hover:bg-[#3b3448] transition"
          >
            <Trophy className="h-4 w-4 text-[#CBB7FF]" />
            Haftalık sıralamayı gör
          </Link>
        </section>

        <p className="text-center text-[11px] text-[#7f7a8a]">{BRAND.name} • Türkçe kelime oyunu</p>
      </div>
      <WizardOnboarding />
    </main>
  );
}
