import { Check } from "lucide-react";
import { AVATARS, normalizeAvatarSrc, type AvatarDef } from "@/config/avatars";

type Props = {
  currentAvatarUrl: string | null;
  ownedAvatarIds: string[];
  onSelect: (avatar: AvatarDef) => void;
  busyId?: string | null;
  size?: "sm" | "md";
};

export function AvatarPicker({ currentAvatarUrl, ownedAvatarIds, onSelect, busyId, size = "md" }: Props) {
  const owned = new Set(ownedAvatarIds);
  const visible = AVATARS.filter((a) => a.price === 0 || owned.has(a.id));
  const dim = size === "sm" ? "h-12 w-12" : "h-14 w-14";
  const currentSrc = normalizeAvatarSrc(currentAvatarUrl);

  return (
    <div className="flex flex-wrap gap-2">
      {visible.map((a) => {
        const equipped = currentSrc === normalizeAvatarSrc(a.src);
        const isBusy = busyId === a.id;
        return (
          <button
            key={a.id}
            type="button"
            onClick={() => onSelect(a)}
            disabled={isBusy}
            title={equipped ? `${a.name} (takılı)` : a.name}
            className={`relative ${dim} rounded-2xl border overflow-hidden transition focus:outline-none focus:ring-2 focus:ring-[#F5B027]/40 ${
              equipped
                ? "border-[#F5B027] ring-2 ring-[#F5B027]/35"
                : "border-white/10 hover:border-white/25"
            } ${isBusy ? "opacity-60 cursor-wait" : "cursor-pointer"}`}
          >
            <img src={a.src} alt={a.name} className="h-full w-full object-cover" loading="lazy" />
            {equipped && (
              <span className="absolute bottom-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#F5B027] text-[#18141E]">
                <Check className="h-2.5 w-2.5" strokeWidth={3} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
