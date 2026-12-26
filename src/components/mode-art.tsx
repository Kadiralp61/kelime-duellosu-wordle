import { useId, type ReactNode } from "react";

/**
 * Ana sayfadaki mod kartlarının sağ tarafında duran illüstrasyonlar.
 * Hepsi satır içi SVG'dir; dışarıdan görsel dosyası yüklenmez.
 */

type Tone = "gold" | "orange" | "teal" | "lilac" | "mint" | "ivory";

const TILE_TONES: Record<
  Tone,
  { face: [string, string]; side: string; edge: string; ink: string }
> = {
  gold: { face: ["#FFE7A6", "#F5B027"], side: "#8A5A10", edge: "#FFF3CF", ink: "#2B1A08" },
  orange: { face: ["#FFC48A", "#F0762B"], side: "#7A330C", edge: "#FFE0C2", ink: "#2B1206" },
  teal: { face: ["#A8F5EA", "#2DD4BF"], side: "#0E5E57", edge: "#DBFFFA", ink: "#062B28" },
  lilac: { face: ["#E0D4FF", "#A68DF0"], side: "#4A3688", edge: "#F3EDFF", ink: "#1E1436" },
  mint: { face: ["#CFF7DF", "#7ED7A6"], side: "#2B6A4A", edge: "#EEFFF5", ink: "#0E2A1C" },
  ivory: { face: ["#FFFFFF", "#D9D3E6"], side: "#6B637C", edge: "#FFFFFF", ink: "#221B2E" },
};

function useSvgId() {
  return useId().replace(/[^a-zA-Z0-9]/g, "");
}

function ArtFrame({ glow, children }: { glow: string; children: ReactNode }) {
  return (
    <div className="relative h-[162px] w-[162px] shrink-0 sm:h-[212px] sm:w-[212px]">
      <div
        className="absolute -inset-3 rounded-full"
        style={{ background: `radial-gradient(circle, ${glow} 0%, transparent 68%)` }}
      />
      <svg viewBox="0 0 240 240" className="relative h-full w-full overflow-visible" aria-hidden>
        {children}
      </svg>
    </div>
  );
}

/** Kalınlığı ve parlak üst kenarı olan, eğik duran harf taşı. */
function LetterTile({
  id,
  x,
  y,
  letter,
  tone,
  size = 34,
  rotate = 0,
  delay = 0,
}: {
  id: string;
  x: number;
  y: number;
  letter: string;
  tone: Tone;
  size?: number;
  rotate?: number;
  delay?: number;
}) {
  const t = TILE_TONES[tone];
  const h = size / 2;
  const gid = `${id}-tile-${letter}-${x}-${y}`;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor={t.face[0]} />
          <stop offset="100%" stopColor={t.face[1]} />
        </linearGradient>
      </defs>
      <g className="art-float" style={{ animationDelay: `${delay}s` }}>
        <rect x={-h} y={-h + 5} width={size} height={size} rx={size * 0.24} fill={t.side} />
        <rect
          x={-h}
          y={-h}
          width={size}
          height={size}
          rx={size * 0.24}
          fill={`url(#${gid})`}
          stroke={t.edge}
          strokeOpacity="0.75"
          strokeWidth="1.2"
        />
        <text
          y={size * 0.21}
          textAnchor="middle"
          fontSize={size * 0.6}
          fontWeight="800"
          fontFamily="Nunito, ui-sans-serif, system-ui, sans-serif"
          fill={t.ink}
        >
          {letter}
        </text>
      </g>
    </g>
  );
}

function Spark({
  x,
  y,
  r,
  color,
  delay = 0,
}: {
  x: number;
  y: number;
  r: number;
  color: string;
  delay?: number;
}) {
  return (
    <path
      d={`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`}
      fill={color}
      className="art-twinkle"
      style={{ animationDelay: `${delay}s` }}
    />
  );
}

/** Maraton: alev halesi içindeki kronometre, çevresinde dönen harfler. */
export function MarathonArt() {
  const id = useSvgId();
  const letters = "MARATON".split("");
  return (
    <ArtFrame glow="rgba(255,138,48,0.42)">
      <defs>
        <linearGradient id={`${id}-flame`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#FFD36A" />
          <stop offset="55%" stopColor="#FF8A30" />
          <stop offset="100%" stopColor="#E2441B" stopOpacity="0.25" />
        </linearGradient>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF0C2" />
          <stop offset="45%" stopColor="#F5B027" />
          <stop offset="100%" stopColor="#8A4510" />
        </linearGradient>
        <radialGradient id={`${id}-face`} cx="42%" cy="35%" r="75%">
          <stop offset="0%" stopColor="#5A3420" />
          <stop offset="100%" stopColor="#1E1418" />
        </radialGradient>
      </defs>

      {Array.from({ length: 14 }).map((_, i) => (
        <g
          key={i}
          transform={`rotate(${(i * 360) / 14} 120 124) translate(120 66) scale(${i % 2 ? 0.95 : 1.25})`}
        >
          <path
            d="M-10 4C-12-10-3-14 0-30C4-18 12-10 10 4Z"
            fill={`url(#${id}-flame)`}
            className="art-flicker"
            style={{ animationDelay: `${(i % 5) * 0.17}s` }}
          />
        </g>
      ))}
      <circle
        cx="120"
        cy="124"
        r="64"
        fill="none"
        stroke="#FF9A3C"
        strokeOpacity="0.35"
        strokeWidth="9"
      />

      {/* Kronometre gövdesi */}
      <rect x="112" y="50" width="16" height="16" rx="3" fill={`url(#${id}-rim)`} />
      <rect
        x="104"
        y="43"
        width="32"
        height="10"
        rx="5"
        fill={`url(#${id}-rim)`}
        stroke="#FFF0C2"
        strokeWidth="0.8"
      />
      <rect
        x="-6"
        y="-7"
        width="12"
        height="13"
        rx="3"
        fill={`url(#${id}-rim)`}
        transform="translate(163 78) rotate(45)"
      />
      <circle cx="120" cy="124" r="58" fill={`url(#${id}-rim)`} />
      <circle cx="120" cy="124" r="48" fill={`url(#${id}-face)`} stroke="#5E3010" strokeWidth="2" />
      {Array.from({ length: 12 }).map((_, i) => (
        <line
          key={i}
          x1="120"
          y1="81"
          x2="120"
          y2={i % 3 ? 86 : 91}
          stroke="#FFE1A8"
          strokeWidth={i % 3 ? 1.6 : 3}
          strokeLinecap="round"
          transform={`rotate(${i * 30} 120 124)`}
        />
      ))}
      <path d="M120 124L120 86A38 38 0 0 1 152.9 143Z" fill="#FF8A30" opacity="0.28" />
      <line
        x1="120"
        y1="124"
        x2="147"
        y2="139.5"
        stroke="#FFD36A"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <line
        x1="120"
        y1="132"
        x2="120"
        y2="90"
        stroke="#FF6B2B"
        strokeWidth="2.6"
        strokeLinecap="round"
        className="art-spin"
        style={{ transformOrigin: "120px 124px", animationDuration: "6s" }}
      />
      <circle cx="120" cy="124" r="5.5" fill="#FFE7A6" stroke="#8A4510" strokeWidth="1.5" />
      <path
        d="M84 104A40 40 0 0 1 116 84"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.35"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Yörüngedeki harfler: halka dönerken harfler dik kalır */}
      <g className="art-spin" style={{ transformOrigin: "120px 124px", animationDuration: "34s" }}>
        {letters.map((ch, i) => {
          const a = (i / letters.length) * Math.PI * 2 - Math.PI / 2;
          const x = Math.round(120 + Math.cos(a) * 100);
          const y = Math.round(124 + Math.sin(a) * 100);
          return (
            <g
              key={i}
              className="art-spin-reverse"
              style={{ transformOrigin: `${x}px ${y}px`, animationDuration: "34s" }}
            >
              <LetterTile
                id={id}
                x={x}
                y={y}
                letter={ch}
                tone={i % 3 === 2 ? "gold" : "orange"}
                size={28}
                delay={i * 0.3}
              />
            </g>
          );
        })}
      </g>
    </ArtFrame>
  );
}

/** Kraliyet Yolculuğu: tepedeki masal kalesi, yıldızlar ve ışıltılar. */
export function StoryArt() {
  const id = useSvgId();
  const tower = (x: number, top: number, w: number, base: number, roof: number) => (
    <g key={`${x}-${top}`}>
      <rect
        x={x - w / 2}
        y={top}
        width={w}
        height={base - top}
        fill={`url(#${id}-wall)`}
        stroke="#6B3F0E"
        strokeWidth="1"
      />
      <rect
        x={x - w / 2 - 2}
        y={top - 3}
        width={w + 4}
        height="6"
        rx="1.5"
        fill="#FFE29B"
        stroke="#8A5310"
        strokeWidth="0.8"
      />
      <path
        d={`M${x - w / 2 - 4} ${top - 3}L${x} ${top - roof}L${x + w / 2 + 4} ${top - 3}Z`}
        fill={`url(#${id}-roof)`}
        stroke="#FFD98A"
        strokeWidth="1"
      />
      <rect x={x - 3} y={top + 10} width="6" height="11" rx="3" fill="#FFF6CF" />
      <circle cx={x} cy={top + 15} r="11" fill="#FFE08A" opacity="0.22" />
    </g>
  );
  return (
    <ArtFrame glow="rgba(245,176,39,0.36)">
      <defs>
        <linearGradient id={`${id}-wall`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE9B0" />
          <stop offset="45%" stopColor="#E9A52B" />
          <stop offset="100%" stopColor="#8A5310" />
        </linearGradient>
        <linearGradient id={`${id}-roof`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C3AEFF" />
          <stop offset="100%" stopColor="#55409A" />
        </linearGradient>
        <linearGradient id={`${id}-hill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6B4720" />
          <stop offset="100%" stopColor="#2A1C1C" />
        </linearGradient>
        <radialGradient id={`${id}-moon`}>
          <stop offset="0%" stopColor="#FFF3C9" stopOpacity="0.85" />
          <stop offset="55%" stopColor="#F5B027" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#F5B027" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="122" cy="92" r="88" fill={`url(#${id}-moon)`} />
      <circle cx="122" cy="92" r="52" fill="#FFE9B0" opacity="0.2" />

      <path
        d="M18 214C40 176 78 164 120 162C166 164 204 178 224 214Z"
        fill={`url(#${id}-hill)`}
        stroke="#A8742A"
        strokeOpacity="0.6"
      />
      {tower(64, 124, 22, 182, 32)}
      {tower(178, 124, 22, 182, 32)}
      {tower(92, 92, 22, 178, 38)}
      {tower(150, 92, 22, 178, 38)}
      {tower(121, 60, 28, 178, 42)}
      <path
        d="M56 182V142H62V136H70V142H78V136H86V142H94V136H102V142H140V136H148V142H156V136H164V142H172V136H180V142H186V182Z"
        fill={`url(#${id}-wall)`}
        stroke="#6B3F0E"
      />
      <path
        d="M108 182V160A13 13 0 0 1 134 160V182Z"
        fill="#2A1712"
        stroke="#FFE29B"
        strokeWidth="2"
      />
      <path d="M113 182V162A8 8 0 0 1 129 162V182Z" fill="#FFCF6B" opacity="0.65" />
      {[74, 88, 154, 168].map((x) => (
        <rect key={x} x={x - 2.5} y="152" width="5" height="10" rx="2.5" fill="#FFF6CF" />
      ))}
      <line x1="121" y1="18" x2="121" y2="4" stroke="#FFE7A6" strokeWidth="1.6" />
      <path d="M121 4L138 9L121 14Z" fill="#F5B027" />
      {/* Kapıya kıvrılan yol */}
      <path
        d="M121 182C116 196 150 198 138 214H96C104 200 112 194 110 182Z"
        fill="#F5C767"
        opacity="0.75"
      />

      <Spark x={34} y={62} r={11} color="#FFE7A6" />
      <Spark x={206} y={48} r={13} color="#FFE7A6" delay={0.5} />
      <Spark x={214} y={112} r={7} color="#D7CBFF" delay={1} />
      <Spark x={24} y={118} r={7} color="#D7CBFF" delay={1.4} />
      <Spark x={66} y={26} r={8} color="#FFF3CF" delay={0.8} />
      <Spark x={172} y={18} r={7} color="#FFF3CF" delay={1.7} />
      <LetterTile id={id} x={30} y={176} letter="T" tone="gold" size={30} rotate={-14} />
      <LetterTile
        id={id}
        x={212}
        y={174}
        letter="A"
        tone="gold"
        size={30}
        rotate={12}
        delay={0.7}
      />
      <LetterTile
        id={id}
        x={186}
        y={212}
        letter="Ç"
        tone="lilac"
        size={26}
        rotate={-8}
        delay={1.3}
      />
    </ArtFrame>
  );
}

/** Günlük Kelime: çevresinde harf taşları uçuşan takvim. */
export function DailyArt() {
  const id = useSvgId();
  return (
    <ArtFrame glow="rgba(45,212,191,0.36)">
      <defs>
        <linearGradient id={`${id}-page`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1F5C60" />
          <stop offset="100%" stopColor="#0C2C33" />
        </linearGradient>
        <linearGradient id={`${id}-head`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#9DF6EA" />
          <stop offset="100%" stopColor="#1FAE9E" />
        </linearGradient>
      </defs>
      <ellipse cx="122" cy="204" rx="66" ry="9" fill="#021314" opacity="0.55" />
      <g transform="rotate(-6 120 124)">
        <rect x="60" y="66" width="124" height="130" rx="20" fill="#062327" />
        <rect
          x="58"
          y="58"
          width="124"
          height="130"
          rx="20"
          fill={`url(#${id}-page)`}
          stroke="#7FF0E2"
          strokeWidth="2"
        />
        <path
          d="M58 92V78A20 20 0 0 1 78 58H162A20 20 0 0 1 182 78V92Z"
          fill={`url(#${id}-head)`}
        />
        {[88, 152].map((x) => (
          <rect
            key={x}
            x={x - 5}
            y="46"
            width="10"
            height="26"
            rx="5"
            fill="#E9FFFC"
            stroke="#0E5E57"
            strokeWidth="1.4"
          />
        ))}
        {[0, 1, 2].map((row) =>
          [0, 1, 2, 3].map((col) => {
            const today = row === 1 && col === 2;
            return today ? null : (
              <rect
                key={`${row}-${col}`}
                x={72 + col * 25}
                y={104 + row * 26}
                width="19"
                height="19"
                rx="6"
                fill="#8FF3E6"
                opacity={row === 0 || (row === 1 && col < 2) ? 0.5 : 0.16}
              />
            );
          }),
        )}
        <circle cx="131" cy="140" r="24" fill="#F5B027" opacity="0.25" />
        <rect
          x="115"
          y="124"
          width="32"
          height="32"
          rx="10"
          fill="#F5B027"
          stroke="#FFF0C2"
          strokeWidth="1.6"
        />
        <path
          d="M131 130L134.2 136.8L141.6 137.6L136.1 142.6L137.7 150L131 146.2L124.3 150L125.9 142.6L120.4 137.6L127.8 136.8Z"
          fill="#2B1A08"
        />
      </g>
      <path
        d="M30 150C10 96 60 24 126 24"
        fill="none"
        stroke="#7FF0E2"
        strokeOpacity="0.4"
        strokeWidth="1.4"
        strokeDasharray="3 7"
      />
      <path
        d="M214 92C232 146 190 214 122 222"
        fill="none"
        stroke="#7FF0E2"
        strokeOpacity="0.4"
        strokeWidth="1.4"
        strokeDasharray="3 7"
      />
      <LetterTile id={id} x={36} y={70} letter="G" tone="teal" size={36} rotate={-16} />
      <LetterTile id={id} x={204} y={62} letter="Ü" tone="gold" size={34} rotate={14} delay={0.6} />
      <LetterTile
        id={id}
        x={28}
        y={158}
        letter="N"
        tone="ivory"
        size={32}
        rotate={10}
        delay={1.1}
      />
      <LetterTile
        id={id}
        x={212}
        y={150}
        letter="L"
        tone="teal"
        size={34}
        rotate={-12}
        delay={1.6}
      />
      <LetterTile
        id={id}
        x={186}
        y={206}
        letter="K"
        tone="lilac"
        size={30}
        rotate={8}
        delay={0.3}
      />
      <Spark x={120} y={22} r={8} color="#D6FFF9" />
      <Spark x={62} y={206} r={7} color="#D6FFF9" delay={0.9} />
      <Spark x={228} y={104} r={6} color="#FFE7A6" delay={1.4} />
    </ArtFrame>
  );
}

/** Arkadaşla Oyna: çapraz duran parlak kılıçlar ve harf taşları. */
export function DuelArt() {
  const id = useSvgId();
  const sword = (
    <g>
      <path
        d="M-7 34V-74L0 -92L7 -74V34Z"
        fill={`url(#${id}-blade)`}
        stroke="#F3EDFF"
        strokeWidth="1.2"
      />
      <path d="M0 -86V34" stroke="#7A5FD0" strokeOpacity="0.6" strokeWidth="1.6" />
      <path
        d="M-27 34C-20 28 20 28 27 34C24 43 10 41 0 41C-10 41 -24 43 -27 34Z"
        fill={`url(#${id}-hilt)`}
        stroke="#FFF0C2"
        strokeWidth="1"
      />
      <rect
        x="-5"
        y="41"
        width="10"
        height="28"
        rx="4"
        fill="#4A2F7A"
        stroke="#C9A2FF"
        strokeWidth="1"
      />
      <path d="M-5 49H5M-5 56H5M-5 63H5" stroke="#C9A2FF" strokeWidth="1.2" />
      <circle cy="75" r="7.5" fill={`url(#${id}-hilt)`} stroke="#FFF0C2" strokeWidth="1" />
    </g>
  );
  return (
    <ArtFrame glow="rgba(178,110,240,0.4)">
      <defs>
        <linearGradient id={`${id}-blade`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#CDB9FF" />
          <stop offset="100%" stopColor="#8E6BE8" />
        </linearGradient>
        <linearGradient id={`${id}-hilt`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE7A6" />
          <stop offset="100%" stopColor="#C07B12" />
        </linearGradient>
        <radialGradient id={`${id}-clash`}>
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="30%" stopColor="#E9C6FF" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#B26EF0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle
        cx="120"
        cy="118"
        r="86"
        fill="none"
        stroke="#D7A8FF"
        strokeOpacity="0.3"
        strokeWidth="1.4"
        strokeDasharray="4 9"
      />
      {[-42, 42].map((r) => (
        <g key={r}>
          <path
            d="M0 40V-88"
            stroke="#C68BFF"
            strokeOpacity="0.28"
            strokeWidth="24"
            strokeLinecap="round"
            transform={`translate(120 128) rotate(${r})`}
          />
          <g transform={`translate(120 128) rotate(${r})`}>{sword}</g>
        </g>
      ))}
      <circle cx="120" cy="128" r="34" fill={`url(#${id}-clash)`} className="art-twinkle" />
      <Spark x={120} y={128} r={22} color="#FFFFFF" />
      <LetterTile id={id} x={120} y={36} letter="D" tone="lilac" size={36} rotate={-6} />
      <LetterTile
        id={id}
        x={28}
        y={120}
        letter="Ü"
        tone="gold"
        size={34}
        rotate={-14}
        delay={0.5}
      />
      <LetterTile id={id} x={212} y={116} letter="E" tone="ivory" size={34} rotate={12} delay={1} />
      <LetterTile
        id={id}
        x={120}
        y={212}
        letter="L"
        tone="lilac"
        size={34}
        rotate={7}
        delay={1.5}
      />
      <Spark x={64} y={26} r={8} color="#F0D9FF" delay={0.4} />
      <Spark x={222} y={190} r={7} color="#FFE7A6" delay={1.2} />
      <Spark x={18} y={188} r={7} color="#F0D9FF" delay={1.8} />
    </ArtFrame>
  );
}

/** Tek Kişilik: hedef tahtası, isabet eden ok ve harf taşları. */
export function SoloArt() {
  const id = useSvgId();
  return (
    <ArtFrame glow="rgba(126,215,166,0.32)">
      <defs>
        <linearGradient id={`${id}-ring`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C9F7DC" />
          <stop offset="100%" stopColor="#3E9A6C" />
        </linearGradient>
      </defs>
      <ellipse cx="118" cy="204" rx="58" ry="8" fill="#04120B" opacity="0.5" />
      <circle cx="116" cy="124" r="70" fill="#163327" stroke={`url(#${id}-ring)`} strokeWidth="6" />
      <circle cx="116" cy="124" r="48" fill="#24513D" stroke="#7ED7A6" strokeWidth="5" />
      <circle cx="116" cy="124" r="26" fill="#173828" stroke="#CFF7DF" strokeWidth="5" />
      <circle cx="116" cy="124" r="10" fill="#F5B027" stroke="#FFF0C2" strokeWidth="2" />
      <line
        x1="116"
        y1="124"
        x2="186"
        y2="54"
        stroke="#FFE7A6"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M176 64L180 38L200 22L202 40L220 42L204 62Z"
        fill="#A68DF0"
        stroke="#E0D4FF"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <LetterTile id={id} x={36} y={62} letter="T" tone="mint" size={36} rotate={-14} />
      <LetterTile
        id={id}
        x={24}
        y={168}
        letter="E"
        tone="ivory"
        size={32}
        rotate={10}
        delay={0.6}
      />
      <LetterTile
        id={id}
        x={206}
        y={168}
        letter="K"
        tone="gold"
        size={36}
        rotate={-10}
        delay={1.2}
      />
      <Spark x={112} y={24} r={8} color="#DFFFEC" />
      <Spark x={222} y={110} r={7} color="#FFE7A6" delay={0.8} />
      <Spark x={66} y={212} r={6} color="#DFFFEC" delay={1.5} />
    </ArtFrame>
  );
}
