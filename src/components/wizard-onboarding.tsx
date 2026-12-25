import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";

type Step = {
  target: string | null;
  message: string;
  kind: "next" | "final";
};

const STORAGE_KEY = "wizard_onboarding_done";

const STEPS: Step[] = [
  {
    target: '[data-tour="daily"]',
    message: "Günün kelimesini tahmin edebilir misin?",
    kind: "next",
  },
  {
    target: '[data-tour="marathon"]',
    message: "Maratonda en çok kaç kelimeyi tahmin edebilirsin?",
    kind: "next",
  },
  {
    target: '[data-tour="duel"]',
    message: "Arkadaşlarınla oynamaya hazır mısın?",
    kind: "next",
  },
  {
    target: '[data-tour="nav-profile"]',
    message: "İlerlemeni, kupalarını ve altınlarını kaydetmek için hadi sen de aramıza katıl!",
    kind: "final",
  },
];

type Rect = { top: number; left: number; width: number; height: number };

function getRect(selector: string | null): Rect | null {
  if (!selector || typeof document === "undefined") return null;
  const el = document.querySelector(selector) as HTMLElement | null;
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return null;
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

export function WizardOnboarding() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [frameVisible, setFrameVisible] = useState(false);

  const step = STEPS[stepIndex];
  const isFinal = step.kind === "final";

  const finish = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, "true");
    } catch {
      // ignore storage errors
    }
    setOpen(false);
  }, []);

  useEffect(() => {
    try {
      const done = localStorage.getItem(STORAGE_KEY);
      if (done !== "true") {
        setOpen(true);
        setStepIndex(0);
      }
    } catch {
      // If storage is unavailable, don't block the page; skip showing.
    }
  }, []);

  // 1) Lock page scrolling + disable manual carousel panning while the tour is
  //    active. Programmatic scrollIntoView still works on an overflow-hidden
  //    carousel (CSS overflow:hidden remains programmatically scrollable).
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";

    const carousel = document.querySelector("[data-tour-carousel]") as HTMLElement | null;
    const prevCarousel = carousel
      ? {
          overflowX: carousel.style.overflowX,
          pointerEvents: carousel.style.pointerEvents,
          touchAction: carousel.style.touchAction,
        }
      : null;
    if (carousel) {
      carousel.style.overflowX = "hidden";
      carousel.style.pointerEvents = "none";
      carousel.style.touchAction = "none";
    }

    const blockGesture = (e: Event) => e.preventDefault();
    document.addEventListener("wheel", blockGesture, { passive: false, capture: true });
    document.addEventListener("touchmove", blockGesture, { passive: false, capture: true });

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.touchAction = prevTouchAction;
      if (carousel && prevCarousel) {
        carousel.style.overflowX = prevCarousel.overflowX;
        carousel.style.pointerEvents = prevCarousel.pointerEvents;
        carousel.style.touchAction = prevCarousel.touchAction;
      }
      document.removeEventListener("wheel", blockGesture, true);
      document.removeEventListener("touchmove", blockGesture, true);
    };
  }, [open]);

  // 5) If the user reaches /profile by any means (e.g. tapping the highlighted
  //    Profil tab), complete the onboarding so it never restarts on return.
  useEffect(() => {
    if (open && pathname === "/profile") finish();
  }, [open, pathname, finish]);

  // Block background interactions during the tour, except the wizard UI itself
  // and (on the final step) the highlighted Profil tab which should navigate.
  useEffect(() => {
    if (!open) return;

    const onDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-wizard-onboarding]")) return;
      if (isFinal && target?.closest('[data-tour="nav-profile"]')) {
        finish();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
    };

    document.addEventListener("click", onDocumentClick, true);
    return () => document.removeEventListener("click", onDocumentClick, true);
  }, [open, isFinal, finish]);

  const updateRect = useCallback(() => {
    setRect(getRect(step?.target ?? null));
  }, [step]);

  // 2) Hide the spotlight frame while scrollIntoView animates, then fade it in
  //    once the target position has been re-measured (~300ms).
  useEffect(() => {
    if (!open || !step) return;

    setFrameVisible(false);

    const el = step.target ? (document.querySelector(step.target) as HTMLElement | null) : null;
    if (el) {
      try {
        el.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      } catch {
        // ignore
      }
    }

    updateRect();
    const t1 = window.setTimeout(updateRect, 120);
    const t2 = window.setTimeout(updateRect, 300);
    const t3 = window.setTimeout(() => {
      updateRect();
      setFrameVisible(true);
    }, 320);

    const onReflow = () => updateRect();
    window.addEventListener("resize", onReflow);
    window.addEventListener("scroll", onReflow, true);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.removeEventListener("resize", onReflow);
      window.removeEventListener("scroll", onReflow, true);
    };
  }, [open, stepIndex, step, updateRect]);

  const spotlightStyle = useMemo(() => {
    if (!rect) return null;
    const pad = isFinal ? 4 : 6;
    return {
      top: Math.max(4, rect.top - pad),
      left: Math.max(4, rect.left - pad),
      width: rect.width + pad * 2,
      height: rect.height + pad * 2,
    };
  }, [rect, isFinal]);

  if (!open || !step) return null;

  const handleNext = () => {
    setStepIndex((i) => Math.min(i + 1, STEPS.length - 1));
  };

  const handleJoin = () => {
    finish();
    void navigate({ to: "/profile" });
  };

  const cornerRadius = isFinal ? "rounded-[22px]" : "rounded-[24px]";

  return (
    <>
      {/* Spotlight overlay (darkens background, highlights target) */}
      <div className="fixed inset-0 z-[60] pointer-events-none" aria-hidden="true">
        {spotlightStyle ? (
          <div
            className={`fixed ${cornerRadius} transition-all duration-300 ease-out pointer-events-none`}
            style={spotlightStyle}
          >
            {/* Dimmed surroundings with a bright cut-out over the target */}
            <div
              className={`absolute inset-0 ${cornerRadius} shadow-[0_0_0_9999px_rgba(0,0,0,0.58)]`}
            />
            {/* Gold frame + glow fades in after the carousel settles */}
            <div
              className={`absolute inset-0 ${cornerRadius} ring-2 ring-[#F5B027] shadow-[0_0_25px_rgba(245,176,39,0.45)] transition-opacity duration-200 ${
                frameVisible ? "opacity-100" : "opacity-0"
              }`}
            />
          </div>
        ) : (
          <div className="fixed inset-0 bg-black/58" />
        )}
      </div>

      {/* Wizard + speech bubble */}
      <div data-wizard-onboarding className="fixed bottom-24 right-2 z-[70] pointer-events-none">
        <div className="relative flex items-end justify-end">
          {/* Speech bubble (compact, left-upper of the character) */}
          <div className="pointer-events-auto absolute bottom-[104px] right-[80px] sm:bottom-[112px] sm:right-[88px] w-[290px] sm:w-[320px] max-w-[calc(100vw-100px)]">
            <div className="relative rounded-2xl border border-[#F5B027] bg-[#25202E] text-white shadow-[0_14px_40px_rgba(0,0,0,0.45)] px-3.5 py-2.5">
              <div className="flex items-start justify-between gap-2">
                <p className="whitespace-nowrap text-[11px] font-bold uppercase tracking-[0.14em] text-[#F7CC72]">
                  Büyücü{" "}
                  <span className="ml-1 font-semibold tracking-normal text-[#9E98A8]">
                    {stepIndex + 1}/{STEPS.length}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={finish}
                  className="shrink-0 whitespace-nowrap text-[11px] font-semibold text-[#B8B2C6] hover:text-white transition underline underline-offset-2"
                >
                  Atla
                </button>
              </div>

              <p className="mt-1.5 text-[13px] leading-snug text-[#F3EFF8]">{step.message}</p>

              <div className="mt-2 flex items-center justify-end gap-2">
                {isFinal ? (
                  <>
                    <button
                      type="button"
                      onClick={finish}
                      className="shrink-0 whitespace-nowrap rounded-xl px-2.5 py-2 text-[11px] font-semibold text-[#D7D2E2] hover:bg-white/8 hover:text-white transition sm:text-[12px]"
                    >
                      Şimdilik Atla
                    </button>
                    <button
                      type="button"
                      onClick={handleJoin}
                      className="shrink-0 whitespace-nowrap inline-flex items-center justify-center rounded-xl bg-[#F5B027] px-3 py-2 text-[11px] font-extrabold text-[#18141E] hover:brightness-105 transition shadow-[0_8px_18px_rgba(245,176,39,0.25)] sm:px-3.5 sm:text-[12px]"
                    >
                      Aramıza Katıl
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="shrink-0 whitespace-nowrap inline-flex items-center justify-center rounded-xl bg-[#F5B027] px-4 py-2 text-[12px] font-extrabold text-[#18141E] hover:brightness-105 transition shadow-[0_8px_18px_rgba(245,176,39,0.25)]"
                  >
                    İleri
                  </button>
                )}
              </div>

              {/* Bubble tail pointing to the wizard (bottom-right) */}
              <span
                aria-hidden="true"
                className="absolute -bottom-2 right-6 h-4 w-4 rotate-45 border-b border-r border-[#F5B027] bg-[#25202E]"
              />
            </div>
          </div>

          {/* Wizard character */}
          <div className="pointer-events-auto relative">
            <div
              className="absolute -inset-2 rounded-full bg-[#F5B027]/10 blur-xl"
              aria-hidden="true"
            />
            <img
              src="/avatars/buyucu.png"
              alt="Büyücü rehber"
              className="relative h-[112px] w-[112px] sm:h-[128px] sm:w-[128px] object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.55)] select-none"
              draggable={false}
            />
          </div>
        </div>
      </div>
    </>
  );
}
