import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Crown, Coins, Shield, Sparkles, Star, Timer } from "lucide-react";
import {
  getDailyWheelState,
  spinDailyWheel,
  WHEEL_REWARDS,
  type WheelRewardKey,
  type DailyWheelState,
} from "@/lib/wheel.functions";
import { announceGold } from "@/lib/gold-flight";
import { playWheelTick, primeSound } from "@/lib/ui-sound";

const SLICE_ANGLE = 360 / WHEEL_REWARDS.length; // 45

const SPIN_MS = 4100;
const SPIN_EASING = [0.12, 0.8, 0.08, 1] as const;
/** Çarkın başındaki çok hızlı dönüşte tıklar birbirine yapışmasın. */
const MIN_TICK_GAP_MS = 38;

/** CSS cubic-bezier() ile aynı eğri: geçen süre oranı -> dönüş oranı. */
function spinProgress(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const [x1, y1, x2, y2] = SPIN_EASING;
  const curve = (t: number, a: number, b: number) =>
    3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (curve(mid, x1, x2) < x) lo = mid;
    else hi = mid;
  }
  return curve((lo + hi) / 2, y1, y2);
}

const SLICE_COLORS: Record<string, [string, string]> = {
  purple: ["#2F263A", "#25202E"],
  purple2: ["#3A2F4A", "#2A2236"],
  gold: ["#F5B027", "#8A5A10"],
  lilac: ["#A68DF0", "#5B3FA8"],
  lilacDark: ["#6D57A6", "#3E2E66"],
  teal: ["#2DD4BF", "#133C42"],
};

function polar(cx: number, cy: number, r: number, deg: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}
function arcPath(cx: number, cy: number, r: number, start: number, end: number) {
  const s = polar(cx, cy, r, start);
  const e = polar(cx, cy, r, end);
  const large = end - start > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y} Z`;
}

function nextIstanbulMidnightMs(): number {
  // Compute next 00:00:00 in Europe/Istanbul.
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const y = Number(get("year"));
  const m = Number(get("month"));
  const d = Number(get("day"));
  // Find the UTC instant that corresponds to next-day 00:00 in Istanbul by probing.
  // Istanbul is UTC+3 year-round (since 2016).
  const targetUtcGuess = Date.UTC(y, m - 1, d + 1, -3, 0, 0, 0);
  return targetUtcGuess;
}

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const min = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function rewardIcon(key: WheelRewardKey) {
  if (key === "shield_1") return <Shield className="h-4 w-4 text-[#2DD4BF]" />;
  if (key.startsWith("xp_")) return <Star className="h-4 w-4 text-[#CBB7FF]" />;
  return <Coins className="h-4 w-4 text-[#F5B027]" />;
}

export function DailySpinWheel({ isSignedIn }: { isSignedIn: boolean }) {
  const fetchState = useServerFn(getDailyWheelState);
  const doSpin = useServerFn(spinDailyWheel);

  const [state, setState] = useState<DailyWheelState | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [message, setMessage] = useState<{ type: "win" | "info" | "error"; text: string } | null>(null);
  const [countdown, setCountdown] = useState("");
  const rotRef = useRef(0);
  const wheelRef = useRef<SVGGElement | null>(null);
  const tickFrameRef = useRef(0);

  /** Ekrandaki dönüşün saatini izler; her dilim çizgisi ibreden geçerken tık çalar. */
  const followSpin = useCallback((from: number, to: number) => {
    cancelAnimationFrame(tickFrameRef.current);
    let passed = Math.floor(from / SLICE_ANGLE);
    let lastTick = 0;
    let started = false;
    const deadline = performance.now() + SPIN_MS + 1500;

    const step = () => {
      const now = performance.now();
      const animation = wheelRef.current?.getAnimations?.()[0];
      if (animation) {
        started = true;
        const time = Number(animation.currentTime ?? 0);
        const angle = from + (to - from) * spinProgress(time / SPIN_MS);
        const index = Math.floor(angle / SLICE_ANGLE);
        if (index > passed) {
          const slicesPerFrame = index - passed;
          passed = index;
          if (now - lastTick >= MIN_TICK_GAP_MS) {
            const gap = lastTick ? now - lastTick : MIN_TICK_GAP_MS;
            lastTick = now;
            playWheelTick(slicesPerFrame > 1 ? 1 : MIN_TICK_GAP_MS / gap);
          }
        }
      } else if (started) {
        return;
      }
      if (now < deadline) tickFrameRef.current = requestAnimationFrame(step);
    };
    tickFrameRef.current = requestAnimationFrame(step);
  }, []);

  useEffect(() => () => cancelAnimationFrame(tickFrameRef.current), []);

  useEffect(() => {
    let mounted = true;
    void fetchState()
      .then((s) => {
        if (!mounted) return;
        setState(s);
        if (!s.canSpin && s.reward) {
          setMessage({ type: "info", text: `Bugünkü ödülün: ${s.reward.label}. Yarın tekrar dene!` });
        }
      })
      .catch(() => {
        if (!mounted) return;
        // Keep wheel visible; show a soft info message but still allow signed-in users to try.
        setState({ signedIn: isSignedIn, canSpin: isSignedIn, day: "", reward: null });
        setMessage({ type: "info", text: "Çark durumu yüklenemedi. Yine de çevirmeyi deneyebilirsin." });
      });
    return () => {
      mounted = false;
    };
  }, [fetchState, isSignedIn]);

  useEffect(() => {
    function tick() {
      setCountdown(formatCountdown(nextIstanbulMidnightMs() - Date.now()));
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const canSpin = isSignedIn && (state?.canSpin ?? false) && !spinning;

  async function handleSpin() {
    if (!isSignedIn) return;
    if (spinning) return;
    primeSound();
    setMessage(null);
    setSpinning(true);
    try {
      const res = await doSpin();
      const idx = Math.max(0, WHEEL_REWARDS.findIndex((r) => r.key === res.reward.key));
      // Pointer is at top (0deg). We want slice center to land at top.
      const centerAngle = idx * SLICE_ANGLE + SLICE_ANGLE / 2;
      const current = rotRef.current;
      const base = current - (current % 360);
      const target = base + 360 * 5 + (360 - centerAngle);
      rotRef.current = target;
      setRotation(target);
      followSpin(current, target);

      window.setTimeout(() => {
        setSpinning(false);
        setState((prev) => ({
          signedIn: true,
          canSpin: false,
          day: res.day,
          reward: res.reward,
        }));
        if (!res.alreadySpun && res.reward.gold > 0) announceGold(res.balances.gold);
        setMessage({
          type: res.alreadySpun ? "info" : "win",
          text: res.alreadySpun
            ? `Bugün zaten çevirdin. Ödülün: ${res.reward.label}.`
            : `Tebrikler! Kazandın: ${res.reward.label}`,
        });
      }, 4200);
    } catch (e) {
      setSpinning(false);
      const msg = e instanceof Error ? e.message : "";
      if (msg === "AUTH_REQUIRED") {
        setMessage({ type: "error", text: "Çevirmek için giriş yapmalısın." });
      } else {
        setMessage({ type: "error", text: "Çark şu an kullanılamıyor. Lütfen biraz sonra tekrar dene." });
      }
    }
  }

  const rewardSummary = useMemo(
    () => [
      { icon: <Coins className="h-3.5 w-3.5 text-[#F5B027]" />, text: "10-100 Altın" },
      { icon: <Shield className="h-3.5 w-3.5 text-[#2DD4BF]" />, text: "1 Kalkan" },
      { icon: <Star className="h-3.5 w-3.5 text-[#CBB7FF]" />, text: "100-500 XP" },
    ],
    [],
  );

  const size = 320;
  const cx = size / 2;
  const cy = size / 2;
  const r = 148;

  return (
    <section className="rounded-[24px] border border-[#F5B027]/25 bg-[linear-gradient(160deg,#25202E_0%,#1A1722_55%,#18141E_100%)] p-5 sm:p-6 shadow-[0_18px_50px_rgba(0,0,0,0.28)] relative overflow-hidden">
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#F5B027]/10 blur-3xl" />
      <div className="pointer-events-none absolute -left-10 bottom-0 h-36 w-36 rounded-full bg-[#A68DF0]/10 blur-3xl" />

      <div className="relative flex flex-col lg:flex-row items-center gap-6 lg:gap-8">
        {/* Wheel */}
        <div className="relative shrink-0">
          <div className="relative h-[280px] w-[280px] sm:h-[320px] sm:w-[320px]">
            {/* pointer */}
            <div className="absolute left-1/2 top-0 z-20 -translate-x-1/2 -translate-y-1">
              <svg width="34" height="40" viewBox="0 0 34 40" aria-hidden>
                <defs>
                  <linearGradient id="ptr-g" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FFE7A6" />
                    <stop offset="100%" stopColor="#D08A12" />
                  </linearGradient>
                </defs>
                <path d="M17 40 L3 6 Q17 -2 31 6 Z" fill="url(#ptr-g)" stroke="#FFF0C2" strokeWidth="1.5" />
                <circle cx="17" cy="10" r="4" fill="#7A4A0A" />
              </svg>
            </div>

            <svg
              viewBox={`0 0 ${size} ${size}`}
              className="h-full w-full drop-shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
              aria-label="Günlük şans çarkı"
              role="img"
            >
              <defs>
                {WHEEL_REWARDS.map((rw) => {
                  const [a, b] = SLICE_COLORS[rw.tone];
                  return (
                    <linearGradient key={rw.key} id={`sl-${rw.key}`} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor={a} />
                      <stop offset="100%" stopColor={b} />
                    </linearGradient>
                  );
                })}
                <radialGradient id="hub-g" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#FFF0BE" />
                  <stop offset="45%" stopColor="#F5B027" />
                  <stop offset="100%" stopColor="#8A5310" />
                </radialGradient>
                <filter id="gold-glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="2.5" result="b" />
                  <feMerge>
                    <feMergeNode in="b" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <g
                ref={wheelRef}
                style={{
                  transformOrigin: `${cx}px ${cy}px`,
                  transform: `rotate(${rotation}deg)`,
                  transition: spinning
                    ? `transform ${SPIN_MS}ms cubic-bezier(${SPIN_EASING.join(", ")})`
                    : "none",
                }}
              >
                {/* outer gold ring */}
                <circle cx={cx} cy={cy} r={r + 8} fill="#3A2A12" stroke="#F5B027" strokeWidth="5" />
                <circle cx={cx} cy={cy} r={r + 2} fill="none" stroke="#FFE29B" strokeWidth="1.5" opacity="0.8" />

                {WHEEL_REWARDS.map((rw, i) => {
                  const start = i * SLICE_ANGLE;
                  const end = start + SLICE_ANGLE;
                  const mid = start + SLICE_ANGLE / 2;
                  const textPos = polar(cx, cy, r * 0.64, mid);
                  const iconPos = polar(cx, cy, r * 0.42, mid);
                  const label = rw.label.replace(" Seri Kalkanı", " Kalkan").replace(" Altın", "");
                  const suffix = rw.key.startsWith("gold_") ? "Altın" : rw.key === "shield_1" ? "Kalkan" : "XP";
                  const big = rw.label.replace(" Seri Kalkanı", " Kalkan");
                  const SliceIcon = rw.key === "shield_1" ? Shield : rw.key.startsWith("xp_") ? Star : Coins;
                  return (
                    <g key={rw.key}>
                      <path d={arcPath(cx, cy, r, start, end)} fill={`url(#sl-${rw.key})`} stroke="#F5B027" strokeWidth="1" strokeOpacity="0.35" />
                      <g transform={`translate(${textPos.x} ${textPos.y}) rotate(${mid})`}>
                        <text
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill={rw.tone === "gold" ? "#2B1A08" : "#FFF6DC"}
                          fontSize={rw.key === "gold_100" ? "13" : "12"}
                          fontWeight="800"
                          fontFamily="inherit"
                        >
                          {big}
                        </text>
                      </g>
                      <g transform={`translate(${iconPos.x} ${iconPos.y})`}>
                        <circle cx="0" cy="0" r="10" fill="rgba(0,0,0,0.18)" />
                        <SliceIcon x={-6.5} y={-6.5} size={13} color={rw.tone === "gold" ? "#2B1A08" : "#FFE29B"} />
                      </g>
                    </g>
                  );
                })}

                {/* slice divider dots */}
                {WHEEL_REWARDS.map((_, i) => {
                  const p = polar(cx, cy, r + 2, i * SLICE_ANGLE);
                  return <circle key={i} cx={p.x} cy={p.y} r="3.2" fill="#FFE7A6" filter="url(#gold-glow)" />;
                })}
              </g>

              {/* Orta göbek: çarkla birlikte dönmez */}
              <circle cx={cx} cy={cy} r="34" fill="url(#hub-g)" stroke="#FFE7A6" strokeWidth="3" />
              <circle cx={cx} cy={cy} r="27" fill="none" stroke="#7A4A0A" strokeWidth="1" strokeOpacity="0.45" />
              <text x={cx} y={cy - 2} textAnchor="middle" dominantBaseline="middle" fontSize="13" fontWeight="900" fill="#2B1A08" fontFamily="inherit">
                ÇEVİR
              </text>
              <Crown x={cx - 8} y={cy + 5} size={16} color="#2B1A08" />
            </svg>
            <button
              type="button"
              onClick={() => void handleSpin()}
              disabled={!canSpin}
              aria-label="Çarkı çevir"
              className="absolute left-1/2 top-1/2 z-10 h-[23%] w-[23%] -translate-x-1/2 -translate-y-1/2 rounded-full cursor-pointer transition hover:bg-white/15 active:bg-black/10 focus-visible:outline-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:hover:bg-transparent"
            />
          </div>
        </div>

        {/* Right panel */}
        <div className="flex-1 min-w-0 text-center lg:text-left">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#F5B027]/35 bg-[#F5B027]/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#F7CC72]">
            <Crown className="h-3.5 w-3.5" />
            Günlük ödül
          </p>
          <h2 className="mt-3 text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            GÜNLÜK ŞANS ÇARKI
          </h2>
          <p className="mt-2 text-sm sm:text-[15px] text-[#D7D2E2] max-w-md mx-auto lg:mx-0">
            Her gün 1 ücretsiz çevirme hakkı! Altın, kalkan ve XP kazan.
          </p>

          <div className="mt-4 flex flex-wrap justify-center lg:justify-start gap-2">
            {rewardSummary.map((b) => (
              <span
                key={b.text}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[11px] font-bold text-[#F3EEDF]"
              >
                {b.icon}
                {b.text}
              </span>
            ))}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5B027]/30 bg-[#F5B027]/10 px-3 py-1.5 text-[11px] font-bold text-[#F7CC72]">
              <Sparkles className="h-3.5 w-3.5" />
              100 Altın çok nadir!
            </span>
          </div>

          <div className="mt-5">
            {!isSignedIn ? (
              <Link
                to="/profile"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-[#F5B027] px-7 py-3.5 text-sm font-extrabold text-[#18141E] hover:brightness-105 transition shadow-[0_10px_28px_rgba(245,176,39,0.28)]"
              >
                Giriş yap ve çevir
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => void handleSpin()}
                disabled={!canSpin}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-[#F5B027] px-7 py-3.5 text-sm font-extrabold text-[#18141E] hover:brightness-105 transition shadow-[0_10px_28px_rgba(245,176,39,0.28)] disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:brightness-100"
              >
                <Sparkles className="h-4 w-4" />
                {spinning ? "Çark dönüyor..." : state?.canSpin === false ? "Bugünlük hak kullanıldı" : "Çarkı Çevir"}
              </button>
            )}
          </div>

          <div className="mt-4 flex flex-col sm:flex-row items-center lg:items-start justify-center lg:justify-start gap-2 text-xs text-[#B8B1C6]">
            <span className="inline-flex items-center gap-1.5">
              <Timer className="h-3.5 w-3.5 text-[#F5B027]" />
              Sonraki ücretsiz çevirme: Gece 00:00'da (TSİ)
            </span>
            {countdown && <span className="font-semibold text-[#F7CC72] tabular-nums">{countdown}</span>}
          </div>

          {message && (
            <div
              className={`mt-4 rounded-xl border px-4 py-3 text-sm font-semibold ${
                message.type === "win"
                  ? "border-[#F5B027]/40 bg-[#F5B027]/10 text-[#FFE29B]"
                  : message.type === "error"
                    ? "border-[#ff9b9b]/40 bg-[#3a1f28] text-[#ffb3b3]"
                    : "border-white/10 bg-white/[0.05] text-[#E8E2F2]"
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {message.type === "win" ? rewardIcon(state?.reward?.key ?? "gold_10") : null}
                {message.text}
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
