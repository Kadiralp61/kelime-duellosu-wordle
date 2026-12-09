import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { createRoom, joinRoom } from "@/lib/room.functions";
import { trUpper } from "@/lib/game";
import { describeError } from "@/lib/messages";
import { supabase } from "@/integrations/supabase/client";
import { BRAND, canonicalLink, pageTitle } from "@/config/brand";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: pageTitle("İki Kişilik Wordle") },
      { name: "description", content: BRAND.description },
      { property: "og:title", content: pageTitle("İki Kişilik Wordle") },
      { property: "og:description", content: BRAND.description },
    ],
    links: [canonicalLink("/")],
  }),
  component: Lobby,
});

function Lobby() {
  const navigate = useNavigate();
  const createRoomFn = useServerFn(createRoom);
  const joinRoomFn = useServerFn(joinRoom);

  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setUserId(data.session?.user.id ?? null);
      setReady(true);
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

  function requireLogin(): boolean {
    if (!userId) {
      setErr("Düelloya katılmak için önce giriş yapmalısın.");
      return true;
    }
    return false;
  }

  async function createRoomAction() {
    setErr(null);
    if (requireLogin()) return;
    setLoading(true);
    try {
      const { code: c } = await createRoomFn({ data: {} });
      navigate({ to: "/room/$code", params: { code: c } });
    } catch (e) {
      setErr(describeError(e, "Oda oluşturulamadı."));
    } finally {
      setLoading(false);
    }
  }

  async function joinRoomAction() {
    setErr(null);
    if (requireLogin()) return;
    const c = trUpper(code.trim());
    if (c.length < 4) return setErr("Geçerli bir oda kodu gir.");
    setLoading(true);
    try {
      const { code: joined } = await joinRoomFn({ data: { code: c } });
      navigate({ to: "/room/$code", params: { code: joined } });
    } catch (e) {
      setErr(describeError(e, "Katılınamadı."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10 pt-20 sm:pt-24">
      <div className="w-full max-w-md card-soft p-8 animate-fade-in">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold">{BRAND.name}</h1>
          <p className="text-sm text-muted-foreground mt-2">{BRAND.tagline}</p>
        </div>

        {!userId && ready && (
          <div className="mb-5 rounded-xl border border-border bg-secondary/50 p-4 text-sm">
            <p className="font-medium">Önce hesabına giriş yap</p>
            <p className="text-xs text-muted-foreground mt-1">
              Düello ve istatistikler için hesap gerekir.
            </p>
            <Link
              to="/profile"
              className="mt-3 inline-flex h-10 items-center justify-center px-4 rounded-lg bg-primary text-primary-foreground font-semibold hover:opacity-90 transition"
            >
              Giriş / Kayıt
            </Link>
          </div>
        )}

        <button
          onClick={createRoomAction}
          disabled={loading}
          className="w-full h-12 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-90 transition disabled:opacity-60"
        >
          {loading ? "…" : "Yeni Oda Kur"}
        </button>

        <div className="flex items-center gap-3 my-5 text-muted-foreground text-xs">
          <div className="h-px flex-1 bg-border" /> ya da{" "}
          <div className="h-px flex-1 bg-border" />
        </div>

        <label className="text-sm font-medium">Oda Kodu</label>
        <div className="flex gap-2 mt-1">
          <input
            value={code}
            onChange={(e) => setCode(trUpper(e.target.value).slice(0, 12))}
            placeholder="ABCDE"
            maxLength={12}
            className="flex-1 h-11 px-3 rounded-lg bg-input outline-none focus:ring-2 focus:ring-ring tracking-widest font-semibold uppercase"
          />
          <button
            onClick={joinRoomAction}
            disabled={loading}
            className="h-11 px-5 rounded-lg bg-secondary text-secondary-foreground font-semibold hover:opacity-90 transition disabled:opacity-60"
          >
            Katıl
          </button>
        </div>

        {err && <p className="mt-4 text-sm text-destructive">{err}</p>}

        <div className="flex items-center gap-3 my-5 text-muted-foreground text-xs">
          <div className="h-px flex-1 bg-border" /> diğer modlar{" "}
          <div className="h-px flex-1 bg-border" />
        </div>

        <Link
          to="/solo"
          className="block w-full h-12 rounded-xl bg-accent text-accent-foreground font-semibold hover:opacity-90 transition mb-3 items-center justify-center flex"
        >
          Tek Kişilik Oyna 🎯
        </Link>

        <Link
          to="/daily"
          className="block w-full h-12 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-white font-bold hover:opacity-90 transition flex items-center justify-center shadow-lg gap-2 mb-3"
        >
          Günlük Mod (Günün Kelimesi) 🔥
        </Link>

        <Link
          to="/liderlik"
          className="block w-full h-12 rounded-xl bg-secondary text-secondary-foreground font-semibold hover:opacity-90 transition flex items-center justify-center gap-2"
        >
          🏆 Liderlik Tablosu
        </Link>
      </div>
    </main>
  );
}
