import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Menu, X, User, Coins, Volume2, VolumeX } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { BRAND } from "@/config/brand";
import { supabase } from "@/integrations/supabase/client";
import { getMyProfile } from "@/lib/profile.functions";
import { GOLD_CHANGE_EVENT } from "@/lib/gold-flight";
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

/** Mobil (hamburger) menüde gösterilmeyenler; masaüstü gezinmede kalırlar. */
const HIDDEN_IN_MOBILE_MENU = ["/maraton", "/liderlik"];
const mobileNavItems = navItems.filter((item) => !HIDDEN_IN_MOBILE_MENU.includes(item.to));

type BrandAnimVariant = 0 | 1 | 2;

const BRAND_SPARKS = [
  { sx: -16, sy: -18, size: 5, delay: 0 },
  { sx: 16, sy: -14, size: 4, delay: 35 },
  { sx: 22, sy: 6, size: 5, delay: 60 },
  { sx: -20, sy: 10, size: 4, delay: 20 },
  { sx: 2, sy: -24, size: 6, delay: 45 },
  { sx: -4, sy: 18, size: 4, delay: 75 },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [gold, setGold] = useState<number | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [brandAnim, setBrandAnim] = useState<{ variant: BrandAnimVariant; key: number } | null>(null);
  const nextBrandVariantRef = useRef<BrandAnimVariant>(0);
  const brandPlayingRef = useRef(false);
  const brandCooldownUntilRef = useRef(0);
  const brandTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fetchProfile = useServerFn(getMyProfile);

  useEffect(() => {
    const syncSound = () => setSoundOn(isSoundEnabled());
    syncSound();
    window.addEventListener(SOUND_CHANGE_EVENT, syncSound);
    return () => window.removeEventListener(SOUND_CHANGE_EVENT, syncSound);
  }, []);

  // Oyunda kazanılan altın, sayfa yenilenmeden bakiyeye yansır.
  useEffect(() => {
    const onGold = (e: Event) => setGold((e as CustomEvent<number>).detail);
    window.addEventListener(GOLD_CHANGE_EVENT, onGold);
    return () => window.removeEventListener(GOLD_CHANGE_EVENT, onGold);
  }, []);

  useEffect(() => {
    return () => {
      if (brandTimeoutRef.current) clearTimeout(brandTimeoutRef.current);
    };
  }, []);

  const triggerBrandAnim = () => {
    const now = Date.now();
    if (brandPlayingRef.current || now < brandCooldownUntilRef.current) return;

    const variant = nextBrandVariantRef.current;
    nextBrandVariantRef.current = ((variant + 1) % 3) as BrandAnimVariant;
    brandPlayingRef.current = true;
    brandCooldownUntilRef.current = now + 250;
    setBrandAnim({ variant, key: now });

    if (brandTimeoutRef.current) clearTimeout(brandTimeoutRef.current);
    brandTimeoutRef.current = setTimeout(() => {
      setBrandAnim(null);
      brandPlayingRef.current = false;
    }, 900);
  };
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
        <Link
          to="/"
          className="group flex items-center gap-1.5 sm:gap-2.5 min-w-0"
          onMouseEnter={triggerBrandAnim}
          onTouchStart={triggerBrandAnim}
          onClick={() => {
            setOpen(false);
            triggerBrandAnim();
          }}
        >
          <div className="relative h-9 w-9 shrink-0">
            <div
              key={brandAnim ? `logo-${brandAnim.key}` : "logo-idle"}
              className={`relative flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 shadow-sm will-change-transform ${
                brandAnim?.variant === 0 ? "brand-logo-wiggle" : ""
              } ${brandAnim?.variant === 1 ? "brand-logo-flip" : ""} ${
                brandAnim?.variant === 2 ? "brand-logo-pop" : ""
              }`}
            >
              <img
                src="/logo.png"
                alt={`${BRAND.name} logosu`}
                className="h-6 w-6 object-contain"
              />
            </div>
            {brandAnim?.variant === 2 && (
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
                {BRAND_SPARKS.map((spark, i) => (
                  <span
                    key={`spark-${brandAnim.key}-${i}`}
                    className="brand-spark absolute left-1/2 top-1/2"
                    style={{
                      width: `${spark.size}px`,
                      height: `${spark.size}px`,
                      marginLeft: `${-spark.size / 2}px`,
                      marginTop: `${-spark.size / 2}px`,
                      animationDelay: `${spark.delay}ms`,
                      ["--sx" as string]: `${spark.sx}px`,
                      ["--sy" as string]: `${spark.sy}px`,
                    }}
                  />
                ))}
              </span>
            )}
          </div>

          <span className="relative inline-block overflow-hidden rounded-sm px-0.5 text-[14px] min-[390px]:text-[15px] sm:text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
            {Array.from(BRAND.name).map((char, i) => (
              <span
                key={brandAnim?.variant === 1 ? `ch-${brandAnim.key}-${i}` : `ch-idle-${i}`}
                className={`inline-block ${brandAnim?.variant === 1 ? "brand-letter-wave" : ""}`}
                style={brandAnim?.variant === 1 ? { animationDelay: `${i * 35}ms` } : undefined}
              >
                {char === " " ? "\u00A0" : char}
              </span>
            ))}
            {brandAnim?.variant === 0 && (
              <span aria-hidden="true" className="brand-shimmer pointer-events-none absolute inset-y-0 -left-1/3 w-1/3" />
            )}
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
              data-gold-wallet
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

        <div className="flex md:hidden items-center gap-1.5 min-[390px]:gap-2">
          {authed && (
            <Link
              to="/magaza"
              data-gold-wallet
              className="inline-flex items-center gap-1 rounded-full bg-[#25202E] border border-white/10 px-2 min-[390px]:px-2.5 py-1.5 text-xs font-bold text-[#F5B027] shrink-0"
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
            {mobileNavItems.map((item) => (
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
            <button
              type="button"
              data-no-ui-sound
              onClick={() => setSoundEnabled(!soundOn)}
              className="min-[400px]:hidden px-3 py-2.5 rounded-xl text-sm font-semibold text-[#9E98A8] hover:text-white hover:bg-white/5 transition flex items-center gap-2 text-left"
              aria-pressed={soundOn}
            >
              {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {soundOn ? "Ses efektleri: Açık" : "Ses efektleri: Kapalı"}
            </button>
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
