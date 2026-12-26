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
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  HelpCircle,
  KeyRound,
  Map,
  PencilLine,
  Sparkles,
  Swords,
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
    { key: "marathon", eyebrow: "Süreye karşı", title: "Maraton", desc: "Aşama aşama kelime çöz, süreyi yen. Her aşama biraz daha zor.", tone: "gold" as const, action: "Meydan Oku" },
    { key: "story", eyebrow: "👑 5 DİYAR • 50 BÖLÜM", title: "Kraliyet Yolculuğu", desc: "Diyarları fethet, yıldız topla ve taht yolunda ilerle.", tone: "royal" as const, action: "Maceraya Başla" },
    { key: "daily", eyebrow: "Her gün yeni kelime", title: "Günlük Kelime", desc: "Herkes aynı kelimeyi çözer. Serini koru, ödül kazan.", tone: "gold" as const, action: "Günü Çöz" },
    { key: "duel", eyebrow: "Canlı düello", title: "Arkadaşla Oyna", desc: "Oda kur, kodu paylaş, aynı kelimeyi birlikte çöz.", tone: "lilac" as const, action: "Hemen Oyna" },
    { key: "solo", eyebrow: "Pratik modu", title: "Tek Kişilik", desc: "İstediğin kadar oyna, yeni kelimelerle kendini geliştir.", tone: "mint" as const, action: "Pratik Yap" },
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
                <span aria-hidden>✨</span>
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
          <h2 className="text-[28px] sm:text-3xl font-extrabold tracking-tight text-white">Modlar</h2>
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
            <article data-tour="marathon" className="snap-start shrink-0 w-[84%] sm:w-[68%] lg:w-[calc(50%-0.75rem)] rounded-[24px] border border-[#F5B027]/70 bg-[linear-gradient(160deg,#4a2e1a_0%,#6a3a1f_45%,#8a4a1f_100%)] p-5 sm:p-6 min-h-[360px] sm:min-h-[380px] shadow-[0_0_0_1px_rgba(245,176,39,0.15),0_24px_60px_rgba(0,0,0,0.35)] relative overflow-hidden">
              <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#F5B027]/10 blur-2xl" />
              <div className="relative flex h-full flex-col sm:flex-row sm:items-stretch gap-4 sm:gap-5">
                <div className="flex-1 flex flex-col min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#FFD38A]">{slides[0].eyebrow}</p>
                  <h3 className="mt-3 text-3xl sm:text-4xl font-extrabold text-white leading-tight">{slides[0].title}</h3>
                  <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#F3E2CC] max-w-[280px]">{slides[0].desc}</p>
                  <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
                    <span className="rounded-full bg-black/20 border border-white/10 px-2.5 py-1 text-[#F7E7D3]">2.5 dk / 2 dk</span>
                    <span className="rounded-full bg-black/20 border border-white/10 px-2.5 py-1 text-[#F7E7D3]">Aşama aşama zorlaşır</span>
                  </div>
                  <div className="flex-1 flex items-center justify-center py-4 sm:hidden">
                    <MarathonArt />
                  </div>
                  <div className="mt-auto pt-2 sm:pt-6">
                    <Link
                      to="/maraton"
                      className="inline-flex items-center gap-2 rounded-2xl bg-[#F5B027] px-5 py-3 text-sm font-extrabold text-[#18141E] hover:brightness-105 transition shadow-[0_10px_24px_rgba(245,176,39,0.25)]"
                    >
                      <Flame className="h-4 w-4" />
                      Meydan Oku
                    </Link>
                  </div>
                </div>
                <div className="hidden sm:flex sm:w-[200px] lg:w-[220px] items-center justify-center py-2 shrink-0">
                  <MarathonArt />
                </div>
              </div>
            </article>

            {/* Kart 2: Kraliyet Yolculuğu */}
            <article data-tour="story" className="snap-start shrink-0 w-[84%] sm:w-[68%] lg:w-[calc(50%-0.75rem)] rounded-[24px] border border-[#F5B027]/60 bg-[linear-gradient(160deg,#18141E_0%,#25202E_45%,#3a2a1a_100%)] p-5 sm:p-6 min-h-[360px] sm:min-h-[380px] shadow-[0_0_0_1px_rgba(245,176,39,0.12),0_24px_60px_rgba(0,0,0,0.35)] relative overflow-hidden">
              <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-[#F5B027]/12 blur-2xl" />
              <div className="absolute left-4 bottom-6 h-28 w-28 rounded-full bg-[#A68DF0]/10 blur-2xl" />
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_28%,rgba(245,176,39,0.16),transparent_48%)] pointer-events-none" />
              <div className="relative flex h-full flex-col sm:flex-row sm:items-stretch gap-4 sm:gap-5">
                <div className="flex-1 flex flex-col min-w-0">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#F5B027] [text-shadow:0_0_12px_rgba(245,176,39,0.45)]">
                    {slides[1].eyebrow}
                  </p>
                  <h3 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold text-white leading-tight [text-shadow:0_2px_18px_rgba(245,176,39,0.25)]">
                    {slides[1].title}
                  </h3>
                  <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#E8DCCB] max-w-[280px]">{slides[1].desc}</p>
                  <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/25 border border-[#F5B027]/25 px-2.5 py-1 text-[#F7E7D3]">🛡️ 50 Bölüm</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/25 border border-[#F5B027]/25 px-2.5 py-1 text-[#F7E7D3]">⭐ Yıldız &amp; Kupa</span>
                  </div>
                  <div className="flex-1 flex items-center justify-center py-1 sm:hidden"><StoryArt /></div>
                  <div className="mt-auto pt-2 sm:pt-6">
                    <Link
                      to="/story"
                      className="group inline-flex items-center gap-2 rounded-2xl bg-[#F5B027] px-5 py-3 text-sm font-extrabold text-[#18141E] hover:brightness-110 hover:-translate-y-0.5 hover:shadow-[0_0_30px_rgba(245,176,39,0.6)] active:translate-y-0 transition shadow-[0_10px_28px_rgba(245,176,39,0.35)]"
                    >
                      <span>👑 Maceraya Başla</span>
                    </Link>
                  </div>
                </div>
                <div className="hidden sm:flex sm:w-[200px] lg:w-[220px] items-center justify-center py-1 shrink-0"><StoryArt /></div>
              </div>
            </article>

            {/* Kart 3: Günlük */}
            <article data-tour="daily" className="snap-start shrink-0 w-[84%] sm:w-[68%] lg:w-[calc(50%-0.75rem)] rounded-[24px] border border-[#2DD4BF]/45 bg-[linear-gradient(160deg,#0F2A2E_0%,#133C42_45%,#164E54_100%)] p-5 sm:p-6 min-h-[360px] sm:min-h-[380px] shadow-[0_0_0_1px_rgba(45,212,191,0.12),0_24px_60px_rgba(0,0,0,0.30)] relative overflow-hidden">
              <div className="absolute -right-8 -top-8 h-36 w-36 rounded-full bg-[#2DD4BF]/10 blur-2xl" />
              <div className="relative flex h-full flex-col sm:flex-row sm:items-stretch gap-4 sm:gap-5">
                <div className="flex-1 flex flex-col min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7FE7D8]">{slides[2].eyebrow}</p>
                  <h3 className="mt-3 text-3xl sm:text-4xl font-extrabold text-white leading-tight">{slides[2].title}</h3>
                  <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#D7F3EE] max-w-[280px]">{slides[2].desc}</p>
                  <div className="flex-1 flex items-center justify-center py-4 sm:hidden">
                    <DailyArt />
                  </div>
                  <div className="mt-auto pt-2 sm:pt-6">
                    <Link
                      to="/daily"
                      className="inline-flex items-center gap-2 rounded-2xl bg-[#2DD4BF] px-5 py-3 text-sm font-extrabold text-[#081C1E] hover:bg-[#14B8A6] transition shadow-[0_10px_24px_rgba(45,212,191,0.25)]"
                    >
                      <CalendarDays className="h-4 w-4" />
                      {slides[2].action}
                    </Link>
                  </div>
                </div>
                <div className="hidden sm:flex sm:w-[200px] lg:w-[220px] items-center justify-center py-2 shrink-0">
                  <DailyArt />
                </div>
              </div>
            </article>

            {/* Kart 4: Düello */}
            <article data-tour="duel" className="snap-start shrink-0 w-[84%] sm:w-[68%] lg:w-[calc(50%-0.75rem)] rounded-[24px] border border-[#A68DF0]/70 bg-[linear-gradient(160deg,#353042_0%,#3a314d_45%,#453963_100%)] p-5 sm:p-6 min-h-[360px] sm:min-h-[380px] shadow-[0_0_0_1px_rgba(166,141,240,0.15),0_24px_60px_rgba(0,0,0,0.35)] relative overflow-hidden">
              <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#A68DF0]/10 blur-2xl" />
              <div className="relative flex h-full flex-col sm:flex-row sm:items-stretch gap-4 sm:gap-5">
                <div className="flex-1 flex flex-col min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#CBB7FF]">{slides[3].eyebrow}</p>
                  <h3 className="mt-3 text-3xl sm:text-4xl font-extrabold text-white leading-tight">{slides[3].title}</h3>
                  <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#D1CDD9] max-w-[280px]">{slides[3].desc}</p>

                  <div className="flex-1 flex items-center justify-center py-4 sm:hidden">
                    <DuelArt />
                  </div>
                  <div className="mt-auto pt-2 sm:pt-6 space-y-3">
                    {ready && userId ? (
                      <>
                        <button
                          onClick={onCreate}
                          disabled={loading}
                          className="inline-flex items-center gap-2 rounded-2xl border border-[#A68DF0]/45 bg-white/[0.06] px-5 py-3 text-sm font-bold text-white hover:bg-white/[0.1] transition disabled:opacity-50"
                        >
                          <Swords className="h-4 w-4 text-[#CBB7FF]" />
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
                        className="inline-flex items-center gap-2 rounded-2xl border border-[#A68DF0]/45 bg-white/[0.06] px-5 py-3 text-sm font-bold text-white hover:bg-white/[0.1] transition"
                      >
                        <PencilLine className="h-4 w-4 text-[#CBB7FF]" />
                        Giriş yap ve oyna
                      </Link>
                    )}
                  </div>
                </div>

                <div className="hidden sm:flex sm:w-[200px] lg:w-[220px] items-center justify-center py-2 shrink-0">
                  <DuelArt />
                </div>
              </div>
            </article>

            {/* Kart 5: Tek kişilik */}
            <article data-tour="solo" className="snap-start shrink-0 w-[84%] sm:w-[68%] lg:w-[calc(50%-0.75rem)] rounded-[24px] border border-[#7ED7A6]/45 bg-[linear-gradient(160deg,#243530_0%,#26443a_45%,#255047_100%)] p-5 sm:p-6 min-h-[360px] sm:min-h-[380px] shadow-[0_0_0_1px_rgba(126,215,166,0.10),0_24px_60px_rgba(0,0,0,0.28)] relative overflow-hidden">
              <div className="absolute -right-8 -top-8 h-36 w-36 rounded-full bg-[#7ED7A6]/10 blur-2xl" />
              <div className="relative flex h-full flex-col sm:flex-row sm:items-stretch gap-4 sm:gap-5">
                <div className="flex-1 flex flex-col min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#A7E8C5]">{slides[4].eyebrow}</p>
                  <h3 className="mt-3 text-3xl sm:text-4xl font-extrabold text-white leading-tight">{slides[4].title}</h3>
                  <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#D7EAE1] max-w-[280px]">{slides[4].desc}</p>
                  <div className="flex-1 flex items-center justify-center py-4 sm:hidden">
                    <SoloArt />
                  </div>
                  <div className="mt-auto pt-2 sm:pt-6">
                    <Link
                      to="/solo"
                      className="inline-flex items-center gap-2 rounded-2xl border border-[#7ED7A6]/35 bg-white/[0.06] px-5 py-3 text-sm font-bold text-white hover:bg-white/[0.1] transition"
                    >
                      <UserRound className="h-4 w-4 text-[#A7E8C5]" />
                      {slides[4].action}
                    </Link>
                  </div>
                </div>
                <div className="hidden sm:flex sm:w-[200px] lg:w-[220px] items-center justify-center py-2 shrink-0">
                  <SoloArt />
                </div>
              </div>
            </article>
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
              const label = slides.slice(i * 2, i * 2 + 2).map((s) => s.title).join(" & ");
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`${label} sayfasına git`}
                  onClick={() => scrollToPage(i)}
                  className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 transition ${i === activeSlide ? "bg-white/[0.07] text-white" : "text-[#9E98A8] hover:text-white"}`}
                >
                  <span className={`h-1.5 rounded-full transition-all ${i === activeSlide ? "w-5 bg-[#F5B027]" : "w-1.5 bg-white/20"}`} />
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
                <p className="mt-0.5 text-xs text-[#9E98A8]">Bu haftanın en iyileri - {topModeLabel} sıralaması</p>
              </div>
            </div>
            <Link to="/liderlik" className="inline-flex items-center gap-1 text-sm font-bold text-[#F5B027] hover:brightness-110 transition shrink-0">
              Tümünü gör
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-4 space-y-2">
            {topWeekly.length > 0 ? (
              topWeekly.map((row, index) => (
                <div key={row.id} className="flex items-center gap-3 rounded-xl bg-white/[0.03] border border-white/6 px-3 py-2.5">
                  <div className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-extrabold ${index === 0 ? "bg-[#F5B027]/18 text-[#F5B027]" : index === 1 ? "bg-[#A68DF0]/18 text-[#CBB7FF]" : "bg-white/8 text-[#D7D2E2]"}`}>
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
                <p className="mt-1 text-xs text-[#9E98A8]">Birkaç oyun oyna, haftalık liderlikte adın görünsün.</p>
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

function StoryArt() {
  const letters = [
    { char: "K", x: 40, y: 168, rot: -9, delay: "0s" },
    { char: "R", x: 76, y: 139, rot: 7, delay: "0.35s" },
    { char: "A", x: 108, y: 110, rot: -6, delay: "0.7s" },
    { char: "L", x: 136, y: 82, rot: 8, delay: "1.05s" },
  ];
  return (
    <div className="relative w-[190px] h-[185px] sm:w-[210px] sm:h-[205px] shrink-0">
      <div className="absolute inset-0 rounded-[28px] bg-[radial-gradient(circle_at_62%_28%,rgba(245,176,39,0.24),transparent_60%),radial-gradient(circle_at_20%_85%,rgba(166,141,240,0.16),transparent_55%)]" />
      <svg viewBox="0 0 220 220" className="relative h-full w-full drop-shadow-[0_10px_24px_rgba(0,0,0,0.35)]" aria-hidden>
        <defs>
          <linearGradient id="story-art-gold" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#A86C12" />
            <stop offset="45%" stopColor="#F5B027" />
            <stop offset="100%" stopColor="#FFE7A6" />
          </linearGradient>
          <linearGradient id="story-art-wood" x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="#E1A85D" />
            <stop offset="50%" stopColor="#A76A2C" />
            <stop offset="100%" stopColor="#6E4118" />
          </linearGradient>
          <linearGradient id="story-art-castle" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFF0B8" />
            <stop offset="45%" stopColor="#F5B027" />
            <stop offset="100%" stopColor="#9B5F10" />
          </linearGradient>
          <filter id="story-art-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Kıvrılan altın taşlı patika */}
        <path d="M 32 196 C 18 164, 96 172, 94 140 C 92 110, 168 122, 150 68" fill="none" stroke="#3A2B17" strokeWidth="20" strokeLinecap="round" />
        <path d="M 32 196 C 18 164, 96 172, 94 140 C 92 110, 168 122, 150 68" fill="none" stroke="url(#story-art-gold)" strokeWidth="13" strokeLinecap="round" filter="url(#story-art-glow)" />
        <path d="M 32 196 C 18 164, 96 172, 94 140 C 92 110, 168 122, 150 68" fill="none" stroke="#FFF0C2" strokeWidth="4" strokeLinecap="round" strokeDasharray="1.5 13" opacity="0.9" />
        {[
          [34, 192, -18],
          [47, 177, 12],
          [66, 168, -8],
          [84, 155, 20],
          [92, 135, -14],
          [110, 122, 10],
          [130, 114, -12],
          [147, 96, 16],
          [151, 74, -8],
        ].map(([cx, cy, r], i) => (
          <ellipse key={i} cx={cx} cy={cy} rx="7.5" ry="4.2" transform={`rotate(${r} ${cx} ${cy})`} fill="#FFE6A3" stroke="#B87A16" strokeWidth="1.2" opacity="0.95" />
        ))}

        {/* Tepedeki altın krallık kalesi */}
        <g>
          <ellipse cx="163" cy="82" rx="43" ry="10" fill="#F5B027" opacity="0.18" />
          <path d="M 127 78 L 199 78 L 191 86 L 135 86 Z" fill="#C9861B" stroke="#FFE29B" strokeWidth="1" />
          <rect x="134" y="48" width="58" height="30" rx="2" fill="url(#story-art-castle)" stroke="#FFE7A6" strokeWidth="1.3" />
          <path d="M 134 48 L 134 42 L 140 42 L 140 48 L 147 48 L 147 42 L 153 42 L 153 48 L 160 48 L 160 42 L 166 42 L 166 48 L 173 48 L 173 42 L 179 42 L 179 48 L 186 48 L 186 42 L 192 42 L 192 48 Z" fill="#FFE29B" stroke="#B87A16" strokeWidth="0.9" />
          <rect x="128" y="54" width="13" height="24" rx="1.5" fill="url(#story-art-castle)" stroke="#FFE7A6" strokeWidth="1.1" />
          <path d="M 126 54 L 134.5 42 L 143 54 Z" fill="#FFE7A6" stroke="#B87A16" strokeWidth="1" />
          <rect x="185" y="54" width="13" height="24" rx="1.5" fill="url(#story-art-castle)" stroke="#FFE7A6" strokeWidth="1.1" />
          <path d="M 183 54 L 191.5 42 L 200 54 Z" fill="#FFE7A6" stroke="#B87A16" strokeWidth="1" />
          <rect x="155" y="26" width="17" height="52" rx="1.5" fill="url(#story-art-castle)" stroke="#FFE7A6" strokeWidth="1.2" />
          <path d="M 152 27 L 163.5 12 L 175 27 Z" fill="#FFE7A6" stroke="#B87A16" strokeWidth="1" />
          <line x1="163.5" y1="12" x2="163.5" y2="4" stroke="#FFE7A6" strokeWidth="1.4" />
          <path d="M 163.5 4 L 173 7 L 163.5 10 Z" fill="#A68DF0" />
          <path d="M 158 78 V 66 A 5.5 5.5 0 0 1 169 66 V 78 Z" fill="#2A1F18" stroke="#FFE7A6" strokeWidth="1" />
          <rect x="139" y="57" width="5" height="8" rx="2" fill="#FFF3C4" />
          <rect x="183" y="57" width="5" height="8" rx="2" fill="#FFF3C4" />
          <rect x="161" y="36" width="5" height="8" rx="2" fill="#FFF3C4" />
        </g>

        {/* Kupa illüstrasyonu */}
        <g transform="translate(192 104)">
          <ellipse cx="0" cy="19" rx="14" ry="3.5" fill="#F5B027" opacity="0.25" />
          <path d="M -9 -10 H 9 L 7 4 A 8 8 0 0 1 -7 4 Z" fill="url(#story-art-gold)" stroke="#FFE7A6" strokeWidth="1" />
          <path d="M -9 -7 C -16 -7 -16 3 -7 3 M 9 -7 C 16 -7 16 3 7 3" fill="none" stroke="#FFE7A6" strokeWidth="1.8" />
          <rect x="-2" y="10" width="4" height="6" fill="#F5B027" />
          <path d="M -9 16 H 9 L 7 19 H -7 Z" fill="#FFE29B" stroke="#B87A16" strokeWidth="0.8" />
        </g>

        {/* Süzülen 3D ahşap/altın harf taşları */}
        {letters.map((tile) => (
          <g key={tile.char} transform={`translate(${tile.x} ${tile.y}) rotate(${tile.rot})`}>
            <g className="story-float" style={{ animationDelay: tile.delay }}>
              <rect x="-16" y="-12" width="34" height="34" rx="7" fill="#0B0810" opacity="0.45" transform="translate(3 4)" />
              <rect x="-16" y="-16" width="34" height="34" rx="7" fill="url(#story-art-wood)" stroke="#FFE29B" strokeWidth="1.8" />
              <rect x="-12.5" y="-12.5" width="27" height="27" rx="5" fill="none" stroke="rgba(255,240,190,0.55)" strokeWidth="1" />
              <text x="1" y="7" textAnchor="middle" fontFamily="Fraunces, Georgia, serif" fontSize="21" fontWeight="800" fill="#FFF6DC" stroke="#8A5318" strokeWidth="0.5">
                {tile.char}
              </text>
            </g>
          </g>
        ))}

        {/* Parıltılar */}
        {[
          [22, 96, 4],
          [60, 62, 3],
          [114, 46, 4],
          [198, 56, 3],
          [184, 148, 3],
          [78, 196, 2.5],
        ].map(([cx, cy, r], i) => (
          <path
            key={i}
            d={`M ${cx} ${cy - r * 2} Q ${cx} ${cy} ${cx + r * 2} ${cy} Q ${cx} ${cy} ${cx} ${cy + r * 2} Q ${cx} ${cy} ${cx - r * 2} ${cy} Q ${cx} ${cy} ${cx} ${cy - r * 2} Z`}
            fill="#FFE7A6"
            opacity="0.85"
            className="animate-pulse"
            style={{ animationDelay: `${i * 0.3}s` }}
          />
        ))}
      </svg>
      {/* Yolun başındaki minik Büyücü */}
      <img
        src="/avatars/buyucu.png?v=2"
        alt=""
        className="absolute bottom-[4%] left-[2%] h-9 w-9 rounded-full border-2 border-[#F5B027] object-cover shadow-[0_0_16px_rgba(245,176,39,0.55)]"
      />
    </div>
  );
}

function MarathonArt() {
  return (
    <div className="relative w-[150px] h-[150px] sm:w-[190px] sm:h-[190px] lg:w-[210px] lg:h-[210px] shrink-0">
      <div className="absolute inset-0 rounded-full bg-[#F5B027]/12 blur-2xl" />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-max rotate-[-10deg]">
        <div className="grid grid-cols-3 gap-2">
          <Tile color="#F5B027" letter="M" dark />
          <Tile color="#E8E6EE" letter="A" dark />
          <Tile color="#A68DF0" letter="R" />
          <Tile color="#7ED7A6" letter="A" dark />
          <Tile color="#F5B027" letter="T" dark />
          <Tile color="#E8E6EE" letter="N" dark />
        </div>
      </div>
      <div className="absolute -top-5 left-1 sm:-top-2 text-[#FFD38A]">
        <Flame className="h-8 w-8 sm:h-10 sm:w-10" />
      </div>
    </div>
  );
}

function DuelArt() {
  return (
    <div className="relative w-[150px] h-[150px] sm:w-[190px] sm:h-[190px] lg:w-[210px] lg:h-[210px] shrink-0">
      <div className="absolute inset-0 rounded-full bg-[#A68DF0]/10 blur-2xl" />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-[-18deg]">
        <div className="grid grid-cols-2 gap-2">
          <Tile color="#A68DF0" letter="D" />
          <Tile color="#F5B027" letter="Ü" dark />
          <Tile color="#F5B027" letter="E" dark />
          <Tile color="#E8E6EE" letter="L" dark />
        </div>
      </div>
      <div className="absolute top-2 right-2 text-[#D7D2E2]/80">
        <Swords className="h-10 w-10" />
      </div>
      <div className="absolute bottom-3 left-2 text-[#F5B027]/90">
        <Sparkles className="h-5 w-5" />
      </div>
    </div>
  );
}

function DailyArt() {
  return (
    <div className="relative w-[170px] h-[150px]">
      <div className="absolute inset-0 rounded-full bg-[#F5B027]/10 blur-2xl" />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 grid grid-cols-3 gap-2 rotate-[-6deg]">
        <Tile color="#538d4e" letter="G" />
        <Tile color="#b59f3b" letter="Ü" />
        <Tile color="#3a3a3c" letter="N" />
      </div>
      <div className="absolute -top-4 right-2 sm:-top-3 sm:right-3 rounded-2xl bg-[#F5B027] p-3 text-[#18141E] shadow-lg z-10">
        <CalendarDays className="h-6 w-6" />
      </div>
    </div>
  );
}

function SoloArt() {
  return (
    <div className="relative w-[170px] h-[150px]">
      <div className="absolute inset-0 rounded-full bg-[#7ED7A6]/10 blur-2xl" />
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 grid grid-cols-2 gap-2 rotate-[8deg]">
        <Tile color="#7ED7A6" letter="T" dark />
        <Tile color="#A68DF0" letter="E" />
        <Tile color="#F5B027" letter="K" />
        <Tile color="#E8E6EE" letter="L" dark />
      </div>
      <div className="absolute -top-1 right-4 rounded-2xl bg-[#7ED7A6] p-3 text-[#18141E] shadow-lg">
        <UserRound className="h-6 w-6" />
      </div>
    </div>
  );
}

function Tile({ color, letter, dark }: { color: string; letter: string; dark?: boolean }) {
  return (
    <div
      className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-xl text-xl sm:text-2xl font-extrabold shadow-[0_8px_18px_rgba(0,0,0,0.25)]"
      style={{ backgroundColor: color, color: dark ? "#18141E" : "#FFFFFF" }}
    >
      {letter}
    </div>
  );
}
