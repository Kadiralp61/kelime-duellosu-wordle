type AmbientBackgroundProps = {
  variant?: "default" | "game";
};

function LetterTile({
  letter,
  className,
}: {
  letter: string;
  className?: string;
}) {
  return (
    <g className={className}>
      <rect
        x="1"
        y="1"
        width="46"
        height="46"
        rx="8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <text
        x="24"
        y="31"
        textAnchor="middle"
        fontSize="24"
        fontWeight="800"
        fontFamily="Nunito, ui-sans-serif, system-ui, sans-serif"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      >
        {letter}
      </text>
    </g>
  );
}

function Doodles() {
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 h-full w-full text-white opacity-[0.065] sm:opacity-[0.07] lg:opacity-[0.08]"
      viewBox="0 0 1440 900"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
    >
      {/* Sol üst: harf kareleri + parıltı */}
      <g transform="translate(70 110) rotate(-10)">
        <LetterTile letter="K" />
      </g>
      <g transform="translate(130 170) rotate(8)">
        <LetterTile letter="A" />
      </g>
      <g transform="translate(55 235) rotate(-4)" className="hidden sm:block">
        <LetterTile letter="L" />
      </g>
      <g transform="translate(150 70) rotate(18)">
        <path d="M10 0L12 8L20 10L12 12L10 20L8 12L0 10L8 8Z" stroke="currentColor" strokeWidth="1.5" />
      </g>

      {/* Sol orta: büyüteç */}
      <g transform="translate(95 430) rotate(-12)">
        <circle cx="28" cy="28" r="22" stroke="currentColor" strokeWidth="1.5" />
        <line x1="45" y1="45" x2="68" y2="68" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="18" y1="28" x2="38" y2="28" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        <line x1="28" y1="18" x2="28" y2="38" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      </g>

      {/* Sol alt: mini bulmaca ızgarası + harf */}
      <g transform="translate(85 700) rotate(6)" className="hidden sm:block">
        <rect x="0" y="0" width="42" height="42" rx="6" stroke="currentColor" strokeWidth="1.5" />
        <rect x="46" y="0" width="42" height="42" rx="6" stroke="currentColor" strokeWidth="1.5" />
        <rect x="0" y="46" width="42" height="42" rx="6" stroke="currentColor" strokeWidth="1.5" />
        <rect x="46" y="46" width="42" height="42" rx="6" stroke="currentColor" strokeWidth="1.5" />
        <line x1="92" y1="21" x2="134" y2="21" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="92" y1="67" x2="126" y2="67" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </g>
      <g transform="translate(170 640) rotate(-8)">
        <LetterTile letter="Ş" />
      </g>

      {/* Sağ üst: harfler + çapraz kılıçlar */}
      <g transform="translate(1230 90) rotate(12)">
        <LetterTile letter="Ü" />
      </g>
      <g transform="translate(1315 145) rotate(-6)" className="hidden lg:block">
        <LetterTile letter="E" />
      </g>
      <g transform="translate(1185 185) rotate(5)" className="hidden sm:block">
        <LetterTile letter="Ö" />
      </g>
      <g transform="translate(1325 300) rotate(15)" className="hidden lg:block">
        {/* Çapraz kılıçlar */}
        <path d="M10 10L70 70M70 10L10 70" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M10 18L18 10M62 10L70 18M10 62L18 70M62 70L70 62" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="40" cy="40" r="5" stroke="currentColor" strokeWidth="1.5" />
      </g>

      {/* Sağ orta: konuşma balonu + parıltı */}
      <g transform="translate(1260 470) rotate(-8)">
        <path
          d="M10 10H90C96 10 100 14 100 20V62C100 68 96 72 90 72H38L22 90V72H10C4 72 0 68 0 62V20C0 14 4 10 10 10Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <line x1="18" y1="30" x2="72" y2="30" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        <line x1="18" y1="44" x2="56" y2="44" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        <line x1="18" y1="58" x2="40" y2="58" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      </g>
      <g transform="translate(1210 430) rotate(-10)">
        <path d="M8 0L9.5 6.5L16 8L9.5 9.5L8 16L6.5 9.5L0 8L6.5 6.5Z" stroke="currentColor" strokeWidth="1.4" />
      </g>

      {/* Sağ alt: kalem + harf */}
      <g transform="translate(1245 700) rotate(-18)">
        <path
          d="M12 72L0 84L12 84L84 12L72 0L12 72Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <line x1="60" y1="12" x2="72" y2="24" stroke="currentColor" strokeWidth="1.5" />
        <line x1="12" y1="72" x2="24" y2="72" stroke="currentColor" strokeWidth="1.2" />
      </g>
      <g transform="translate(1140 760) rotate(10)" className="hidden sm:block">
        <LetterTile letter="Ç" />
      </g>

      {/* Üst orta-sağ (sadece geniş ekran): harfler */}
      <g transform="translate(980 70) rotate(-14)" className="hidden lg:block">
        <LetterTile letter="T" />
      </g>
      <g transform="translate(1050 115) rotate(9)" className="hidden lg:block">
        <LetterTile letter="R" />
      </g>

      {/* Alt orta-sol (sadece geniş ekran): parıltılar + harf */}
      <g transform="translate(360 760) rotate(6)" className="hidden lg:block">
        <LetterTile letter="A" />
      </g>
      <g transform="translate(430 820) rotate(-8)" className="hidden lg:block">
        <path d="M10 0L12 8L20 10L12 12L10 20L8 12L0 10L8 8Z" stroke="currentColor" strokeWidth="1.5" />
      </g>

      {/* Mobilde de görünen küçük sağ-kenar parıltısı */}
      <g transform="translate(1360 640) rotate(20)">
        <path d="M9 0L11 7L18 9L11 11L9 18L7 11L0 9L7 7Z" stroke="currentColor" strokeWidth="1.4" />
      </g>
      {/* Sol üst küçük çapraz (mobil sade) */}
      <g transform="translate(320 120) rotate(22)" className="hidden sm:block">
        <path d="M0 0L18 18M18 0L0 18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function AmbientBackground({ variant = "default" }: AmbientBackgroundProps) {
  const showDoodles = variant === "default";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Katman 1: noktalı ızgara */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(255,255,255,0.065) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      {/* Katman 2: köşe ışık geçişleri */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: [
            "radial-gradient(900px 560px at -8% 18%, rgba(166,141,240,0.15) 0%, rgba(166,141,240,0.0) 72%)",
            "radial-gradient(760px 520px at 10% 92%, rgba(166,141,240,0.11) 0%, rgba(166,141,240,0.0) 74%)",
            "radial-gradient(900px 560px at 108% 8%, rgba(245,176,39,0.13) 0%, rgba(245,176,39,0.0) 72%)",
          ].join(", "),
        }}
      />

      {/* Katman 3: ince çizgili doodle'lar (sadece varsayılan sayfalar) */}
      {showDoodles ? <Doodles /> : null}
    </div>
  );
}
