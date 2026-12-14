import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { buyStreakShield, getMyWallet, type WalletPayload } from "@/lib/wallet.functions";
import { describeError } from "@/lib/messages";
import { pageTitle, BRAND, canonicalLink } from "@/config/brand";

export const Route = createFileRoute("/magaza")({
  head: () => ({
    meta: [
      { title: pageTitle("Mağaza") },
      {
        name: "description",
        content: `${BRAND.name} mağazası: altınlarını seri kalkanına dönüştür, günlük serini koru.`,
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

function ShopPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [data, setData] = useState<WalletPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "error" | "success"; text: string } | null>(null);

  const fetchWallet = useServerFn(getMyWallet);
  const buyShield = useServerFn(buyStreakShield);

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
      const payload = await fetchWallet();
      setData(payload);
    } catch (e) {
      setMsg({ type: "error", text: describeError(e, "Cüzdan yüklenemedi.") });
    } finally {
      setLoading(false);
    }
  }, [fetchWallet, userId]);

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
      setMsg({ type: "success", text: "Seri kalkanı alındı! 🛡️" });
    } catch (e) {
      setMsg({ type: "error", text: describeError(e, "Satın alma tamamlanamadı.") });
    } finally {
      setBusy(false);
    }
  }

  if (sessionLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center text-muted-foreground">
        Yükleniyor…
      </main>
    );
  }

  if (!userId) {
    return (
      <main className="min-h-screen px-4 py-10 pt-20 sm:pt-24">
        <div className="mx-auto max-w-md card-soft p-8 text-center">
          <h1 className="text-2xl font-bold mb-2">🛒 Mağaza</h1>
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
          <h1 className="text-3xl font-bold">🛒 Mağaza</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Maçlardan ve günlük moddan altın kazan; kalkanla serini koru.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="card-soft p-4 text-center">
            <div className="text-3xl font-extrabold text-amber-300">🪙 {gold}</div>
            <div className="text-xs text-muted-foreground uppercase mt-1">Altın</div>
          </div>
          <div className="card-soft p-4 text-center">
            <div className="text-3xl font-extrabold text-sky-300">🛡️ {shields}</div>
            <div className="text-xs text-muted-foreground uppercase mt-1">Kalkan</div>
          </div>
        </div>

        <div className="card-soft p-5 mb-6">
          <div className="flex items-start gap-4">
            <div className="text-4xl">🛡️</div>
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
                {busy ? "Alınıyor…" : `Satın Al · ${cost} altın`}
              </button>
              {gold < cost && (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {cost - gold} altın daha kazanman gerekiyor.
                </p>
              )}
            </div>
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
          {loading && <p className="text-xs text-muted-foreground">Yükleniyor…</p>}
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
                    <span className={row.gold_delta > 0 ? "text-amber-300" : "text-rose-400"}>
                      {row.gold_delta > 0 ? "+" : ""}
                      {row.gold_delta} 🪙
                    </span>
                  )}
                  {row.shield_delta !== 0 && (
                    <span
                      className={`ml-2 ${row.shield_delta > 0 ? "text-sky-300" : "text-rose-400"}`}
                    >
                      {row.shield_delta > 0 ? "+" : ""}
                      {row.shield_delta} 🛡️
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
