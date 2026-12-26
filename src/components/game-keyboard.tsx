import type { LetterResult } from "@/lib/game";

/** Türkçe Q klavye dizilimi (Tekli Mod standardı). */
const ROW1 = "ERTYUIOPĞÜ".split("");
const ROW2 = "ASDFGHJKLŞİ".split("");
const ROW3 = "ZCVBNMÖÇ".split("");

/**
 * Tüm kelime oyunlarında ortak kullanılan tam genişlikli klavye.
 * Alt satır: solda Silme (BACK), sağda ENTER; her iki tuş sabit orantılı genişlikte.
 */
export function GameKeyboard({
  onKey,
  keyState,
  disabled = false,
  className = "",
}: {
  onKey: (k: string) => void;
  keyState: Record<string, LetterResult>;
  disabled?: boolean;
  className?: string;
}) {
  function keyClass(k: string) {
    const s = keyState[k];
    return `key ${s ? `key-${s}` : ""}${disabled ? " opacity-60" : ""}`;
  }

  return (
    <div
      className={`w-full max-w-2xl mx-auto flex flex-col items-stretch gap-1.5 select-none px-1 ${className}`}
      // Fareyle basılan tuş odağı almasın; yoksa fiziksel Enter o tuşu bir kez daha tetikler.
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="flex gap-1 justify-center">
        {ROW1.map((k) => (
          <button
            key={k}
            type="button"
            className={keyClass(k)}
            onClick={() => onKey(k)}
            disabled={disabled}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="flex gap-1 justify-center">
        {ROW2.map((k) => (
          <button
            key={k}
            type="button"
            className={keyClass(k)}
            onClick={() => onKey(k)}
            disabled={disabled}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="flex gap-1 justify-center">
        <button
          type="button"
          className={`key key-wide ${disabled ? "opacity-60" : ""}`}
          onClick={() => onKey("BACK")}
          disabled={disabled}
          aria-label="Sil"
        >
          ⌫
        </button>
        {ROW3.map((k) => (
          <button
            key={k}
            type="button"
            className={keyClass(k)}
            onClick={() => onKey(k)}
            disabled={disabled}
          >
            {k}
          </button>
        ))}
        <button
          type="button"
          className={`key key-wide ${disabled ? "opacity-60" : ""}`}
          onClick={() => onKey("ENTER")}
          disabled={disabled}
        >
          ENTER
        </button>
      </div>
    </div>
  );
}
