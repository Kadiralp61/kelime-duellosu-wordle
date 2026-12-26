import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { Crown, Lock, Sparkles, Star, Trophy } from "lucide-react";
import { AvatarFrame } from "@/components/avatar-frame";
import {
  canPlayStage,
  countRealmStars,
  getStageConfig,
  isGateAfterStage,
  isRealmGateOpen,
  REALMS,
  REALM_GATE_STARS,
  type StoryStageProgress,
} from "@/lib/story";

type Stars = Record<string, StoryStageProgress>;
type Point = { x: number; y: number };
type PathPoint = Point & { stage: number };
type MapPlayer = { name: string; avatarUrl: string | null; level: number };

/** Noktalardan geçen yumuşak (Catmull-Rom) eğri. */
function buildSmoothPath(points: Point[]): string {
  if (points.length === 0) return "";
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

/** Yolun bir sağından bir solundan dolanan ışık izi. */
function buildLightTrail(points: PathPoint[], start: Point[], reach: number): string {
  const trail: Point[] = [...start];
  points.forEach((p, i) => {
    trail.push({ x: p.x + (i % 2 ? reach : -reach), y: p.y });
  });
  return buildSmoothPath(trail);
}

export function StoryMap({
  storyStage,
  storyStars,
  activeNodeRef,
  player,
  onSelect,
}: {
  storyStage: number;
  storyStars: Stars;
  activeNodeRef: RefObject<HTMLDivElement | null>;
  player: MapPlayer | null;
  onSelect: (stage: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const [points, setPoints] = useState<PathPoint[]>([]);
  const [size, setSize] = useState({ width: 400, height: 5200 });
  const [amplitude, setAmplitude] = useState(92);

  // 1. bölüm altta: aşağıdan yukarı S-eğrisi; salınım ekran genişliğine göre
  const positions = useMemo(() => {
    const arr: Array<{ stage: number; offset: number }> = [];
    for (let s = 50; s >= 1; s--) {
      arr.push({ stage: s, offset: Math.round(Math.sin((s - 1) / 1.7) * amplitude) });
    }
    return arr;
  }, [amplitude]);

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const box = container.getBoundingClientRect();
    setAmplitude(box.width < 420 ? 58 : 92);
    const next: PathPoint[] = [];
    for (let s = 1; s <= 50; s++) {
      const node = nodeRefs.current[s];
      if (!node) continue;
      const r = node.getBoundingClientRect();
      next.push({
        stage: s,
        x: r.left - box.left + r.width / 2,
        y: r.top - box.top + r.height / 2,
      });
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

  const road = size.width < 420 ? 84 : 104;

  return (
    <div ref={containerRef} className="relative bg-transparent py-6">
      <StoneRoad points={points} size={size} road={road} storyStage={storyStage} />

      <div className="relative z-10 space-y-5">
        {positions.map(({ stage, offset }) => {
          const cfg = getStageConfig(stage);
          const isFirstOfRealm = (stage - 1) % 10 === 0;
          return (
            <div key={stage}>
              {isGateAfterStage(stage) && (
                <GateBand realmIndex={cfg.realmIndex} storyStars={storyStars} />
              )}
              <div
                ref={stage === storyStage ? activeNodeRef : undefined}
                className="flex justify-center"
                style={{ transform: `translateX(${offset}px)` }}
              >
                <StageNode
                  stage={stage}
                  storyStage={storyStage}
                  storyStars={storyStars}
                  player={player}
                  cardSide={offset >= 0 ? "left" : "right"}
                  medalRef={(el) => {
                    nodeRefs.current[stage] = el;
                  }}
                  onSelect={onSelect}
                />
              </div>
              {isFirstOfRealm && (
                <RealmSignpost realmIndex={cfg.realmIndex} storyStars={storyStars} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Korkuluklu taş yol, sokak fenerleri ve çevresinde süzülen altın ışıklar. */
function StoneRoad({
  points,
  size,
  road,
  storyStage,
}: {
  points: PathPoint[];
  size: { width: number; height: number };
  road: number;
  storyStage: number;
}) {
  const reached = Math.min(storyStage, 50);
  const { full, lit, trail } = useMemo(() => {
    const first = points[0];
    // Yol, 1. bölümün altından sayfanın dibindeki alt bilginin arkasına kadar uzar.
    const pagePadding = size.width < 420 ? 232 : 136;
    const start = first ? [{ ...first, y: size.height + pagePadding + road / 2 }] : [];
    const open = points.filter((p) => p.stage <= reached);
    return {
      full: buildSmoothPath([...start, ...points]),
      lit: buildSmoothPath([...start, ...open]),
      trail: buildLightTrail(
        points.filter((p) => p.stage <= reached + 2),
        start,
        road * 0.78,
      ),
    };
  }, [points, reached, road, size.height, size.width]);

  const lamps = points.filter((p) => p.stage !== storyStage && p.stage % 5 !== 0);
  const motes = points.filter((p) => p.stage <= reached + 6);
  const stroke = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

  return (
    <>
      <svg
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[1] h-full w-full overflow-visible"
        viewBox={`0 0 ${size.width} ${size.height}`}
        preserveAspectRatio="none"
      >
        <defs>
          <pattern id="road-lit" width="48" height="36" patternUnits="userSpaceOnUse">
            <rect width="48" height="36" fill="#4A3420" />
            <rect x="1.5" y="1.5" width="21" height="15" rx="3.5" fill="#B08A52" />
            <rect x="25.5" y="1.5" width="21" height="15" rx="3.5" fill="#9A7443" />
            <rect x="-10.5" y="19.5" width="21" height="15" rx="3.5" fill="#A57E49" />
            <rect x="13.5" y="19.5" width="21" height="15" rx="3.5" fill="#BD975C" />
            <rect x="37.5" y="19.5" width="21" height="15" rx="3.5" fill="#A57E49" />
          </pattern>
          <pattern id="road-dim" width="48" height="36" patternUnits="userSpaceOnUse">
            <rect width="48" height="36" fill="#211A30" />
            <rect x="1.5" y="1.5" width="21" height="15" rx="3.5" fill="#4C4064" />
            <rect x="25.5" y="1.5" width="21" height="15" rx="3.5" fill="#41365A" />
            <rect x="-10.5" y="19.5" width="21" height="15" rx="3.5" fill="#463A5E" />
            <rect x="13.5" y="19.5" width="21" height="15" rx="3.5" fill="#52456B" />
            <rect x="37.5" y="19.5" width="21" height="15" rx="3.5" fill="#463A5E" />
          </pattern>
          <radialGradient id="lamp-glow">
            <stop offset="0%" stopColor="#FFE7A6" stopOpacity="0.85" />
            <stop offset="30%" stopColor="#F5B027" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#F5B027" stopOpacity="0" />
          </radialGradient>
          <symbol id="street-lamp" viewBox="-40 -76 80 90" overflow="visible">
            <circle cy="-46" r="38" fill="url(#lamp-glow)" />
            <path d="M-7 12H7L4 4H-4Z" fill="#1A1424" stroke="#8A6A3A" strokeWidth="0.8" />
            <rect
              x="-1.8"
              y="-34"
              width="3.6"
              height="40"
              fill="#1A1424"
              stroke="#8A6A3A"
              strokeWidth="0.7"
            />
            <path d="M-6 -35H6L8 -53H-8Z" fill="#FFD67A" stroke="#1A1424" strokeWidth="1.8" />
            <path d="M-3 -38H3L4 -50H-4Z" fill="#FFF8E0" />
            <path d="M-10 -53L0 -63L10 -53Z" fill="#1A1424" stroke="#8A6A3A" strokeWidth="0.8" />
            <circle cy="-65" r="2" fill="#F5B027" />
          </symbol>
        </defs>

        {full && (
          <>
            <path
              d={full}
              {...stroke}
              stroke="#0C0914"
              strokeOpacity="0.55"
              strokeWidth={road + 34}
            />
            <path d={full} {...stroke} stroke="#2A2140" strokeWidth={road + 18} />
            <path
              d={full}
              {...stroke}
              strokeLinecap="butt"
              stroke="#5E5180"
              strokeWidth={road + 14}
              strokeDasharray="15 3"
            />
            <path d={full} {...stroke} stroke="#181226" strokeWidth={road + 3} />
            <path d={full} {...stroke} stroke="url(#road-dim)" strokeWidth={road} />
          </>
        )}
        {lit && (
          <>
            <path
              d={lit}
              {...stroke}
              stroke="#F5B027"
              strokeOpacity="0.08"
              strokeWidth={road + 70}
            />
            <path
              d={lit}
              {...stroke}
              stroke="#F5B027"
              strokeOpacity="0.12"
              strokeWidth={road + 42}
            />
            <path d={lit} {...stroke} stroke="#4A3320" strokeWidth={road + 18} />
            <path
              d={lit}
              {...stroke}
              strokeLinecap="butt"
              stroke="#B58C55"
              strokeWidth={road + 14}
              strokeDasharray="15 3"
            />
            <path d={lit} {...stroke} stroke="#2B1D14" strokeWidth={road + 3} />
            <path d={lit} {...stroke} stroke="url(#road-lit)" strokeWidth={road} />
            <path
              d={lit}
              {...stroke}
              stroke="#FFD98A"
              strokeOpacity="0.16"
              strokeWidth={road * 0.5}
            />
          </>
        )}

        {lamps.map((p) => {
          const side = p.stage % 2 ? 1 : -1;
          return (
            <use
              key={p.stage}
              href="#street-lamp"
              x={p.x + side * (road / 2 + 6) - 40}
              y={p.y - 40}
              width="80"
              height="90"
              opacity={p.stage <= reached ? 1 : 0.72}
            />
          );
        })}

        {trail && (
          <>
            <path d={trail} {...stroke} stroke="#F5B027" strokeOpacity="0.16" strokeWidth="11" />
            <path d={trail} {...stroke} stroke="#FFD36A" strokeOpacity="0.5" strokeWidth="2.6" />
            <path
              d={trail}
              {...stroke}
              stroke="#FFF6D8"
              strokeWidth="2"
              strokeDasharray="60 260"
              className="light-trail"
            />
          </>
        )}
      </svg>

      <div aria-hidden className="pointer-events-none absolute inset-0 z-[2] overflow-hidden">
        {motes.map((p) => (
          <span
            key={p.stage}
            className="path-mote"
            style={
              {
                left: p.x + (p.stage % 2 ? -1 : 1) * (road * 0.55 + (p.stage % 3) * 9),
                top: p.y + (p.stage % 4) * 14,
                width: 6 + (p.stage % 3) * 2,
                height: 6 + (p.stage % 3) * 2,
                animationDelay: `${(p.stage % 7) * 0.7}s`,
                "--mx": `${((p.stage % 5) - 2) * 9}px`,
              } as CSSProperties
            }
          />
        ))}
      </div>
    </>
  );
}

const MEDAL_GOLD =
  "border-[4px] border-[#F5B027] bg-[radial-gradient(circle_at_34%_26%,#5B4480_0%,#2F2444_50%,#18141E_100%)] text-[#FFE7A6] shadow-[inset_0_3px_6px_rgba(255,231,166,0.45),inset_0_-5px_9px_rgba(8,5,14,0.8),0_0_0_2px_#6E4710,0_5px_0_#6E4710,0_10px_20px_rgba(0,0,0,0.5),0_0_22px_rgba(245,176,39,0.5)]";
const MEDAL_LOCKED =
  "border-[4px] border-[#5B5074] bg-[radial-gradient(circle_at_34%_26%,#3B344A_0%,#282234_70%,#1C1726_100%)] text-[#B3AAC8] shadow-[inset_0_2px_4px_rgba(255,255,255,0.08),0_0_0_2px_#241D33,0_5px_0_#241D33,0_8px_16px_rgba(0,0,0,0.45)]";

function StageNode({
  stage,
  storyStage,
  storyStars,
  player,
  cardSide,
  medalRef,
  onSelect,
}: {
  stage: number;
  storyStage: number;
  storyStars: Stars;
  player: MapPlayer | null;
  cardSide: "left" | "right";
  medalRef: (el: HTMLDivElement | null) => void;
  onSelect: (stage: number) => void;
}) {
  const cfg = getStageConfig(stage);
  const progress = storyStars[String(stage)];
  const locked = !canPlayStage(stage, storyStage, storyStars).ok;
  const lit = Boolean(progress) || !locked;
  const isCurrent = stage === storyStage;
  const isPatron = cfg.isBoss || cfg.isRealmEnd;
  const stars = progress?.stars ?? 0;

  return (
    <button
      type="button"
      onClick={() => onSelect(stage)}
      aria-label={`Bölüm ${stage}${isPatron ? ", patron" : ""}${isCurrent ? " (aktif)" : locked ? " (kilitli)" : ""}`}
      className="group relative flex flex-col items-center"
    >
      {isCurrent && (
        <span
          className={`pointer-events-none absolute top-0 z-20 flex flex-col items-center gap-1.5 ${
            cardSide === "left" ? "right-full mr-1" : "left-full ml-1"
          }`}
        >
          <span className="whitespace-nowrap rounded-xl border border-[#F5B027]/60 bg-[#18141E]/95 px-2.5 py-1.5 text-[11px] font-bold text-[#FFE29B] shadow-[0_4px_16px_rgba(0,0,0,0.5),0_0_14px_rgba(245,176,39,0.25)]">
            Bölüm {stage}: {cfg.lengths.join("/")} Harfli
          </span>
          <span className="rounded-full shadow-[0_0_24px_rgba(245,176,39,0.75)] ring-2 ring-[#F5B027]">
            <AvatarFrame
              src={player?.avatarUrl}
              name={player?.name ?? "Oyuncu"}
              level={player?.level}
              size="md"
            />
          </span>
        </span>
      )}

      <div
        ref={medalRef}
        className="relative flex items-center justify-center transition-transform group-hover:scale-105"
      >
        {isCurrent && (
          <span className="pointer-events-none absolute -inset-4 rounded-full bg-[radial-gradient(circle,rgba(255,211,106,0.65),transparent_70%)] animate-pulse" />
        )}
        {isPatron ? (
          <PatronShield stage={stage} lit={lit} locked={locked} />
        ) : (
          <div
            className={`relative flex h-14 w-14 items-center justify-center rounded-full text-lg font-extrabold sm:h-16 sm:w-16 ${
              lit ? MEDAL_GOLD : MEDAL_LOCKED
            }`}
          >
            <span
              className={`pointer-events-none absolute inset-1 rounded-full border ${lit ? "border-[#FFE29B]/45" : "border-white/10"}`}
            />
            {locked ? (
              <Lock className="h-5 w-5" />
            ) : (
              <span className="[text-shadow:0_0_10px_rgba(245,176,39,0.8)]">{stage}</span>
            )}
          </div>
        )}
      </div>

      <span className="mt-2 flex flex-col items-center rounded-xl border border-[#F5B027]/25 bg-[#18141E]/85 px-2.5 py-1 shadow-[0_3px_10px_rgba(0,0,0,0.4)]">
        <span className="flex items-center gap-0.5">
          {[1, 2, 3].map((i) => (
            <Star
              key={i}
              className={`h-3.5 w-3.5 ${i <= stars ? "fill-[#F5B027] text-[#F5B027] drop-shadow-[0_0_4px_rgba(245,176,39,0.7)]" : "text-[#F5B027]/35"}`}
            />
          ))}
        </span>
        <span
          className={`mt-0.5 inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-bold leading-tight ${
            isPatron ? "text-[#D7CBFF]" : lit ? "text-[#FFE9BD]" : "text-[#C8C1D8]"
          }`}
        >
          {cfg.isRealmEnd && <Trophy className="h-3 w-3 text-[#F5B027]" aria-label="Kupa" />}
          {isPatron ? `Bölüm ${stage} • Patron` : `Bölüm ${stage}`}
        </span>
      </span>
    </button>
  );
}

/** Patron bölümü: taçlı, lila-mavi parıltılı kalkan. */
function PatronShield({ stage, lit, locked }: { stage: number; lit: boolean; locked: boolean }) {
  return (
    <div
      className={`relative flex h-[104px] w-[88px] items-end justify-center ${
        lit
          ? "drop-shadow-[0_0_20px_rgba(140,150,255,0.9)]"
          : "drop-shadow-[0_0_14px_rgba(140,130,245,0.5)]"
      }`}
    >
      <Crown className="absolute left-1/2 top-0 z-10 h-7 w-7 -translate-x-1/2 fill-[#F5B027] text-[#FFE29B]" />
      <svg viewBox="0 0 88 92" className="absolute inset-x-0 bottom-0 h-[84px] w-full" aria-hidden>
        <defs>
          <linearGradient id={`shield-rim-${stage}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={lit ? "#F3EDFF" : "#B8ABDD"} />
            <stop offset="50%" stopColor={lit ? "#A68DF0" : "#6F60A0"} />
            <stop offset="100%" stopColor={lit ? "#4F7BE8" : "#3C4680"} />
          </linearGradient>
          <linearGradient id={`shield-face-${stage}`} x1="0" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor={lit ? "#5C4BB0" : "#3B3260"} />
            <stop offset="100%" stopColor={lit ? "#1E2456" : "#1C1830"} />
          </linearGradient>
        </defs>
        <path
          d="M44 4L82 15V44C82 67 66 82 44 90C22 82 6 67 6 44V15Z"
          fill={`url(#shield-rim-${stage})`}
          stroke="#18141E"
          strokeWidth="2"
        />
        <path
          d="M44 13L74 22V44C74 62 62 74 44 81C26 74 14 62 14 44V22Z"
          fill={`url(#shield-face-${stage})`}
          stroke="#E6DCFF"
          strokeOpacity="0.45"
        />
        <path d="M44 13L74 22V44C74 52 71 59 66 65L22 27V20Z" fill="#fff" opacity="0.07" />
      </svg>
      <span className="relative z-10 mb-[22px] flex h-9 items-center justify-center text-2xl font-extrabold text-white [text-shadow:0_0_12px_rgba(166,141,240,0.9)]">
        {locked ? <Lock className="h-7 w-7 text-[#E0D6FF]" /> : stage}
      </span>
    </div>
  );
}

/** Diyar girişindeki altın çerçeveli tabela. */
function RealmSignpost({ realmIndex, storyStars }: { realmIndex: number; storyStars: Stars }) {
  const realm = REALMS[realmIndex - 1];
  if (!realm) return null;
  const open = isRealmGateOpen(storyStars, realm.index);
  return (
    <div className={`mt-5 flex ${realm.index % 2 === 1 ? "justify-start" : "justify-end"}`}>
      <div className="relative pb-5">
        <span aria-hidden className="absolute bottom-0 left-6 h-7 w-1.5 rounded-b bg-[#5E3F1C]" />
        <span aria-hidden className="absolute bottom-0 right-6 h-7 w-1.5 rounded-b bg-[#5E3F1C]" />
        <div
          className={`relative inline-flex items-center gap-2 rounded-xl border-2 bg-[linear-gradient(180deg,#2B2436,#18141E)] px-3 py-2 shadow-[0_8px_22px_rgba(0,0,0,0.5),inset_0_0_0_1px_rgba(255,226,155,0.18)] ${
            open ? "border-[#F5B027]" : "border-[#F5B027]/45"
          }`}
        >
          <Crown
            className={`h-4 w-4 shrink-0 ${open ? "fill-[#F5B027] text-[#F5B027]" : "text-[#F5B027]/70"}`}
          />
          <span
            className={`text-xs sm:text-[13px] leading-snug font-extrabold ${open ? "text-[#FFE29B]" : "text-[#CFC6DD]"}`}
          >
            Diyar {realm.index}: {realm.name}
            <span className="ml-1.5 font-semibold opacity-75">
              ({realm.lengths.join("/")} Harfli)
            </span>
          </span>
          {!open && <Lock className="h-3.5 w-3.5 shrink-0 text-[#B3AAC8]" aria-label="Kilitli" />}
        </div>
      </div>
    </div>
  );
}

function GateBand({ realmIndex, storyStars }: { realmIndex: number; storyStars: Stars }) {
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
