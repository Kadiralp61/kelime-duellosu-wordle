import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { deleteMyAccount } from "@/lib/account.functions";
import { BRAND, canonicalLink, pageTitle } from "@/config/brand";

export const Route = createFileRoute("/hesap-sil")({
  head: () => ({
    meta: [
      { title: pageTitle("Hesap Silme") },
      {
        name: "description",
        content: `${BRAND.name} hesabını ve tüm ilişkili verileri kalıcı olarak nasıl sileceğini öğren.`,
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: pageTitle("Hesap Silme") },
    ],
    links: [canonicalLink("/hesap-sil")],
  }),
  component: HesapSilPage,
});

function HesapSilPage() {
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);
  const doDelete = useServerFn(deleteMyAccount);

  useEffect(() => {
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSignedIn(Boolean(data.session?.user));
      setEmail(data.session?.user.email ?? null);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setSignedIn(Boolean(session?.user));
      setEmail(session?.user.email ?? null);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  async function handleConfirmDelete() {
    if (confirmText.trim() !== "SİL" || busy) return;
    setBusy(true);
    setError(null);
    try {
      await doDelete();
      await supabase.auth.signOut({ scope: "local" });
      setSignedIn(false);
      setModalOpen(false);
      setConfirmText("");
      setDeleted(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(
        message === "AUTH_REQUIRED"
          ? "Oturumun sona erdi. Lütfen tekrar giriş yap."
          : "Silme işlemi tamamlanamadı. Lütfen tekrar dene veya bize e-posta yaz.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen px-4 py-10 pb-28 md:pb-14">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="rounded-3xl border border-[#F5B027]/25 bg-[linear-gradient(160deg,#25202E_0%,#18141E_100%)] p-6 sm:p-8">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#F5B027]/35 bg-[#F5B027]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#F7CC72]">
            <AlertTriangle className="h-3.5 w-3.5" />
            Kalıcı Hesap Silme
          </p>
          <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold text-white">Hesabımı Sil</h1>
          <p className="mt-3 text-sm leading-relaxed text-[#CFC9D8]">
            {BRAND.name} hesabını sildiğinde hesabın ve sana ait tüm veriler kalıcı olarak kaldırılır;
            bu işlem geri alınamaz ve çıkış yaptıktan sonra aynı e-posta ile yeni bir hesap oluşturabilirsin.
          </p>
        </div>

        <section className="rounded-2xl border border-white/8 bg-[#25202E]/80 p-5 sm:p-6">
          <h2 className="text-lg font-extrabold text-[#F5B027]">Neler kalıcı olarak silinir?</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#CFC9D8]">
            <li>E-posta adresin, görünen adın / kullanıcı adın ve avatar bilgilerin.</li>
            <li>Günlük, Maraton, Düello, Tek Kişilik ve Kraliyet Yolculuğu ilerlemen ve tahmin geçmişin.</li>
            <li>Yıldızlar, XP/seviye, altın cüzdanı, seri kalkanları ve satın aldığın avatarlar.</li>
            <li>Liderlik tablosu kayıtların ve haftalık ödül geçmişindeki adın.</li>
            <li>Oturumun ve hesabına bağlı erişim yetkileri.</li>
          </ul>
          <p className="mt-3 text-xs text-[#9E98A8]">
            Detaylı bilgi için{" "}
            <Link to="/gizlilik" className="font-bold text-[#F5B027] underline underline-offset-4">
              Gizlilik Politikası
            </Link>
            sayfasını inceleyebilirsin.
          </p>
        </section>

        {deleted && (
          <div className="rounded-2xl border border-[#7ED7A6]/40 bg-[#7ED7A6]/10 p-5 text-sm text-[#A7E8C5]">
            Hesabın ve ilişkili verilerin kalıcı olarak silindi. Oturumun da kapatıldı.
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-[#ff9b9b]/40 bg-[#3a1f28] p-4 text-sm text-[#ffb3b3]">
            {error}
          </div>
        )}

        {!deleted && loading && !signedIn && (
          <p className="text-center text-xs text-[#9E98A8]">Oturum kontrol ediliyor...</p>
        )}

        {!deleted && signedIn && (
          <section className="rounded-2xl border border-[#F5B027]/30 bg-[#25202E]/80 p-5 sm:p-6">
            <p className="text-sm text-[#CFC9D8]">
              Şu anda <span className="font-bold text-white">{email ?? "hesabın"}</span> ile giriş
              yaptın. Silme işlemini onaylamak için aşağıdaki butonu kullanabilirsin.
            </p>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setConfirmText("");
                setModalOpen(true);
              }}
              className="mt-5 h-12 w-full rounded-xl bg-[#F5B027] text-sm font-extrabold text-[#18141E] shadow-[0_10px_28px_rgba(245,176,39,0.25)] hover:brightness-110 transition"
            >
              Hesabımı Kalıcı Olarak Sil
            </button>
          </section>
        )}

        {!deleted && !signedIn && (
          <section className="rounded-2xl border border-white/8 bg-[#25202E]/80 p-5 sm:p-6">
            <h2 className="text-lg font-extrabold text-white">Giriş yaparak sil</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#CFC9D8]">
              Hesabını web üzerinden kalıcı olarak silmek için önce{" "}
              <Link to="/profile" className="font-bold text-[#F5B027] underline underline-offset-4">
                Profil sayfasından giriş yap
              </Link>
              , ardından &quot;Hesabımı Sil&quot; bölümünü veya bu sayfadaki silme butonunu kullan.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#CFC9D8]">
              Giriş yapamıyorsan silme talebini{" "}
              <a
                href={`mailto:${BRAND.email}?subject=${encodeURIComponent("Kelimeris Hesap Silme Talebi")}`}
                className="font-bold text-[#F5B027] underline underline-offset-4"
              >
                {BRAND.email}
              </a>{" "}
              adresine e-posta ile gönderebilirsin; talebin doğrulandıktan sonra hesabın ve verilerin
              silinir.
            </p>
            <Link
              to="/profile"
              className="mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-[#F5B027] px-6 text-sm font-extrabold text-[#18141E] hover:brightness-110 transition"
            >
              Giriş Yap
            </Link>
          </section>
        )}

        <div className="flex flex-wrap gap-3">
          <Link
            to="/"
            className="inline-flex items-center rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10 transition"
          >
            Ana sayfa
          </Link>
          <Link
            to="/gizlilik"
            className="inline-flex items-center rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10 transition"
          >
            Gizlilik Politikası
          </Link>
        </div>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Hesap silme onayı"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#F5B027]/35 bg-[#25202E] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-[#F5B027]">
                <AlertTriangle className="h-5 w-5" />
                <h2 className="text-lg font-extrabold text-white">Emin misin?</h2>
              </div>
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setModalOpen(false)}
                disabled={busy}
                className="rounded-lg p-1 text-[#9E98A8] hover:text-white transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#CFC9D8]">
              Bu işlem hesabını, oyun ilerlemeni, yıldız/altın/XP verilerini ve liderlik kayıtlarını
              <span className="font-bold text-white"> kalıcı olarak siler</span>. Geri alınamaz.
            </p>
            <p className="mt-3 text-xs text-[#9E98A8]">Onaylamak için <span className="font-bold text-[#F5B027]">SİL</span> yaz:</p>
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="SİL"
              disabled={busy}
              className="mt-2 h-11 w-full rounded-xl border border-white/12 bg-[#18141E] px-3 text-sm font-bold tracking-widest text-white outline-none focus:ring-2 focus:ring-[#F5B027]/45"
            />
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={busy}
                className="h-11 flex-1 rounded-xl border border-white/12 bg-white/5 text-sm font-semibold text-white hover:bg-white/10 transition disabled:opacity-50"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={busy || confirmText.trim() !== "SİL"}
                className="h-11 flex-1 rounded-xl bg-[#F5B027] text-sm font-extrabold text-[#18141E] hover:brightness-110 transition disabled:opacity-40"
              >
                {busy ? "Siliniyor..." : "Evet, Kalıcı Olarak Sil"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
