import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Coins, Flame, Shield, Store } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getMyProfile, updateDisplayName, type MyProfile } from "@/lib/profile.functions";
import { getMyAvatarState, equipAvatar, type AvatarState } from "@/lib/avatar.functions";
import { describeAuthError, describeError } from "@/lib/messages";
import { pageTitle, BRAND } from "@/config/brand";
import { AvatarPicker } from "@/components/avatar-picker";
import { AVATARS } from "@/config/avatars";
import { playUiSound } from "@/lib/ui-sound";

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
  const [avatarState, setAvatarState] = useState<AvatarState | null>(null);
  const [avatarBusyId, setAvatarBusyId] = useState<string | null>(null);

  const fetchProfile = useServerFn(getMyProfile);
  const saveName = useServerFn(updateDisplayName);
  const fetchAvatarState = useServerFn(getMyAvatarState);
  const doEquipAvatar = useServerFn(equipAvatar);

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
      setAvatarState(null);
      return;
    }
    let mounted = true;
    setProfileErr(null);
    void fetchProfile()
      .then((p) => {
        if (!mounted) return;
        setProfile(p);
        setNameDraft(p.profile.display_name);
        setAvatarState((prev) => ({
          currentAvatarUrl: p.profile.avatar_url ?? null,
          ownedAvatarIds: prev?.ownedAvatarIds ?? [],
        }));
      })
      .catch((e) => {
        if (mounted) setProfileErr(describeError(e));
      });
    void fetchAvatarState()
      .then((s) => {
        if (mounted) setAvatarState(s);
      })
      .catch(() => {
        // profile page still works without ownership list
      });
    return () => {
      mounted = false;
    };
  }, [userId, fetchAvatarState, fetchProfile]);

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
      playUiSound("confirm");
    } catch (err) {
      setMsg({ type: "error", text: describeError(err) });
    } finally {
      setSavingName(false);
    }
  }

  async function handleEquipAvatar(avatarId: string, src: string) {
    if (avatarBusyId) return;
    if ((avatarState?.currentAvatarUrl ?? null) === src) return;
    setAvatarBusyId(avatarId);
    setMsg(null);
    try {
      await doEquipAvatar({ data: { avatarId } });
      setAvatarState((prev) => ({
        currentAvatarUrl: src,
        ownedAvatarIds: prev?.ownedAvatarIds ?? [],
      }));
      setProfile((prev) =>
        prev ? { ...prev, profile: { ...prev.profile, avatar_url: src } } : prev,
      );
      setMsg({ type: "success", text: "Avatar güncellendi." });
      playUiSound("confirm");
    } catch (err) {
      setMsg({ type: "error", text: describeError(err, "Avatar güncellenemedi.") });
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

  if (userId) {
    const displayName = profile?.profile.display_name ?? "Oyuncu";
    const duel = profile?.duel;
    const daily = profile?.daily;
    const currentAvatarUrl = avatarState?.currentAvatarUrl ?? profile?.profile.avatar_url ?? null;
    const currentAvatar = AVATARS.find((a) => a.src === currentAvatarUrl);

    return (
      <main className="min-h-screen px-4 py-8 pb-28 md:pb-10">
        <div className="mx-auto max-w-md card-soft p-7 sm:p-8 text-center">
          <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg overflow-hidden border-2 border-[#F5B027]/40 bg-[#25202E]">
            {currentAvatarUrl ? (
              <img src={currentAvatarUrl} alt={`${displayName} avatarı`} className="w-full h-full object-cover" />
            ) : (
              <span className="text-3xl font-black text-[#18141E] bg-gradient-to-br from-[#F5B027] to-[#A68DF0] w-full h-full flex items-center justify-center">
                {displayName[0]?.toUpperCase() ?? "?"}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold text-white">{displayName}</h1>
          <p className="text-xs text-[#9E98A8] mt-1">{email}</p>

          <div className="mt-5 flex gap-2">
            <input
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              maxLength={32}
              className="flex-1 h-11 px-3 rounded-xl bg-[#1f1b27] border border-white/10 outline-none focus:ring-2 focus:ring-[#F5B027]/40 text-sm text-white"
              placeholder="Görünen ad"
            />
            <button
              onClick={handleSaveName}
              disabled={savingName || nameDraft.trim() === displayName}
              className="h-11 px-4 rounded-xl bg-white/8 border border-white/10 text-white font-semibold hover:bg-white/12 transition disabled:opacity-50 text-sm"
            >
              {savingName ? "..." : "Kaydet"}
            </button>
          </div>

          {msg && (
            <p
              className={`mt-3 text-xs font-medium ${msg.type === "error" ? "text-[#ff9b9b]" : "text-[#8FE0B0]"}`}
            >
              {msg.text}
            </p>
          )}
          {profileErr && <p className="mt-3 text-xs text-[#ff9b9b]">{profileErr}</p>}

          <div className="mt-5 text-left">
            <p className="text-xs font-semibold text-[#9E98A8] uppercase tracking-wider mb-2">Avatar</p>
            <AvatarPicker
              currentAvatarUrl={currentAvatarUrl}
              ownedAvatarIds={avatarState?.ownedAvatarIds ?? []}
              busyId={avatarBusyId}
              onSelect={(a) => void handleEquipAvatar(a.id, a.src)}
            />
            <p className="mt-2 text-[11px] text-[#9E98A8]">
              {currentAvatar ? `Seçili: ${currentAvatar.name}` : "Bir avatar seç."} • Satın aldığın avatarlar burada da görünür.
            </p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#F5B027]/30 bg-[#F5B027]/10 p-3">
              <div className="inline-flex items-center gap-1.5 text-2xl font-extrabold text-[#F5B027]!">
                <Coins className="h-5 w-5 text-[#F5B027]!" />
                {profile ? profile.wallet.gold.toLocaleString("tr-TR") : "?"}
              </div>
              <div className="text-[11px] text-[#9E98A8] uppercase mt-0.5">Altın</div>
            </div>
            <div className="rounded-xl border border-[#A68DF0]/30 bg-[#A68DF0]/10 p-3">
              <div className="inline-flex items-center gap-1.5 text-2xl font-extrabold text-[#CBB7FF]">
                <Shield className="h-5 w-5 text-[#A68DF0]!" />
                {profile?.wallet.shields ?? 0}
              </div>
              <div className="text-[11px] text-[#9E98A8] uppercase mt-0.5">Seri Kalkanı</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 my-6 text-left">
            <StatCard label="Düello galibiyeti" value={duel?.wins ?? 0} tone="text-[#F5B027]" />
            <StatCard label="Kazanma oranı" value={`%${duel?.winRate ?? 0}`} tone="text-[#8FE0B0]" />
            <StatCard label="Düello maçı" value={duel?.games ?? 0} />
            <StatCard label="Beraberlik" value={duel?.draws ?? 0} />
            <StatCard label="Günlük oyun" value={daily?.games ?? 0} />
            <StatCard
              label="Günlük seri"
              value={
                <span className="inline-flex items-center gap-1.5">
                  <Flame className="h-5 w-5 text-[#F5B027]!" />
                  {daily?.currentStreak ?? 0}
                </span>
              }
              tone="text-[#F5B027]"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Link
              to="/magaza"
              className="h-11 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F5B027] text-[#15111C]! font-extrabold hover:brightness-105 transition"
            >
              <Store className="h-4 w-4 text-[#15111C]!" />
              Mağaza
            </Link>
            <Link
              to="/liderlik"
              className="h-11 inline-flex items-center justify-center rounded-xl bg-white/8 border border-white/10 text-white font-semibold hover:bg-white/12 transition"
            >
              Liderlik Tablosu
            </Link>
            <button
              onClick={handleSignOut}
              className="h-11 rounded-xl bg-transparent border border-white/10 text-[#CFC9D8] font-medium hover:bg-white/5 transition"
            >
              Çıkış Yap
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-4 py-8 pb-28 md:pb-10">
      <div className="mx-auto max-w-md card-soft p-7 sm:p-8">
        <div className="flex bg-[#1f1b27] p-1 rounded-xl mb-6 border border-white/8">
          <button
            onClick={() => {
              setMode("login");
              setMsg(null);
            }}
            className={`flex-1 py-2 text-sm font-bold rounded-lg transition ${
              mode === "login" ? "bg-[#F5B027] text-[#18141E]" : "text-[#9E98A8] hover:text-white"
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
              mode === "register" ? "bg-[#F5B027] text-[#18141E]" : "text-[#9E98A8] hover:text-white"
            }`}
          >
            Kayıt Ol
          </button>
        </div>

        <h2 className="text-2xl font-bold text-center mb-1 text-white">
          {mode === "login" ? "Tekrar Hoş Geldin!" : "Profil Oluştur"}
        </h2>
        <p className="text-xs text-[#9E98A8] text-center mb-6">
          {mode === "login"
            ? "İstatistiklerine ve düellolara erişmek için giriş yap."
            : "Düello ve günlük mod istatistiklerin hesabında saklanır."}
        </p>

        <form onSubmit={mode === "login" ? handleSignIn : handleSignUp} className="space-y-4">
          {mode === "register" && (
            <div>
              <label className="text-xs font-semibold text-[#9E98A8] uppercase tracking-wider block mb-1">
                Görünen Ad
              </label>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                maxLength={32}
                placeholder="Örn. Ada"
                className="w-full h-11 px-3 rounded-xl bg-[#1f1b27] border border-white/10 outline-none focus:ring-2 focus:ring-[#F5B027]/40 text-white"
              />
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-[#9E98A8] uppercase tracking-wider block mb-1">
              E-posta
            </label>
            <input
              type="email"
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              placeholder="ornek@mail.com"
              autoComplete="email"
              className="w-full h-11 px-3 rounded-xl bg-[#1f1b27] border border-white/10 outline-none focus:ring-2 focus:ring-[#F5B027]/40 text-white"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#9E98A8] uppercase tracking-wider block mb-1">
              Şifre
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                className="w-full h-11 px-3 pr-16 rounded-xl bg-[#1f1b27] border border-white/10 outline-none focus:ring-2 focus:ring-[#F5B027]/40 text-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#9E98A8] hover:text-white"
              >
                {showPassword ? "Gizle" : "Göster"}
              </button>
            </div>
          </div>

          {msg && (
            <div
              className={`p-3 rounded-xl text-xs font-medium text-center ${
                msg.type === "error"
                  ? "bg-[#3a1f28] border border-[#7a3142] text-[#ffb3b3]"
                  : "bg-[#1f3a2d] border border-[#2f6a4a] text-[#b7f0d0]"
              }`}
            >
              {msg.text}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full h-12 bg-[#F5B027] hover:brightness-105 text-[#18141E] font-extrabold rounded-xl transition shadow-lg disabled:opacity-50"
          >
            {busy ? "İşleniyor..." : mode === "login" ? "Giriş Yap" : "Hesap Oluştur"}
          </button>
        </form>
      </div>
    </main>
  );
}

function StatCard({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className="bg-white/[0.04] p-3 rounded-xl border border-white/8">
      <div className={`text-2xl font-extrabold ${tone ?? "text-white"}`}>{value}</div>
      <div className="text-[11px] text-[#9E98A8] uppercase mt-0.5">{label}</div>
    </div>
  );
}
