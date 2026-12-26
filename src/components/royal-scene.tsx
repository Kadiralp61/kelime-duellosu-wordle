import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { BookOpen, Compass, Crown, Feather, Search } from "lucide-react";

/**
 * Günlük Mod ve Kraliyet Yolculuğu'nun masalsı gece manzarası.
 * Tamamı satır içi SVG + CSS'tir; hiçbir katman tıklama almaz.
 */
type SceneVariant = "daily" | "story";

/** Sunucu ve tarayıcıda aynı sonucu veren küçük rastgele sayı üreteci. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function makeStars(count: number, width: number, height: number, seed: number) {
  const rnd = seeded(seed);
  return Array.from({ length: count }, () => ({
    x: Math.round(rnd() * width),
    y: Math.round(rnd() * rnd() * height),
    r: Math.round((0.6 + rnd() * 1.3) * 10) / 10,
    o: Math.round((0.35 + rnd() * 0.6) * 100) / 100,
  }));
}

type CastleTower = { x: number; top: number; w: number; roof: number };

const CASTLE_BACK: CastleTower[] = [
  { x: -48, top: -84, w: 16, roof: 34 },
  { x: -17, top: -122, w: 14, roof: 36 },
  { x: 18, top: -112, w: 15, roof: 34 },
  { x: 50, top: -78, w: 15, roof: 30 },
];
const CASTLE_FRONT: CastleTower[] = [
  { x: -70, top: -52, w: 21, roof: 32 },
  { x: -34, top: -92, w: 21, roof: 44 },
  { x: 0, top: -136, w: 25, roof: 60 },
  { x: 36, top: -82, w: 21, roof: 42 },
  { x: 72, top: -48, w: 21, roof: 30 },
];

/** Işık alan yüzü, taş dokusu, sancakları ve ışıklı pencereleri olan kale. */
function Castle({ id, x, y, scale }: { id: string; x: number; y: number; scale: number }) {
  const wall = `url(#${id}-wall)`;
  const roof = `url(#${id}-roof)`;
  const glow = `url(#${id}-window)`;

  const drawTower = (t: CastleTower, back: boolean) => {
    const left = t.x - t.w / 2;
    const rows = Math.floor((-t.top - 14) / 24);
    return (
      <g key={`${back}${t.x}`} opacity={back ? 0.8 : 1}>
        <rect x={left} y={t.top} width={t.w} height={-t.top} fill={wall} />
        {Array.from({ length: Math.floor(-t.top / 9) }).map((_, i) => (
          <path
            key={i}
            d={`M${left + (i % 2 ? 3 : t.w - 9)} ${t.top + 9 + i * 9}h6`}
            stroke="#FFD9C0"
            strokeOpacity="0.13"
            strokeWidth="1.2"
          />
        ))}
        <path
          d={`M${left - 3} ${t.top + 5}V${t.top - 5}H${left + 1}V${t.top - 2}H${left + t.w * 0.3}V${t.top - 5}H${left + t.w * 0.7}V${t.top - 2}H${left + t.w - 1}V${t.top - 5}H${left + t.w + 3}V${t.top + 5}Z`}
          fill={wall}
          stroke="#1B1433"
          strokeOpacity="0.5"
          strokeWidth="0.6"
        />
        <path
          d={`M${left - 4} ${t.top - 4}L${t.x} ${t.top - t.roof}L${left + t.w + 4} ${t.top - 4}Z`}
          fill={roof}
        />
        <path
          d={`M${left - 4} ${t.top - 4}L${t.x} ${t.top - t.roof}L${t.x - 1} ${t.top - 4}Z`}
          fill="#FFD0B0"
          opacity="0.16"
        />
        {Array.from({ length: Math.max(1, rows) }).map((_, i) => {
          const wy = t.top + 15 + i * 24;
          const wx = t.x + (t.w > 23 && i % 2 ? 5 : 0);
          return (
            <g key={i}>
              <circle cx={wx} cy={wy} r="11" fill={glow} />
              <path
                d={`M${wx - 1.9} ${wy + 4}V${wy - 2}A1.9 1.9 0 0 1 ${wx + 1.9} ${wy - 2}V${wy + 4}Z`}
                fill="#FFE3A0"
              />
            </g>
          );
        })}
      </g>
    );
  };

  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-128 16C-104 -6 -84 -10 -60 -8H62C90 -10 108 -4 132 18Z" fill={`url(#${id}-mid)`} />
      {CASTLE_BACK.map((t) => drawTower(t, true))}
      {CASTLE_FRONT.map((t) => drawTower(t, false))}
      <path
        d="M-94 0V-28H-88V-33H-80V-28H-72V-33H-64V-28H-56V-33H-48V-28H-40V-33H-32V-28H-24V-33H-14V-28H14V-33H24V-28H32V-33H40V-28H48V-33H56V-28H64V-33H72V-28H80V-33H88V-28H94V0Z"
        fill={wall}
        stroke="#1B1433"
        strokeOpacity="0.55"
        strokeWidth="0.8"
      />
      <path
        d="M-86 -20h10M-60 -12h10M-44 -21h9M-28 -9h9M24 -18h9M42 -10h10M62 -20h9M78 -11h9"
        stroke="#FFD9C0"
        strokeOpacity="0.16"
        strokeWidth="1.3"
      />
      <path d="M-13 0V-16A13 13 0 0 1 13 -16V0Z" fill="#1A1230" />
      <path d="M-9 0V-15A9 9 0 0 1 9 -15V0Z" fill="#FFC45C" opacity="0.8" />
      <circle cy="-8" r="26" fill={glow} />
      {[-52, 54].map((bx) => (
        <g key={bx}>
          <circle cx={bx} cy="-14" r="10" fill={glow} />
          <path d={`M${bx - 1.8} -10V-15A1.8 1.8 0 0 1 ${bx + 1.8} -15V-10Z`} fill="#FFE3A0" />
        </g>
      ))}
      {[-20, 20].map((bx) => (
        <path
          key={bx}
          d={`M${bx - 4} -26H${bx + 4}V-8L${bx} -12L${bx - 4} -8Z`}
          fill="#A33F74"
          stroke="#F5B027"
          strokeWidth="0.7"
        />
      ))}
      <path
        d="M0 -196V-210L13 -205L0 -200M-34 -136V-146L-24 -142L-34 -139M36 -124V-134L46 -130L36 -127"
        fill="#F5B027"
        stroke="#F5B027"
        strokeWidth="1"
      />
    </g>
  );
}

function Village({ id, x, y, scale }: { id: string; x: number; y: number; scale: number }) {
  const houses = [
    [-44, 4, 26, 18, 20],
    [30, 2, 24, 17, 18],
    [66, 7, 30, 20, 22],
    [-8, 9, 32, 23, 24],
    [104, 5, 24, 16, 18],
  ];
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {houses.map(([hx, hy, w, h, r]) => (
        <g key={hx} transform={`translate(${hx} ${hy})`}>
          <rect y={-h} width={w} height={h} fill={`url(#${id}-house)`} />
          <path
            d={`M0 ${-h + 7}H${w}M${w * 0.5} ${-h}V0`}
            stroke="#1A1226"
            strokeOpacity="0.55"
            strokeWidth="1.4"
          />
          <rect x={w * 0.72} y={-h - r + 3} width="4.5" height="10" fill="#2A1E38" />
          <path
            d={`M-5 ${-h + 1}L${w * 0.28} ${-h - r}H${w * 0.72}L${w + 5} ${-h + 1}Z`}
            fill="#4B2F5C"
          />
          <path
            d={`M-5 ${-h + 1}L${w * 0.28} ${-h - r}H${w * 0.42}L${w * 0.2} ${-h + 1}Z`}
            fill="#FFC9A0"
            opacity="0.18"
          />
          <circle cx={w * 0.27} cy={-h * 0.42} r="14" fill={`url(#${id}-window)`} />
          <rect x={w * 0.27 - 3} y={-h * 0.42 - 3.5} width="6" height="7" rx="1" fill="#FFD98A" />
          <rect
            x={w * 0.75 - 2.8}
            y={-h * 0.42 - 3}
            width="5.6"
            height={h * 0.42 + 3}
            rx="1.5"
            fill="#FFB95A"
            opacity="0.75"
          />
        </g>
      ))}
    </g>
  );
}

function Bridge({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path
        d="M-100 12C-60 -14 60 -14 100 12V40H86A19 22 0 0 0 48 40H27A27 34 0 0 0 -27 40H-48A19 22 0 0 0 -86 40H-100Z"
        fill="#2F2447"
        stroke="#7D639F"
        strokeOpacity="0.7"
        strokeWidth="1.5"
      />
      <path
        d="M-100 6C-60 -20 60 -20 100 6"
        fill="none"
        stroke="#A98BC9"
        strokeOpacity="0.6"
        strokeWidth="3"
      />
      {[-72, 0, 72].map((lx) => {
        const ly = lx === 0 ? -14 : -5;
        return (
          <g key={lx}>
            <line x1={lx} y1={ly} x2={lx} y2={ly - 20} stroke="#191326" strokeWidth="2.6" />
            <circle cx={lx} cy={ly - 23} r="13" fill="#FFB84A" opacity="0.25" />
            <circle cx={lx} cy={ly - 23} r="3.6" fill="#FFE2A0" />
          </g>
        );
      })}
    </g>
  );
}

function Pines({ items }: { items: Array<[number, number, number]> }) {
  return (
    <>
      {items.map(([x, y, s]) => (
        <path
          key={`${x}:${y}`}
          transform={`translate(${x} ${y}) scale(${s})`}
          d="M0 -58L11 -38H6L16 -20H9L21 0H3V9H-3V0H-21L-9 -20H-16L-6 -38H-11Z"
          fill={s > 1 ? "#120E20" : "#1B1533"}
        />
      ))}
    </>
  );
}

function Constellation({
  x,
  y,
  points,
}: {
  x: number;
  y: number;
  points: Array<[number, number]>;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <polyline
        points={points.map((p) => p.join(",")).join(" ")}
        fill="none"
        stroke="#D9C9FF"
        strokeOpacity="0.5"
        strokeWidth="1.2"
      />
      {points.map(([px, py], i) => (
        <circle key={i} cx={px} cy={py} r={i % 2 ? 2.4 : 3.2} fill="#FFF0CC" />
      ))}
    </g>
  );
}

/** Katmanlar --scene-p (0 tepe, 1 dip) değişkenine göre farklı hızlarda kayar. */
function layer(depth: number): CSSProperties {
  return { transform: `translate3d(0, calc((1 - var(--scene-p, 1)) * ${depth}px), 0)` };
}

function Landscape({
  id,
  variant,
  compact,
}: {
  id: string;
  variant: SceneVariant;
  compact: boolean;
}) {
  const w = compact ? 390 : 1440;
  const h = compact ? 844 : 900;
  const stars = makeStars(compact ? 60 : 150, w, h * 0.62, compact ? 41 : 97);
  const daily = variant === "daily";
  const url = (name: string) => `url(#${id}-${name})`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="xMidYMax slice"
      className={`absolute inset-0 h-full w-full ${compact ? "sm:hidden" : "hidden sm:block"}`}
    >
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={daily ? "#14102A" : "#0D0A1C"} />
          <stop offset="26%" stopColor={daily ? "#2C2050" : "#1A1438"} />
          <stop offset="44%" stopColor={daily ? "#6A3C6C" : "#352760"} />
          <stop offset="57%" stopColor={daily ? "#B9655F" : "#5A3E78"} />
          <stop offset="68%" stopColor={daily ? "#EBA062" : "#7A5080"} />
          <stop offset="100%" stopColor="#18141E" />
        </linearGradient>
        <radialGradient id={`${id}-moon`}>
          <stop offset="0%" stopColor="#FFF3D0" stopOpacity="0.55" />
          <stop offset="35%" stopColor="#D8C4FF" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#A68DF0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-far`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={daily ? "#6C4A80" : "#4A3B7A"} />
          <stop offset="100%" stopColor={daily ? "#A86A74" : "#6A5292"} />
        </linearGradient>
        <linearGradient id={`${id}-mid`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3C2D62" />
          <stop offset="100%" stopColor="#2A2048" />
        </linearGradient>
        <linearGradient id={`${id}-near`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#271D40" />
          <stop offset="100%" stopColor="#15101F" />
        </linearGradient>
        <linearGradient id={`${id}-river`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={daily ? "#F0B071" : "#B9A2F0"} stopOpacity="0.85" />
          <stop offset="45%" stopColor="#6D5AAE" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#2A2350" stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id={`${id}-wall`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={daily ? "#A9718C" : "#7C6AAE"} />
          <stop offset="38%" stopColor={daily ? "#5E4478" : "#4A3D7C"} />
          <stop offset="100%" stopColor="#2A2049" />
        </linearGradient>
        <linearGradient id={`${id}-roof`} x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0%" stopColor={daily ? "#7A5AB0" : "#6A55B0"} />
          <stop offset="100%" stopColor="#2B2060" />
        </linearGradient>
        <linearGradient id={`${id}-house`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#8A6A6E" />
          <stop offset="100%" stopColor="#4B3850" />
        </linearGradient>
        <radialGradient id={`${id}-window`}>
          <stop offset="0%" stopColor="#FFC45C" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#FF9A3C" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-sun`}>
          <stop offset="0%" stopColor="#FFC27A" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#E8785C" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-fog`}>
          <stop offset="0%" stopColor={daily ? "#E7B6B8" : "#B7A3E8"} stopOpacity="0.36" />
          <stop offset="100%" stopColor="#B7A3E8" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width={w} height={h} fill={url("sky")} />
      {stars.map((s, i) => (
        <circle
          key={i}
          cx={s.x}
          cy={s.y}
          r={s.r}
          fill={i % 5 === 0 ? "#FFE7A6" : "#EDE6FF"}
          opacity={s.o}
          className={i % 9 === 0 ? "art-twinkle" : undefined}
          style={i % 9 === 0 ? { animationDelay: `${(i % 7) * 0.5}s` } : undefined}
        />
      ))}

      {compact ? (
        <>
          <circle cx="318" cy="112" r="120" fill={url("moon")} />
          <circle cx="318" cy="112" r="24" fill="#FFF0CC" opacity="0.85" />
          <g style={layer(24)}>
            <path
              d="M0 560L40 470L78 520L128 420L176 512L224 446L270 520L322 412L390 520V900H0Z"
              fill={url("far")}
            />
            <ellipse cx="195" cy="560" rx="260" ry="50" fill={url("fog")} />
          </g>
          <g style={layer(52)}>
            <Castle id={id} x={52} y={574} scale={0.72} />
            <Castle id={id} x={344} y={566} scale={0.62} />
            <path
              d="M0 574C40 552 84 562 126 588C190 626 250 596 300 566C336 552 368 556 390 564V960H0Z"
              fill={url("mid")}
            />
            <ellipse cx="195" cy="612" rx="240" ry="34" fill={url("fog")} />
          </g>
          <g style={layer(90)}>
            <path
              d="M214 604C172 640 260 668 196 706C132 744 112 790 80 960H300C286 820 300 760 262 716C236 680 268 650 230 604Z"
              fill={url("river")}
            />
            <Bridge x={200} y={700} scale={0.72} />
            <path d="M0 690C50 664 96 688 128 724C146 760 128 820 118 960H0Z" fill={url("near")} />
            <path
              d="M390 676C340 662 296 686 272 726C262 764 288 820 296 960H390Z"
              fill={url("near")}
            />
            <Pines
              items={[
                [16, 744, 0.9],
                [92, 748, 0.7],
                [44, 800, 1.2],
                [374, 740, 0.9],
                [330, 790, 1.2],
                [290, 752, 0.7],
              ]}
            />
            <Village id={id} x={34} y={704} scale={0.7} />
            <Village id={id} x={312} y={696} scale={0.66} />
          </g>
        </>
      ) : (
        <>
          {!daily && (
            <>
              <Constellation
                x={300}
                y={170}
                points={[
                  [0, 40],
                  [44, 4],
                  [92, 26],
                  [138, -20],
                  [176, 10],
                ]}
              />
              <Constellation
                x={560}
                y={120}
                points={[
                  [0, 0],
                  [36, 30],
                  [84, 18],
                  [70, 62],
                  [36, 30],
                ]}
              />
            </>
          )}
          {daily && <ellipse cx="720" cy="560" rx="620" ry="190" fill={url("sun")} />}
          <circle cx="1090" cy="170" r="250" fill={url("moon")} />
          <circle cx="1090" cy="170" r="44" fill="#FFF0CC" opacity="0.85" />
          <circle cx="1074" cy="160" r="8" fill="#D9C4A4" opacity="0.4" />
          <circle cx="1102" cy="184" r="11" fill="#D9C4A4" opacity="0.32" />
          <g style={layer(30)}>
            <path
              d="M0 590L90 450L160 520L268 372L372 512L452 432L560 540L664 416L764 530L872 400L970 512L1080 396L1186 520L1290 380L1376 486L1440 430V1000H0Z"
              fill={url("far")}
            />
            <path
              d="M268 372L300 416L276 410L252 432L236 416ZM872 400L900 432L876 428L852 446L840 440ZM1290 380L1318 414L1292 412L1266 436L1256 428Z"
              fill="#E9D8F5"
              opacity="0.32"
            />
            <ellipse cx="300" cy="590" rx="520" ry="70" fill={url("fog")} />
            <ellipse cx="1140" cy="580" rx="520" ry="70" fill={url("fog")} />
          </g>
          <g style={layer(66)}>
            <path
              d="M0 640L120 560L230 610L360 556L470 626L600 590L720 646L850 588L980 632L1100 566L1230 616L1340 556L1440 606V1000H0Z"
              fill="#33275A"
              opacity="0.9"
            />
            <Castle id={id} x={daily ? 400 : 250} y={640} scale={daily ? 1.85 : 1.45} />
            <Castle id={id} x={daily ? 1050 : 1190} y={634} scale={daily ? 1.65 : 1.3} />
            <path
              d="M0 664C90 620 180 618 300 630C420 642 520 700 640 690C760 700 860 664 980 640C1100 612 1240 606 1330 624C1380 632 1420 640 1440 650V1100H0Z"
              fill={url("mid")}
            />
            <ellipse cx="720" cy="690" rx="800" ry="52" fill={url("fog")} />
          </g>
          <g style={layer(116)}>
            <path
              d="M742 684C680 712 780 730 700 756C560 790 380 786 300 836C240 876 220 940 210 1060H620C610 940 640 880 760 836C860 800 880 770 820 744C780 726 800 708 762 684Z"
              fill={url("river")}
            />
            <path
              d="M700 760L640 772M560 792L470 806M420 826L340 850M600 846L520 868"
              stroke="#FFE7C2"
              strokeOpacity="0.45"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M880 760C960 744 1060 770 1130 800C1210 834 1240 900 1250 1060H1420C1400 900 1330 800 1190 764C1080 738 960 728 880 744Z"
              fill={url("river")}
              opacity="0.75"
            />
            <path
              d="M0 760C90 720 200 734 290 776C330 800 300 840 250 880C220 920 200 980 196 1080H0Z"
              fill={url("near")}
            />
            <path
              d="M620 1080C610 940 660 880 780 840C880 804 980 800 1080 820C1180 850 1220 930 1236 1080Z"
              fill={url("near")}
            />
            <path
              d="M1440 744C1360 734 1290 752 1250 776C1310 800 1380 860 1412 1080H1440Z"
              fill={url("near")}
            />
            <Bridge x={330} y={818} scale={1.25} />
            <Bridge x={1176} y={786} scale={0.92} />
            <Pines
              items={[
                [20, 800, 1.3],
                [58, 812, 1],
                [214, 800, 0.9],
                [240, 812, 1.2],
                [270, 806, 0.8],
                [40, 872, 1.7],
                [120, 884, 1.4],
                [170, 868, 1.1],
                [1262, 806, 1.1],
                [1290, 800, 0.8],
                [1412, 806, 1.3],
                [1370, 868, 1.7],
                [1424, 884, 1.5],
                [700, 880, 1.1],
                [1130, 862, 1.2],
                [1090, 846, 0.9],
              ]}
            />
            <Village id={id} x={70} y={762} scale={1.15} />
            <Village id={id} x={1310} y={762} scale={0.95} />
            <Village id={id} x={900} y={832} scale={0.9} />
          </g>
        </>
      )}
    </svg>
  );
}

/** Köşelere oturan ince altın işleme. */
function CornerOrnament({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 140 140"
      fill="none"
      className={`absolute h-16 w-16 text-[#F5B027] opacity-60 sm:h-28 sm:w-28 lg:h-32 lg:w-32 ${className}`}
    >
      <path d="M6 134V30C6 16 16 6 30 6H134" stroke="currentColor" strokeWidth="2" />
      <path
        d="M14 112V36C14 23 23 14 36 14H112"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.7"
      />
      <path
        d="M14 66C40 66 44 52 40 42C36 33 24 37 28 46M66 14C66 40 52 44 42 40C33 36 37 24 46 28"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M40 40L58 58" stroke="currentColor" strokeWidth="1.4" />
      <path d="M62 54L66 62L74 66L66 70L62 78L58 70L50 66L58 62Z" fill="currentColor" />
      <circle cx="6" cy="134" r="3" fill="currentColor" />
      <circle cx="134" cy="6" r="3" fill="currentColor" />
    </svg>
  );
}

function CompassRose() {
  return (
    <svg
      viewBox="-60 -60 120 120"
      fill="none"
      stroke="#F7CC72"
      className="absolute right-[5%] top-28 hidden h-36 w-36 opacity-55 lg:block"
    >
      <circle r="42" strokeWidth="0.8" />
      <circle r="36" strokeWidth="0.5" strokeDasharray="1 3" />
      <circle r="14" strokeWidth="0.7" />
      {[0, 90, 180, 270].map((r) => (
        <g key={r} transform={`rotate(${r})`}>
          <path d="M0 -56L6 -8L0 0L-6 -8Z" strokeWidth="0.8" />
          <path d="M0 -56L6 -8L0 0Z" fill="#F7CC72" stroke="none" opacity="0.6" />
          <path d="M0 -36L4 -8L0 0L-4 -8Z" transform="rotate(45)" strokeWidth="0.6" />
        </g>
      ))}
    </svg>
  );
}

function Corners() {
  return (
    <>
      <CornerOrnament className="left-2 top-[4.5rem]" />
      <CornerOrnament className="right-2 top-[4.5rem] -scale-x-100" />
      <CornerOrnament className="bottom-2 left-2 -scale-y-100" />
      <CornerOrnament className="bottom-2 right-2 -scale-100" />
    </>
  );
}

const MATRIX_ROWS = [
  "KELİMERİSÖGTA",
  "ŞATOZÇIRAKNÜ",
  "HARFTAÇBİLGEY",
  "YOLKALEMDÜŞĞ",
  "SÖZGÜNEMATIL",
  "TAŞRÜYAKUPAÇ",
];

/** Kenarlarda kaybolan yarı saydam harf dokusu. */
function LetterMatrix({ side }: { side: "left" | "right" }) {
  const mask = `linear-gradient(to ${side === "left" ? "right" : "left"}, #000 0%, transparent 100%)`;
  return (
    <div
      className={`absolute inset-y-0 ${side === "left" ? "left-0" : "right-0"} w-[22%] overflow-hidden text-[#CBB7FF] opacity-[0.17] max-sm:opacity-[0.1]`}
      style={{ maskImage: mask, WebkitMaskImage: mask }}
    >
      <div className="flex flex-col gap-3 pt-20 font-mono text-[15px] font-bold leading-none tracking-[1em] whitespace-nowrap">
        {Array.from({ length: 40 }).map((_, i) => (
          <span key={i} style={{ marginLeft: `${-(i % 3) * 9}px` }}>
            {MATRIX_ROWS[(i + (side === "left" ? 0 : 3)) % MATRIX_ROWS.length].repeat(2)}
          </span>
        ))}
      </div>
    </div>
  );
}

type FloatItem = {
  x: number;
  y: number;
  rot: number;
  size: number;
  delay: number;
  tone?: "gold" | "lilac";
  node: ReactNode;
};

/** x: kenar sütununun yüzdesi, y: ekran yüksekliğinin yüzdesi. */
const LEFT_ITEMS: FloatItem[] = [
  { x: 24, y: 22, rot: -16, size: 58, delay: 0, tone: "gold", node: "K" },
  { x: 66, y: 34, rot: 12, size: 46, delay: 0.8, tone: "lilac", node: "L" },
  { x: 18, y: 48, rot: 10, size: 48, delay: 1.6, tone: "lilac", node: "M" },
  { x: 60, y: 60, rot: -12, size: 54, delay: 0.4, tone: "gold", node: "R" },
  { x: 26, y: 78, rot: 14, size: 46, delay: 2, tone: "gold", node: "Ö" },
  { x: 60, y: 18, rot: -10, size: 28, delay: 1.2, node: <Feather className="h-full w-full" /> },
  { x: 40, y: 66, rot: 6, size: 28, delay: 1.9, node: <BookOpen className="h-full w-full" /> },
];
const RIGHT_ITEMS: FloatItem[] = [
  { x: 72, y: 24, rot: 14, size: 56, delay: 0.5, tone: "lilac", node: "A" },
  { x: 30, y: 36, rot: -12, size: 48, delay: 1.3, tone: "gold", node: "E" },
  { x: 80, y: 49, rot: -8, size: 48, delay: 0.2, tone: "gold", node: "T" },
  { x: 38, y: 61, rot: 14, size: 52, delay: 1.7, tone: "lilac", node: "S" },
  { x: 72, y: 78, rot: -14, size: 48, delay: 0.9, tone: "gold", node: "G" },
  { x: 36, y: 20, rot: 8, size: 28, delay: 2.1, node: <Search className="h-full w-full" /> },
  { x: 56, y: 42, rot: -6, size: 30, delay: 0.7, node: <Crown className="h-full w-full" /> },
  { x: 56, y: 70, rot: 0, size: 30, delay: 1.5, node: <Compass className="h-full w-full" /> },
];

function FloatingSide({ side, items }: { side: "left" | "right"; items: FloatItem[] }) {
  return (
    <div
      className={`absolute inset-y-0 ${side === "left" ? "left-0" : "right-0"} hidden w-[calc((100%-43rem)/2)] lg:block`}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <polyline
          points={items
            .slice(0, 5)
            .map((p) => `${p.x},${p.y}`)
            .join(" ")}
          fill="none"
          stroke="#D9C9FF"
          strokeOpacity="0.4"
          strokeWidth="1"
          strokeDasharray="4 6"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {items.map((item, i) => (
        <FloatPiece key={i} item={item} left={`${item.x}%`} top={`${item.y}%`} />
      ))}
    </div>
  );
}

function FloatPiece({ item, left, top }: { item: FloatItem; left: string; top: string }) {
  return (
    <div
      className="absolute"
      style={{ left, top, transform: `translate(-50%, -50%) rotate(${item.rot}deg)` }}
    >
      <div className="scene-float" style={{ animationDelay: `${item.delay}s` }}>
        {item.tone ? (
          <span
            className={`letter-stone ${item.tone === "gold" ? "letter-stone-gold" : "letter-stone-lilac"}`}
            style={{ width: item.size, height: item.size, fontSize: item.size * 0.56 }}
          >
            {item.node}
          </span>
        ) : (
          <span
            className="block text-[#F7CC72] opacity-80 drop-shadow-[0_0_8px_rgba(245,176,39,0.6)]"
            style={{ width: item.size, height: item.size }}
          >
            {item.node}
          </span>
        )}
      </div>
    </div>
  );
}

const MOBILE_ITEMS: Array<FloatItem & { left: string; top: string }> = [
  { x: 0, y: 0, left: "3%", top: "27%", rot: -16, size: 32, delay: 0, tone: "gold", node: "K" },
  { x: 0, y: 0, left: "97%", top: "33%", rot: 14, size: 30, delay: 0.8, tone: "lilac", node: "E" },
  { x: 0, y: 0, left: "2%", top: "50%", rot: 12, size: 28, delay: 1.5, tone: "lilac", node: "Ö" },
  { x: 0, y: 0, left: "98%", top: "54%", rot: -12, size: 32, delay: 0.4, tone: "gold", node: "T" },
];

export function RoyalScene({ variant }: { variant: SceneVariant }) {
  const rootRef = useRef<HTMLDivElement | null>(null);

  // Haritada kaydırdıkça manzara katmanları farklı hızlarda uzaklaşır.
  useEffect(() => {
    if (variant !== "story") return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1;
      rootRef.current?.style.setProperty("--scene-p", p.toFixed(4));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [variant]);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-scene={variant}
      className="pointer-events-none fixed inset-0 z-0 select-none overflow-hidden bg-[#18141E]"
    >
      <Landscape id={`${variant}-wide`} variant={variant} compact={false} />
      <Landscape id={`${variant}-compact`} variant={variant} compact />

      {/* Kenarlara doğru koyulaşan geçiş */}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(24,20,30,0.92)_0%,rgba(24,20,30,0.35)_20%,rgba(24,20,30,0.1)_50%,rgba(24,20,30,0.35)_80%,rgba(24,20,30,0.92)_100%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(24,20,30,0.45)_0%,transparent_30%,transparent_62%,rgba(24,20,30,0.6)_100%)]" />

      {variant === "daily" ? (
        <>
          <LetterMatrix side="left" />
          <LetterMatrix side="right" />
          <FloatingSide side="left" items={LEFT_ITEMS} />
          <FloatingSide side="right" items={RIGHT_ITEMS} />
          <div className="absolute inset-0 opacity-70 sm:hidden">
            {MOBILE_ITEMS.map((item) => (
              <FloatPiece key={item.top} item={item} left={item.left} top={item.top} />
            ))}
          </div>
        </>
      ) : (
        <>
          <CompassRose />
        </>
      )}
      <Corners />
    </div>
  );
}
