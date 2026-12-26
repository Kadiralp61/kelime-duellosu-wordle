import { avatarFrameClass, levelFromXp } from "@/lib/xp";

type Props = {
  src?: string | null;
  alt?: string;
  name: string;
  level?: number | null;
  xp?: number | null;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
  showLevel?: boolean;
};

const sizeClasses = {
  xs: "h-7 w-7 text-[10px]",
  sm: "h-8 w-8 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-20 w-20 text-3xl",
};

export function AvatarFrame({
  src,
  alt,
  name,
  level,
  xp,
  size = "sm",
  className = "",
  showLevel = false,
}: Props) {
  const resolvedLevel = level ?? (typeof xp === "number" ? levelFromXp(xp) : 1);
  const frame = avatarFrameClass(resolvedLevel);
  const initial = (name.trim()[0] || "?").toLocaleUpperCase("tr-TR");

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${sizeClasses[size]} rounded-full overflow-hidden border-2 bg-[#25202E] flex items-center justify-center ${frame}`}
        title={`Seviye ${resolvedLevel}`}
      >
        {src ? (
          <img src={src} alt={alt ?? name} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <span className="font-black text-[#18141E] bg-gradient-to-br from-[#F5B027] to-[#A68DF0] w-full h-full flex items-center justify-center">
            {initial}
          </span>
        )}
      </div>
      {showLevel && (
        <span className="absolute -bottom-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#18141E] border border-[#F5B027]/60 text-[9px] font-extrabold text-[#F5B027] flex items-center justify-center leading-none">
          {resolvedLevel}
        </span>
      )}
    </div>
  );
}
