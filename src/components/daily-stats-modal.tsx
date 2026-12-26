import { useState } from "react";
import type { DailyStats } from "@/lib/daily";
import { BRAND, siteUrl } from "@/config/brand";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  stats: DailyStats;
  isWin: boolean;
  targetWord: string | null;
  goldEarned?: number;
  shieldUsed?: boolean;
  signedIn?: boolean;
}

export function DailyStatsModal({
  isOpen,
  onClose,
  stats,
  isWin,
  targetWord,
  goldEarned = 0,
  shieldUsed = false,
  signedIn = false,
}: Props) {
  const [copied, setCopied] = useState(false);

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

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50 animate-fade-in">
      <div className="bg-[#25202E] border border-[#2DD4BF]/25 rounded-2xl p-6 max-w-sm w-full text-center text-white shadow-2xl relative">
        <h2 className="text-2xl font-extrabold mb-1">
          {isWin ? "🎉 TEBRİKLER!" : "😔 SAĞLIK OLSUN!"}
        </h2>
        <p className="text-sm text-slate-400 mb-4">
          {isWin ? "Günün kelimesini bildin!" : `Günün kelimesi: ${targetWord ?? "?????"}`}
        </p>

        <div className="grid grid-cols-4 gap-2 my-6">
          <div className="bg-[#18141E]/70 border border-white/5 p-2 rounded-lg">
            <div className="text-xl font-bold">{stats.games}</div>
            <div className="text-[10px] text-slate-400 uppercase">Oyun</div>
          </div>
          <div className="bg-slate-800 p-2 rounded-lg">
            <div className="text-xl font-bold">%{winRate}</div>
            <div className="text-[10px] text-slate-400 uppercase">Kazanma</div>
          </div>
          <div className="bg-[#18141E]/70 p-2 rounded-lg border border-[#2DD4BF]/40">
            <div className="text-xl font-bold text-[#2DD4BF]">🔥 {stats.currentStreak}</div>
            <div className="text-[10px] text-slate-400 uppercase">Seri</div>
          </div>
          <div className="bg-slate-800 p-2 rounded-lg">
            <div className="text-xl font-bold">{stats.maxStreak}</div>
            <div className="text-[10px] text-slate-400 uppercase">En İyi</div>
          </div>
        </div>

        {signedIn && (goldEarned > 0 || shieldUsed) && (
          <div className="mb-4 rounded-xl bg-[#18141E]/70 border border-white/5 px-3 py-2 text-xs text-[#D7F3EE]">
            {goldEarned > 0 && (
              <p className="font-semibold text-[#F5B027]">🪙 +{goldEarned} altın kazandın!</p>
            )}
            {shieldUsed && (
              <p className="text-sky-300">🛡️ Seri kalkanı kullanıldı: serin korundu.</p>
            )}
          </div>
        )}

        <p className="text-xs text-[#9BCFCC] bg-[#133C42]/60 border border-[#2DD4BF]/15 py-2 px-3 rounded-lg mb-6">
          ⏳ Yeni kelime yarın 00:00'da açılacak!
        </p>

        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <button
              onClick={handleShare}
              className="flex-1 bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#081C1E] font-extrabold py-3 px-3 rounded-xl transition text-sm flex items-center justify-center gap-1"
            >
              Paylaş 🚀
            </button>
            <button
              onClick={handleCopy}
              className={`font-bold py-3 px-4 rounded-xl transition-all duration-200 text-sm border ${
                copied
                  ? "bg-emerald-900/60 border-emerald-500 text-emerald-300 scale-95"
                  : "bg-[#18141E]/70 hover:bg-white/10 border-white/10 text-[#D7F3EE]"
              }`}
            >
              {copied ? "Kopyalandı! 📋" : "Kopyala 📋"}
            </button>
          </div>
          <button
            onClick={onClose}
            className="w-full bg-white/5 hover:bg-white/10 font-bold py-2.5 px-4 rounded-xl transition text-[#9BCFCC] text-sm"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}
