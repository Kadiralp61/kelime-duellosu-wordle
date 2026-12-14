import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getMyProfile, updateDisplayName, type MyProfile } from "@/lib/profile.functions";
import { describeAuthError, describeError } from "@/lib/messages";
import { pageTitle, BRAND } from "@/config/brand";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: pageTitle("Profil") },
      {
        name: "description",
        content: `${BRAND.name} hesabın, düello ve günlük mod istatistiklerin.`,
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ProfilePage,
});

type Msg = { type: "error" | "success"; text: string } | null;

function ProfilePage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [redirectTarget, setRedirectTarget] = useState<string | null>(null);

  const [mode, setMode] = useState<"login" | "register">("login");
  const [formEmail, setFormEmail] = useState("");
  const [formName, setFormName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);

  const fetchProfile = useServerFn(getMyProfile);
  const saveName = useServerFn(updateDisplayName);

  // Davet bağlantısından gelen kullanıcı giriş yaptıktan sonra odaya dönsün.
  useEffect(() => {
    const target = new URLSearchParams(window.location.search).get("redirect");
    if (target && target.startsWith("/") && !target.startsWith("//")) {
      setRedirectTarget(target);
    }
  }, []);

  useEffect(() => {
    if (!sessionLoading && userId && redirectTarget) {
      window.location.replace(redirectTarget);
    }
  }, [sessionLoading, userId, redirectTarget]);

  useEffect(() => {
    let mounted = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setUserId(data.session?.user.id ?? null);
      setEmail(data.session?.user.email ?? null);
      setSessionLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setUserId(session?.user.id ?? null);
      setEmail(session?.user.email ?? null);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      return;
    }
    let mounted = true;
    setProfileErr(null);
    void fetchProfile()
      .then((p) => {
        if (!mounted) return;
        setProfile(p);
        setNameDraft(p.profile.display_name);
      })
      .catch((e) => {
        if (mounted) setProfileErr(describeError(e));
      });
    return () => {
      mounted = false;
    };
  }, [userId, fetchProfile]);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: formEmail.trim(),
        password,
      });
      if (error) throw error;
      setPassword("");
    } catch (err) {
      setMsg({ type: "error", text: describeAuthError(err, "Giriş başarısız.") });
    } finally {
      setBusy(false);
    }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!formName.trim()) return setMsg({ type: "error", text: "Bir görünen ad gir." });
    if (password.length < 6)
      return setMsg({ type: "error", text: "Şifre en az 6 karakter olmalı." });
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: formEmail.trim(),
        password,
        options: { data: { username: formName.trim() } },
      });
      if (error) throw error;

      if (data.session) {
        setMsg({ type: "success", text: "Hesap oluşturuldu, giriş yapıldı." });
        setPassword("");
        return;
      }

      // E-posta doğrulaması kapalıysa doğrudan giriş yap.
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: formEmail.trim(),
        password,
      });
      if (signInError) {
        setMsg({ type: "success", text: "Hesap oluşturuldu. Şimdi giriş yapabilirsin." });
        setMode("login");
      } else {
        setPassword("");
      }
    } catch (err) {
      setMsg({ type: "error", text: describeAuthError(err, "Kayıt başarısız.") });
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    setProfile(null);
    setFormEmail("");
    setFormName("");
    setPassword("");
    setMsg(null);
  }

  async function handleSaveName() {
    const name = nameDraft.trim();
    if (!name) return setMsg({ type: "error", text: "Görünen ad boş olamaz." });
    setSavingName(true);
    setMsg(null);
    try {
      await saveName({ data: { displayName: name } });
      const p = await fetchProfile();
      setProfile(p);
      setNameDraft(p.profile.display_name);
      setMsg({ type: "success", text: "Görünen ad güncellendi." });
    } catch (err) {
      setMsg({ type: "error", text: describeError(err) });
    } finally {
      setSavingName(false);
    }
  }

  if (sessionLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center text-muted-foreground">
        Yükleniyor…
      </main>
    );
  }

  if (userId) {
    const displayName = profile?.profile.display_name ?? "Oyuncu";
    const duel = profile?.duel;
    const daily = profile?.daily;

    return (
      <main className="min-h-screen px-4 py-10 pt-20 sm:pt-24">
        <div className="mx-auto max-w-md card-soft p-8 text-center">
          <div className="w-20 h-20 bg-gradient-to-tr from-amber-500 to-indigo-600 rounded-full flex items-center justify-center text-3xl font-black mx-auto mb-4 shadow-lg">
            {displayName[0]?.toUpperCase() ?? "?"}
          </div>
          <h1 className="text-2xl font-bold">{displayName}</h1>
          <p className="text-xs text-muted-foreground mt-1">{email}</p>

          <div className="mt-5 flex gap-2">
            <input
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              maxLength={32}
              className="flex-1 h-11 px-3 rounded-xl bg-input outline-none focus:ring-2 focus:ring-ring text-sm"
              placeholder="Görünen ad"
            />
            <button
              onClick={handleSaveName}
              disabled={savingName || nameDraft.trim() === displayName}
              className="h-11 px-4 rounded-xl bg-secondary text-secondary-foreground font-semibold hover:opacity-90 transition disabled:opacity-50 text-sm"
            >
              {savingName ? "…" : "Kaydet"}
            </button>
          </div>

          {msg && (
            <p
              className={`mt-3 text-xs font-medium ${msg.type === "error" ? "text-destructive" : "text-emerald-400"}`}
            >
              {msg.text}
            </p>
          )}
          {profileErr && <p className="mt-3 text-xs text-destructive">{profileErr}</p>}

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
              <div className="text-2xl font-extrabold text-amber-300">
                🪙 {profile?.wallet.gold ?? 0}
              </div>
              <div className="text-[11px] text-muted-foreground uppercase mt-0.5">Altın</div>
            </div>
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3">
              <div className="text-2xl font-extrabold text-sky-300">
                🛡️ {profile?.wallet.shields ?? 0}
              </div>
              <div className="text-[11px] text-muted-foreground uppercase mt-0.5">Seri Kalkanı</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 my-6 text-left">
            <StatCard label="Düello galibiyeti" value={duel?.wins ?? 0} tone="text-amber-400" />
            <StatCard
              label="Kazanma oranı"
              value={`%${duel?.winRate ?? 0}`}
              tone="text-emerald-400"
            />
            <StatCard label="Düello maçı" value={duel?.games ?? 0} />
            <StatCard label="Beraberlik" value={duel?.draws ?? 0} />
            <StatCard label="Günlük oyun" value={daily?.games ?? 0} />
            <StatCard
              label="Günlük seri"
              value={`🔥 ${daily?.currentStreak ?? 0}`}
              tone="text-amber-400"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Link
              to="/magaza"
              className="h-11 inline-flex items-center justify-center rounded-xl bg-amber-500 text-amber-950 font-bold hover:opacity-90 transition"
            >
              🛒 Mağaza
            </Link>
            <Link
              to="/liderlik"
              className="h-11 inline-flex items-center justify-center rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-90 transition"
            >
              Liderlik Tablosu
            </Link>
            <button
              onClick={handleSignOut}
              className="h-11 rounded-xl bg-secondary text-secondary-foreground font-medium hover:opacity-90 transition"
            >
              Çıkış Yap
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-4 py-10 pt-20 sm:pt-24">
      <div className="mx-auto max-w-md card-soft p-8">
        <div className="flex bg-secondary p-1 rounded-xl mb-6">
          <button
            onClick={() => {
              setMode("login");
              setMsg(null);
            }}
            className={`flex-1 py-2 text-sm font-bold rounded-lg transition ${
              mode === "login"
                ? "bg-card text-foreground shadow"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Giriş Yap
          </button>
          <button
            onClick={() => {
              setMode("register");
              setMsg(null);
            }}
            className={`flex-1 py-2 text-sm font-bold rounded-lg transition ${
              mode === "register"
                ? "bg-card text-foreground shadow"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Kayıt Ol
          </button>
        </div>

        <h2 className="text-2xl font-bold text-center mb-1">
          {mode === "login" ? "Tekrar Hoş Geldin! 👋" : "Profil Oluştur 👤"}
        </h2>
        <p className="text-xs text-muted-foreground text-center mb-6">
          {mode === "login"
            ? "İstatistiklerine ve düellolara erişmek için giriş yap."
            : "Düello ve günlük mod istatistiklerin hesabında saklanır."}
        </p>

        <form onSubmit={mode === "login" ? handleSignIn : handleSignUp} className="space-y-4">
          {mode === "register" && (
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                Görünen Ad
              </label>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                maxLength={32}
                placeholder="ör. Ada"
                className="w-full h-11 px-3 rounded-xl bg-input outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
              E-posta
            </label>
            <input
              type="email"
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              placeholder="ornek@mail.com"
              autoComplete="email"
              className="w-full h-11 px-3 rounded-xl bg-input outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
              Şifre
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                className="w-full h-11 px-3 pr-16 rounded-xl bg-input outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground"
              >
                {showPassword ? "Gizle" : "Göster"}
              </button>
            </div>
          </div>

          {msg && (
            <div
              className={`p-3 rounded-xl text-xs font-medium text-center ${
                msg.type === "error"
                  ? "bg-destructive/10 border border-destructive/40 text-destructive"
                  : "bg-emerald-950/40 border border-emerald-800 text-emerald-300"
              }`}
            >
              {msg.text}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full h-12 bg-primary hover:opacity-90 font-bold rounded-xl transition shadow-lg disabled:opacity-50"
          >
            {busy ? "İşleniyor…" : mode === "login" ? "Giriş Yap 🚀" : "Hesap Oluştur ✨"}
          </button>
        </form>
      </div>
    </main>
  );
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: string;
}) {
  return (
    <div className="bg-secondary/60 p-3 rounded-xl border border-border/50">
      <div className={`text-2xl font-extrabold ${tone ?? ""}`}>{value}</div>
      <div className="text-[11px] text-muted-foreground uppercase mt-0.5">{label}</div>
    </div>
  );
}
