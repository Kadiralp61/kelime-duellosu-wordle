import { useRef, useState } from "react";
import {
  Check,
  Coins,
  Copy,
  Flame,
  Hourglass,
  PartyPopper,
  Share2,
  Shield,
  Sprout,
} from "lucide-react";
import type { DailyStats } from "@/lib/daily";
import { BRAND, siteUrl } from "@/config/brand";
import { canFlyGold, flyGoldToWallet } from "@/lib/gold-flight";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  stats: DailyStats;
  isWin: boolean;
  targetWord: string | null;
  goldEarned?: number;
  /** Altın bakiyeye ulaştığında (veya uçuş yapılmadan kapanınca) bir kez çağrılır. */
  onGoldLanded?: () => void;
  shieldUsed?: boolean;
  signedIn?: boolean;
}

const FADE_MS = 220;

export function DailyStatsModal({
  isOpen,
  onClose,
  stats,
  isWin,
  targetWord,
  goldEarned = 0,
  onGoldLanded,
  shieldUsed = false,
  signedIn = false,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [phase, setPhase] = useState<"open" | "flying" | "fading">("open");
  const coinRef = useRef<HTMLSpanElement | null>(null);
  const flownRef = useRef(false);

  if (!isOpen) return null;

  const winRate = stats.games > 0 ? Math.round((stats.wins / stats.games) * 100) : 0;

  const shareText =
    `👑 ${BRAND.name} - Günlük Mod\n` +
    `🔥 Seri: ${stats.currentStreak} gün\n` +
    `✅ ${stats.wins}/${stats.games} · %${winRate}\n\n` +
    `Sen de deneyebilir misin? 👇\n${siteUrl("/daily")}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* pano erişimi yoksa yoksay */
    }
  }

  async function handleShare() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: BRAND.name, text: shareText });
      } catch (err) {
        if ((err as Error).name !== "AbortError") console.error(err);
      }
    } else {
      void handleCopy();
    }
  }

  async function handleClose() {
    if (phase !== "open") return;
    const amount = signedIn && !flownRef.current ? goldEarned : 0;
    if (amount > 0) flownRef.current = true;
    if (!canFlyGold(amount)) {
      if (amount > 0) onGoldLanded?.();
      onClose();
      return;
    }
    setPhase("flying");
    await flyGoldToWallet(coinRef.current, amount);
    onGoldLanded?.();
    setPhase("fading");
    await new Promise((r) => setTimeout(r, FADE_MS));
    setPhase("open");
    onClose();
  }

  const statBox = "rounded-xl border border-white/10 bg-[#18141E]/80 px-1 py-2.5";
  const statLabel = "mt-0.5 text-[10px] font-semibold uppercase text-[#9E98A8]";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Günlük Mod sonucu"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-colors duration-300 ${
        phase === "open" ? "bg-[#0C0912]/75 backdrop-blur-[2px]" : "bg-[#0C0912]/25"
      }`}
    >
      <div
        className={`relative max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto rounded-2xl border border-[#F5B027]/35 bg-[linear-gradient(170deg,#302A3D_0%,#25202E_45%,#18141E_100%)] p-5 text-center text-white shadow-[0_24px_70px_rgba(0,0,0,0.65),0_0_40px_rgba(166,141,240,0.16)] transition duration-200 sm:p-6 ${
          phase === "fading" ? "scale-95 opacity-0" : "scale-100 opacity-100"
        }`}
      >
        <h2 className="mb-1 flex items-center justify-center gap-2 text-2xl font-extrabold">
          {isWin ? (
            <PartyPopper className="h-6 w-6 text-[#F5B027]" />
          ) : (
            <Sprout className="h-6 w-6 text-[#A68DF0]" />
          )}
          {isWin ? "TEBRİKLER!" : "SAĞLIK OLSUN!"}
        </h2>
        <p className="text-sm text-[#B8B1C6]">
          {isWin ? "Günün kelimesini bildin!" : `Günün kelimesi: ${targetWord ?? "?????"}`}
        </p>

        <div className="my-5 grid grid-cols-4 gap-2">
          <div className={statBox}>
            <div className="text-xl font-bold">{stats.games}</div>
            <div className={statLabel}>Oyun</div>
          </div>
          <div className={statBox}>
            <div className="text-xl font-bold">%{winRate}</div>
            <div className={statLabel}>Kazanma</div>
          </div>
          <div className="rounded-xl border border-[#F5B027]/70 bg-[#F5B027]/10 px-1 py-2.5 shadow-[0_0_18px_rgba(245,176,39,0.28)]">
            <div className="flex items-center justify-center gap-1 text-xl font-bold text-[#F5B027] [text-shadow:0_0_12px_rgba(245,176,39,0.55)]">
              <Flame className="h-4.5 w-4.5" />
              {stats.currentStreak}
            </div>
            <div className={statLabel}>Seri</div>
          </div>
          <div className={statBox}>
            <div className="text-xl font-bold">{stats.maxStreak}</div>
            <div className={statLabel}>En İyi</div>
          </div>
        </div>

        {signedIn && (goldEarned > 0 || shieldUsed) && (
          <div className="mb-3 space-y-1 rounded-xl border border-[#F5B027]/25 bg-[#18141E]/80 px-3 py-2.5 text-sm font-semibold">
            {goldEarned > 0 && (
              <p className="flex items-center justify-center gap-1.5 text-[#F5B027]">
                <span ref={coinRef} className={phase === "open" ? "" : "invisible"}>
                  <Coins className="h-4.5 w-4.5" />
                </span>
                +{goldEarned} altın kazandın!
              </p>
            )}
            {shieldUsed && (
              <p className="flex items-center justify-center gap-1.5 text-xs text-[#CBB7FF]">
                <Shield className="h-4 w-4" />
                Seri kalkanı kullanıldı: serin korundu.
              </p>
            )}
          </div>
        )}

        <p className="mb-5 flex items-center justify-center gap-1.5 rounded-xl border border-[#A68DF0]/35 bg-[#A68DF0]/12 px-3 py-2.5 text-xs font-semibold text-[#DDD0FF]">
          <Hourglass className="h-3.5 w-3.5 shrink-0 text-[#F5B027]" />
          Yeni kelime yarın 00:00'da açılacak!
        </p>

        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <button
              onClick={handleShare}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[linear-gradient(180deg,#FFD36A_0%,#F5B027_60%,#E09A15_100%)] px-3 py-3 text-sm font-extrabold text-[#18141E] shadow-[0_8px_24px_rgba(245,176,39,0.32)] transition hover:brightness-110"
            >
              <Share2 className="h-4 w-4" />
              Paylaş
            </button>
            <button
              onClick={handleCopy}
              className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition ${
                copied
                  ? "border-[#F5B027]/60 bg-[#F5B027]/15 text-[#FFE29B]"
                  : "border-[#A68DF0]/35 bg-[#25202E] text-[#E8E2F2] hover:bg-[#332B3F]"
              }`}
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Kopyalandı!" : "Kopyala"}
            </button>
          </div>
          <button
            onClick={() => void handleClose()}
            disabled={phase !== "open"}
            className="w-full rounded-xl border border-white/12 bg-[#25202E] px-4 py-2.5 text-sm font-bold text-[#D7D2E2] transition hover:bg-[#332B3F] hover:text-white"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}
