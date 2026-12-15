import { createFileRoute, Link } from "@tanstack/react-router";
import { BRAND, canonicalLink, pageTitle } from "@/config/brand";
import { Download, ShieldCheck, Smartphone, Info } from "lucide-react";

export const Route = createFileRoute("/uygulama")({
  head: () => ({
    meta: [
      { title: pageTitle("Android Uygulama") },
      {
        name: "description",
        content: `${BRAND.name} Android uygulamas?n? indir. G?venli APK, kurulum bilgileri ve s?r?m notlar?.`,
      },
      { property: "og:title", content: pageTitle("Android Uygulama") },
      { property: "og:description", content: `${BRAND.name} Android uygulamas?n? g?venle indir.` },
    ],
    links: [canonicalLink("/uygulama")],
  }),
  component: UygulamaPage,
});

const APK_URL = "https://github.com/Kadiralp61/kelime-duellosu-app/releases/latest";
const APK_SHA256 = "9F6D3DF5ACF15BA1CEC473355F4C91577FC243774A20B19A91FCB4368D973CC0";

function UygulamaPage() {
  return (
    <main className="min-h-screen px-4 py-10 pb-28 md:pb-10">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="pt-2">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#7ED7A6]/30 bg-[#7ED7A6]/10 px-3 py-1 text-xs font-bold text-[#A7E8C5]">
            <Smartphone className="h-3.5 w-3.5" />
            Android
          </p>
          <h1 className="mt-3 text-3xl sm:text-4xl font-bold text-white">{BRAND.name} Mobilde</h1>
          <p className="mt-2 text-sm text-[#9E98A8]">
            {BRAND.name}&apos;nu Android telefonunda da oynayabilirsin. APK dosyas?n? resmi da??t?m ba?lant?s?ndan indirebilirsin.
          </p>
        </div>

        <section className="card-soft p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white">Android APK</h2>
              <p className="mt-1 text-sm text-[#9E98A8]">S?r?m: g?ncel yay?n ? Boyut: ~10.3 MB ? Android 8.0+ ?nerilir</p>
            </div>
            <a
              href={APK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#7ED7A6] px-5 py-3 text-sm font-extrabold text-[#18141E] hover:brightness-105 transition"
            >
              <Download className="h-4 w-4" />
              APK ?ndir
            </a>
          </div>
          <p className="mt-4 text-xs text-[#9E98A8] leading-relaxed">
            ?ndirme ba?lant?s? GitHub Releases ?zerinden resmi s?r?m? a?ar. Yaln?zca bu sayfadaki resmi ba?lant?y? kullan.
          </p>
        </section>

        <section className="card-soft p-5 sm:p-6">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#7ED7A6]" />
            G?venli kurulum
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-[#CFC9D8] list-disc pl-5">
            <li>APK&apos;y? yaln?zca bu sayfadaki resmi GitHub ba?lant?s?ndan indir.</li>
            <li>Kurulumdan ?nce dosya ad?n?n <span className="text-white font-medium">kelime-duellosu.apk</span> oldu?undan emin ol.</li>
            <li>Android &quot;Bilinmeyen uygulamalar&quot; izni isteyebilir; yaln?zca g?vendi?in kayna?a izin ver.</li>
            <li>Play Protect uyar? g?sterirse, dosyay? resmi kaynaktan indirdi?ini kontrol et.</li>
          </ul>
          <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <p className="text-[11px] uppercase tracking-wider text-[#9E98A8]">SHA-256</p>
            <p className="mt-1 text-[11px] text-[#D7D2E2] break-all font-mono">{APK_SHA256}</p>
          </div>
        </section>

        <section className="card-soft p-5 sm:p-6">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Info className="h-5 w-5 text-[#F5B027]" />
            Notlar
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-[#CFC9D8] list-disc pl-5">
            <li>Uygulama web s?r?m?ndeki hesab?nla ayn? deneyimi sunar.</li>
            <li>G?ncellemeler i?in bu sayfay? kontrol edebilirsin.</li>
            <li>Sorun ya?arsan <Link to="/iletisim" className="text-white underline">?leti?im</Link> sayfas?ndan bize yaz.</li>
          </ul>
        </section>

        <div className="flex flex-wrap gap-3">
          <Link to="/nasil-oynanir" className="inline-flex items-center rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/8 transition">Nas?l oynan?r</Link>
          <Link to="/gizlilik" className="inline-flex items-center rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/8 transition">Gizlilik</Link>
          <Link to="/" className="inline-flex items-center rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/8 transition">Ana sayfa</Link>
        </div>
      </div>
    </main>
  );
}
