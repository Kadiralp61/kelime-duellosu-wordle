import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Coins, Shield, Store, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { buyStreakShield, getMyWallet, type WalletPayload } from "@/lib/wallet.functions";
import { buyAvatar, equipAvatar, getMyAvatarState, type AvatarState } from "@/lib/avatar.functions";
import { AVATARS, normalizeAvatarSrc } from "@/config/avatars";
import { describeError } from "@/lib/messages";
import { playUiSound } from "@/lib/ui-sound";
import { pageTitle, BRAND, canonicalLink } from "@/config/brand";

export const Route = createFileRoute("/magaza")({
  head: () => ({
    meta: [
      { title: pageTitle("Mağaza") },
      {
        name: "description",
        content: `${BRAND.name} mağazası: altınlarınla seri kalkanı ve avatar aç, serini koru.`,
      },
      { property: "og:title", content: pageTitle("Mağaza") },
      { name: "robots", content: "noindex" },
    ],
    links: [canonicalLink("/magaza")],
  }),
  component: ShopPage,
});

const REASON_LABELS: Record<string, string> = {
  welcome: "Hoş geldin hediyesi",
  "daily:win": "Günlük mod galibiyeti",
  "daily:loss": "Günlük mod tamamlama",
  "daily:shield_used": "Seri kalkanı kullanıldı",
  "duel:result": "Düello sonucu",
  "weekly:daily": "Haftalık günlük ödülü",
  "weekly:duel": "Haftalık düello ödülü",
  "shop:streak_shield": "Seri kalkanı alımı",
  "shop:avatar": "Avatar alımı",
  "marathon:run": "Maraton ödülü",
};

function reasonLabel(reason: string): string {
  return REASON_LABELS[reason] ?? reason;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "2-digit" });
}

function IconBadge({
  icon: Icon,
  iconClass,
  badgeClass,
  className = "h-9 w-9",
}: {
  icon: LucideIcon;
  iconClass: string;
  badgeClass: string;
  className?: string;
}) {
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-2xl ${className} ${badgeClass}`}>
      <Icon className={iconClass} />
    </span>
  );
}

function ShopPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [data, setData] = useState<WalletPayload | null>(null);
  const [avatarState, setAvatarState] = useState<AvatarState | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [avatarBusyId, setAvatarBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: "error" | "success"; text: string } | null>(null);

  const fetchWallet = useServerFn(getMyWallet);
  const buyShield = useServerFn(buyStreakShield);
  const fetchAvatarState = useServerFn(getMyAvatarState);
  const doBuyAvatar = useServerFn(buyAvatar);
  const doEquipAvatar = useServerFn(equipAvatar);

  useEffect(() => {
    let mounted = true;
    void supabase.auth.getSession().then(({ data: session }) => {
      if (!mounted) return;
      setUserId(session.session?.user.id ?? null);
      setSessionLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setUserId(session?.user.id ?? null);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const [payload, avatars] = await Promise.all([fetchWallet(), fetchAvatarState()]);
      setData(payload);
      setAvatarState(avatars);
    } catch (e) {
      setMsg({ type: "error", text: describeError(e, "Cüzdan yüklenemedi.") });
    } finally {
      setLoading(false);
    }
  }, [fetchAvatarState, fetchWallet, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleBuy() {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      await buyShield();
      await load();
      setMsg({ type: "success", text: "Seri kalkanı alındı!" });
      playUiSound("confirm");
    } catch (e) {
      setMsg({ type: "error", text: describeError(e, "Satın alma tamamlanamadı.") });
    } finally {
      setBusy(false);
    }
  }

  async function handleAvatarAction(avatarId: string, src: string, price: number) {
    if (avatarBusyId) return;
    const owned = avatarState?.ownedAvatarIds.includes(avatarId) ?? false;
    const equipped = avatarState?.currentAvatarUrl === src;
    setAvatarBusyId(avatarId);
    setMsg(null);
    try {
      if (equipped) return;
      if (price > 0 && !owned) {
        const res = await doBuyAvatar({ data: { avatarId } });
        setData((prev) => (prev ? { ...prev, wallet: { gold: res.gold, shields: res.shields } } : prev));
        setAvatarState((prev) => ({
          currentAvatarUrl: res.avatarUrl,
          ownedAvatarIds: Array.from(new Set([...(prev?.ownedAvatarIds ?? []), avatarId])),
        }));
        setMsg({ type: "success", text: "Avatar açıldı ve takıldı." });
        playUiSound("confirm");
        return;
      }
      await doEquipAvatar({ data: { avatarId } });
      setAvatarState((prev) => ({ currentAvatarUrl: src, ownedAvatarIds: prev?.ownedAvatarIds ?? [] }));
      setMsg({ type: "success", text: "Avatar takıldı." });
      playUiSound("confirm");
    } catch (e) {
      setMsg({ type: "error", text: describeError(e, "Avatar işlemi tamamlanamadı.") });
    } finally {
      setAvatarBusyId(null);
    }
  }

  if (sessionLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center text-muted-foreground">
        Yükleniyor...
      </main>
    );
  }

  if (!userId) {
    return (
      <main className="min-h-screen px-4 py-10 pt-20 sm:pt-24">
        <div className="mx-auto max-w-md card-soft p-8 text-center">
          <h1 className="inline-flex items-center justify-center gap-2 text-2xl font-bold mb-2">
            <IconBadge
              icon={Store}
              iconClass="h-5 w-5 text-[#F5B027]!"
              badgeClass="border border-[#F5B027]/30 bg-[#F5B027]/10"
            />
            Mağaza
          </h1>
          <p className="text-sm text-muted-foreground mb-6">
            Altın kazanmak ve seri kalkanı almak için giriş yapmalısın.
          </p>
          <Link
            to="/profile"
            className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-6 font-semibold text-primary-foreground hover:opacity-90 transition"
          >
            Giriş Yap
          </Link>
        </div>
      </main>
    );
  }

  const gold = data?.wallet.gold ?? 0;
  const shields = data?.wallet.shields ?? 0;
  const cost = data?.shieldCost ?? 120;
  const canBuy = gold >= cost && !busy;

  return (
    <main className="min-h-screen px-4 py-10 pt-20 sm:pt-24">
      <div className="mx-auto max-w-2xl">
        <div className="text-center mb-6">
          <h1 className="inline-flex items-center justify-center gap-2 text-3xl font-bold">
            <IconBadge
              icon={Store}
              iconClass="h-6 w-6 text-[#F5B027]!"
              badgeClass="border border-[#F5B027]/30 bg-[#F5B027]/10"
              className="h-11 w-11"
            />
            Mağaza
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Maçlardan ve günlük moddan altın kazan; kalkanla serini koru, avatarlarla profilini özelleştir.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="card-soft border border-[#F5B027]/25 p-4 text-center">
            <div className="inline-flex items-center justify-center gap-1.5 text-3xl font-extrabold text-[#F5B027]!">
              <IconBadge
                icon={Coins}
                iconClass="h-5 w-5 text-[#F5B027]!"
                badgeClass="border border-[#F5B027]/30 bg-[#F5B027]/10"
              />
              {data ? gold.toLocaleString("tr-TR") : "—"}
            </div>
            <div className="text-xs text-muted-foreground uppercase mt-1">Altın</div>
          </div>
          <div className="card-soft border border-sky-400/25 p-4 text-center">
            <div className="inline-flex items-center justify-center gap-1.5 text-3xl font-extrabold text-sky-300!">
              <IconBadge
                icon={Shield}
                iconClass="h-5 w-5 text-sky-400!"
                badgeClass="border border-sky-400/30 bg-sky-400/10"
              />
              {shields}
            </div>
            <div className="text-xs text-muted-foreground uppercase mt-1">Kalkan</div>
          </div>
        </div>

        <div className="card-soft p-5 mb-6">
          <div className="flex items-start gap-4">
            <IconBadge
              icon={Shield}
              iconClass="h-7 w-7 text-[#A68DF0]!"
              badgeClass="border border-[#A68DF0]/30 bg-[#A68DF0]/10"
              className="h-12 w-12"
            />
            <div className="flex-1">
              <h2 className="font-bold">Seri Kalkanı</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Günlük modda kelimeyi bilemezsen bir kalkan otomatik harcanır. O gün serin bozulmaz
                ama uzamaz. Her kalkan tek gün korur.
              </p>
              <button
                onClick={handleBuy}
                disabled={!canBuy}
                className="mt-3 h-11 w-full rounded-xl bg-amber-500 font-bold text-amber-950 hover:opacity-90 transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? "Alınıyor..." : `Satın Al · ${cost} altın`}
              </button>
              {gold < cost && (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {cost - gold} altın daha kazanman gerekiyor.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="card-soft p-5 mb-6">
          <h2 className="font-bold mb-1">Avatarlar</h2>
          <p className="text-xs text-muted-foreground mb-4">
            Ücretsiz avatarları hemen tak. Ücretli avatarı satın aldığında profil simgesindeki seçicide de görünür.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {AVATARS.map((a) => {
              const owned = a.price === 0 || (avatarState?.ownedAvatarIds.includes(a.id) ?? false);
              const equipped = normalizeAvatarSrc(avatarState?.currentAvatarUrl) === normalizeAvatarSrc(a.src);
              const isBusy = avatarBusyId === a.id;
              const canAfford = gold >= a.price;
              const actionLabel = equipped
                ? "Takılı"
                : owned
                  ? "Tak"
                  : a.price === 0
                    ? "Ücretsiz"
                    : `Satın Al · ${a.price}`;
              const disabled = isBusy || equipped || (!owned && a.price > 0 && !canAfford);
              return (
                <div key={a.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-center">
                  <div className={`mx-auto h-16 w-16 rounded-2xl overflow-hidden border ${equipped ? "border-[#F5B027] ring-2 ring-[#F5B027]/30" : "border-white/10"}`}>
                    <img src={a.src} alt={a.name} className="h-full w-full object-cover" loading="lazy" />
                  </div>
                  <p className="mt-2 text-sm font-semibold">{a.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {a.price === 0 ? "Ücretsiz" : `${a.price} altın`}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleAvatarAction(a.id, a.src, a.price)}
                    disabled={disabled}
                    className={`mt-2 h-9 w-full rounded-lg text-xs font-bold transition ${
                      equipped
                        ? "bg-[#F5B027]/15 text-[#F5B027] border border-[#F5B027]/30"
                        : owned
                          ? "bg-white/8 text-white hover:bg-white/12 border border-white/10"
                          : "bg-amber-500 text-amber-950 hover:opacity-90"
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {isBusy ? "..." : actionLabel}
                  </button>
                  {!owned && a.price > 0 && !canAfford && (
                    <p className="mt-1 text-[10px] text-muted-foreground">{a.price - gold} altın eksik</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {msg && (
          <div
            className={`mb-4 rounded-xl border p-3 text-center text-xs font-medium ${
              msg.type === "error"
                ? "border-destructive/40 bg-destructive/10 text-destructive"
                : "border-emerald-800 bg-emerald-950/40 text-emerald-300"
            }`}
          >
            {msg.text}
          </div>
        )}

        <div className="card-soft p-5">
          <h2 className="mb-3 text-sm font-bold">Altın geçmişi</h2>
          {loading && <p className="text-xs text-muted-foreground">Yükleniyor...</p>}
          {!loading && (data?.history.length ?? 0) === 0 && (
            <p className="text-xs text-muted-foreground">Henüz altın hareketi yok.</p>
          )}
          <ul className="divide-y divide-border/50">
            {(data?.history ?? []).map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">{reasonLabel(row.reason)}</p>
                  <p className="text-[11px] text-muted-foreground">{formatDate(row.created_at)}</p>
                </div>
                <div className="shrink-0 text-right text-xs font-bold">
                  {row.gold_delta !== 0 && (
                    <span
                      className={`inline-flex items-center gap-1.5 ${row.gold_delta > 0 ? "text-amber-300!" : "text-rose-400!"}`}
                    >
                      {row.gold_delta > 0 ? "+" : ""}
                      {row.gold_delta}
                      <Coins
                        className={`h-3.5 w-3.5 ${row.gold_delta > 0 ? "text-[#F5B027]!" : "text-rose-400!"}`}
                      />
                    </span>
                  )}
                  {row.shield_delta !== 0 && (
                    <span
                      className={`ml-2 inline-flex items-center gap-1.5 ${row.shield_delta > 0 ? "text-sky-300!" : "text-rose-400!"}`}
                    >
                      {row.shield_delta > 0 ? "+" : ""}
                      {row.shield_delta}
                      <Shield
                        className={`h-3.5 w-3.5 ${row.shield_delta > 0 ? "text-sky-400!" : "text-rose-400!"}`}
                      />
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-5 flex items-center justify-center gap-4 text-sm">
          <Link to="/profile" className="text-muted-foreground hover:text-foreground">
            ← Profil
          </Link>
          <Link to="/daily" className="text-muted-foreground hover:text-foreground">
            Günlük mod
          </Link>
        </div>
      </div>
    </main>
  );
}
