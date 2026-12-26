import type { CSSProperties, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export type ModeAccent = {
  /** Vurgu rengi, "r,g,b" biçiminde (parıltı ve kenarlıkta saydamlıkla kullanılır). */
  rgb: string;
  /** Rozet ve etiket yazı rengi. */
  soft: string;
  /** Kart zemininin koyu geçiş renkleri. */
  from: string;
  to: string;
};

export const MODE_ACCENTS = {
  marathon: { rgb: "255,138,48", soft: "#FFC48A", from: "#1D151B", to: "#4A2616" },
  story: { rgb: "245,176,39", soft: "#FFD98A", from: "#1B161C", to: "#43301A" },
  daily: { rgb: "45,212,191", soft: "#8FF3E6", from: "#121A22", to: "#0F3D42" },
  duel: { rgb: "184,120,245", soft: "#DDBBFF", from: "#1B1526", to: "#3E2660" },
  solo: { rgb: "126,215,166", soft: "#B4F0CE", from: "#151C1E", to: "#1F4436" },
} satisfies Record<string, ModeAccent>;

/** Karuselin beklediği boyut/snap sınıfları burada sabittir; yalnızca görünüm değişir. */
const CARD_BOX =
  "snap-start shrink-0 w-[84%] sm:w-[68%] lg:w-[calc(50%-0.75rem)] rounded-[24px] p-5 sm:p-6 min-h-[360px] sm:min-h-[380px] relative overflow-hidden";

export function ModeCard({
  tour,
  accent,
  badgeIcon: BadgeIcon,
  badge,
  title,
  desc,
  pills = [],
  art,
  children,
}: {
  tour: string;
  accent: ModeAccent;
  badgeIcon: LucideIcon;
  badge: string;
  title: string;
  desc: string;
  pills?: Array<{ icon: LucideIcon; text: string }>;
  art: ReactNode;
  children: ReactNode;
}) {
  const a = (alpha: number) => `rgba(${accent.rgb},${alpha})`;
  const style: CSSProperties = {
    border: `1px solid ${a(0.5)}`,
    background: [
      `radial-gradient(circle at 82% 42%, ${a(0.26)} 0%, transparent 52%)`,
      `radial-gradient(circle at 0% 100%, ${a(0.12)} 0%, transparent 45%)`,
      `linear-gradient(135deg, ${accent.from} 0%, #211B29 42%, ${accent.to} 100%)`,
    ].join(", "),
    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.08), inset 0 0 34px ${a(0.1)}, 0 0 16px ${a(0.16)}`,
  };

  return (
    <article data-tour={tour} className={CARD_BOX} style={style}>
      <div className="relative flex h-full flex-col sm:flex-row sm:items-stretch gap-4 sm:gap-5">
        <div className="flex-1 flex flex-col min-w-0">
          <p
            className="inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-[0.12em]"
            style={{ color: accent.soft, borderColor: a(0.4), backgroundColor: a(0.13) }}
          >
            <BadgeIcon className="h-3.5 w-3.5 shrink-0" />
            {badge}
          </p>
          <h3
            className="mt-3 text-3xl sm:text-4xl font-extrabold text-white leading-tight"
            style={{ textShadow: `0 2px 22px ${a(0.4)}` }}
          >
            {title}
          </h3>
          <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-[#DAD4E3] max-w-[280px]">
            {desc}
          </p>
          {pills.length > 0 && (
            <div className="mt-3.5 flex flex-wrap gap-2 text-[11px] font-bold">
              {pills.map(({ icon: Icon, text }) => (
                <span
                  key={text}
                  className="inline-flex items-center gap-1.5 rounded-full border bg-black/25 px-2.5 py-1 text-[#F3EEDF]"
                  style={{ borderColor: a(0.28) }}
                >
                  <Icon className="h-3.5 w-3.5" style={{ color: accent.soft }} />
                  {text}
                </span>
              ))}
            </div>
          )}
          <div className="flex-1 flex items-center justify-center py-2 sm:hidden">{art}</div>
          <div className="mt-auto pt-2 sm:pt-5">{children}</div>
        </div>
        <div className="hidden sm:flex sm:w-[200px] lg:w-[220px] items-center justify-center py-1 shrink-0">
          {art}
        </div>
      </div>
    </article>
  );
}

/** Karttaki ana buton: vurgu renginin sıcak geçişi ve koyu, okunaklı yazı. */
export function modeActionStyle(accent: ModeAccent): CSSProperties {
  return {
    backgroundImage: `linear-gradient(180deg, ${accent.soft} 0%, rgb(${accent.rgb}) 70%)`,
    boxShadow: `0 10px 26px rgba(${accent.rgb},0.32), inset 0 1px 0 rgba(255,255,255,0.5)`,
  };
}

export const MODE_ACTION_CLASS =
  "inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-extrabold text-[#18141E] transition hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none";
