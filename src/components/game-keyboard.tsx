import { Delete } from "lucide-react";
import type { LetterResult } from "@/lib/game";

/** Türkçe Q klavye dizilimi (Tekli Mod standardı). */
const ROW1 = "ERTYUIOPĞÜ".split("");
const ROW2 = "ASDFGHJKLŞİ".split("");
const ROW3 = "ZCVBNMÖÇ".split("");

/**
 * Tüm kelime oyunlarında ortak kullanılan klavye. Genişliği oyun tahtasından
 * bağımsızdır (en çok 640px); tuş yüksekliği `game-fit` ölçülerinden gelir.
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
      className={`keyboard shrink-0 ${className}`}
      // Fareyle basılan tuş odağı almasın; yoksa fiziksel Enter o tuşu bir kez daha tetikler.
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="keyboard-row">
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
      <div className="keyboard-row">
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
      <div className="keyboard-row">
        <button
          type="button"
          className={`key key-wide ${disabled ? "opacity-60" : ""}`}
          onClick={() => onKey("BACK")}
          disabled={disabled}
          aria-label="Sil"
        >
          <Delete className="h-5 w-5" />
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
