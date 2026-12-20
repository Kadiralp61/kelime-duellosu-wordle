import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, X, User, Coins, Volume2, VolumeX } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { BRAND } from "@/config/brand";
import { supabase } from "@/integrations/supabase/client";
import { getMyProfile } from "@/lib/profile.functions";
import { isSoundEnabled, setSoundEnabled, SOUND_CHANGE_EVENT } from "@/lib/ui-sound";

interface NavItem {
  to: string;
  label: string;
}

const navItems: NavItem[] = [
  { to: "/oyunlar", label: "Oyunlar" },
  { to: "/maraton", label: "Maraton" },
  { to: "/daily", label: "Günlük" },
  { to: "/liderlik", label: "Liderlik" },
  { to: "/magaza", label: "Mağaza" },
  { to: "/kilavuz", label: "Kılavuz" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [gold, setGold] = useState<number | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const fetchProfile = useServerFn(getMyProfile);

  useEffect(() => {
    const syncSound = () => setSoundOn(isSoundEnabled());
    syncSound();
    window.addEventListener(SOUND_CHANGE_EVENT, syncSound);
    return () => window.removeEventListener(SOUND_CHANGE_EVENT, syncSound);
  }, []);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      if (!data.session?.user.id) {
        setAuthed(false);
        setGold(null);
        setAvatarUrl(null);
        return;
      }
      setAuthed(true);
      try {
        const p = await fetchProfile();
        if (mounted) {
          setGold(p.wallet.gold);
          setAvatarUrl(p.profile.avatar_url ?? null);
        }
      } catch {
        // Header badge is best-effort.
      }
    })();
    return () => {
      mounted = false;
    };
  }, [fetchProfile]);

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#18141E]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 shadow-sm">
            <img
              src="/logo.png"
              alt={`${BRAND.name} logosu`}
              className="h-6 w-6 object-contain"
            />
          </div>
          <span className="text-[15px] sm:text-base font-extrabold tracking-tight text-white">
            {BRAND.name}
          </span>
        </Link>

        {/* Masaüstü Navigasyon */}
        <div className="hidden md:flex items-center gap-3">
          <nav className="flex items-center gap-1">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="px-3 py-2 text-sm font-semibold text-[#9E98A8] hover:text-white rounded-xl hover:bg-white/5 transition"
                activeOptions={{ exact: true }}
                activeProps={{ className: "text-white bg-white/8" }}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {authed && (
            <Link
              to="/magaza"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#25202E] border border-white/10 px-3 py-2 text-sm font-bold text-[#F5B027]"
            >
              <Coins className="h-4 w-4" />
              {gold !== null ? (
                gold.toLocaleString("tr-TR")
              ) : (
                <span className="inline-block h-3.5 w-10 animate-pulse rounded bg-[#F5B027]/25" aria-hidden="true" />
              )}
            </Link>
          )}

          <button
            type="button"
            data-no-ui-sound
            onClick={() => setSoundEnabled(!soundOn)}
            aria-label={soundOn ? "Ses efektlerini kapat" : "Ses efektlerini aç"}
            aria-pressed={soundOn}
            title={soundOn ? "Ses efektlerini kapat" : "Ses efektlerini aç"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#25202E] border border-white/10 text-white/90 hover:bg-white/10 transition"
          >
            {soundOn ? <Volume2 className="h-4.5 w-4.5" /> : <VolumeX className="h-4.5 w-4.5" />}
          </button>

          <Link
            to="/profile"
            className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#25202E] border border-white/10 text-white/90 hover:bg-white/10 transition"
            aria-label="Profil"
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
            ) : (
              <User className="h-4.5 w-4.5" />
            )}
          </Link>
        </div>

        <div className="flex md:hidden items-center gap-2">
          {authed && (
            <Link
              to="/magaza"
              className="inline-flex items-center gap-1 rounded-full bg-[#25202E] border border-white/10 px-2.5 py-1.5 text-xs font-bold text-[#F5B027]"
            >
              <Coins className="h-3.5 w-3.5" />
              {gold !== null ? (
                gold.toLocaleString("tr-TR")
              ) : (
                <span className="inline-block h-3 w-8 animate-pulse rounded bg-[#F5B027]/25" aria-hidden="true" />
              )}
            </Link>
          )}
          <Link
            to="/profile"
            className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#25202E] border border-white/10 text-white/90 hover:bg-white/10 transition"
            aria-label="Profil"
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
            ) : (
              <User className="h-4.5 w-4.5" />
            )}
          </Link>
          <button
            type="button"
            data-no-ui-sound
            onClick={() => setSoundEnabled(!soundOn)}
            aria-label={soundOn ? "Ses efektlerini kapat" : "Ses efektlerini aç"}
            aria-pressed={soundOn}
            title={soundOn ? "Ses efektlerini kapat" : "Ses efektlerini aç"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#25202E] text-white/90 hover:bg-white/10 transition"
          >
            {soundOn ? <Volume2 className="h-4.5 w-4.5" /> : <VolumeX className="h-4.5 w-4.5" />}
          </button>
          <button
            type="button"
            aria-label={open ? "Menüyü kapat" : "Menüyü aç"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#25202E] text-white hover:bg-white/10 transition"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobil Menü */}
      {open && (
        <div className="md:hidden border-t border-white/10 bg-[#18141E]/96 backdrop-blur-xl">
          <nav className="mx-auto max-w-6xl px-4 py-3 flex flex-col gap-1">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className="px-3 py-2.5 rounded-xl text-sm font-semibold text-[#9E98A8] hover:text-white hover:bg-white/5 transition"
                activeOptions={{ exact: true }}
                activeProps={{ className: "text-white bg-white/8" }}
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/profile"
              onClick={() => setOpen(false)}
              className="mt-1 px-3 py-2.5 rounded-xl bg-[#F5B027] text-[#18141E] text-sm font-bold transition flex items-center gap-2"
            >
              <User className="h-4 w-4" />
              Profil
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
