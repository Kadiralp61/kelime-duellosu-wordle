import { Link } from "@tanstack/react-router";
import { BRAND } from "@/config/brand";

export function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#14111a]/70 backdrop-blur">
      <div className="mx-auto max-w-6xl px-4 py-6 pb-28 md:pb-6 flex flex-col sm:flex-row items-center justify-between gap-3">
        <p className="text-xs text-[#9E98A8]">
          © {new Date().getFullYear()} {BRAND.name}. Tüm hakları saklıdır.
        </p>
        <nav className="flex flex-wrap items-center justify-center gap-4 text-xs">
          <Link to="/kilavuz" className="text-[#9E98A8] hover:text-white transition">
            Kılavuz
          </Link>
          <Link to="/liderlik" className="text-[#9E98A8] hover:text-white transition">
            Liderlik
          </Link>
          <Link to="/uygulama" className="text-[#9E98A8] hover:text-white transition">
            Android Uygulama
          </Link>
          <Link to="/iletisim" className="text-[#9E98A8] hover:text-white transition">
            İletişim
          </Link>
          <Link to="/gizlilik" className="text-[#9E98A8] hover:text-white transition">
            Gizlilik
          </Link>
          <Link to="/hesap-sil" className="text-[#9E98A8] hover:text-white transition">
            Hesabımı Sil
          </Link>
          <Link
            to="/kullanim-sartlari"
            className="text-[#9E98A8] hover:text-white transition"
          >
            Kullanım Şartları
          </Link>
        </nav>
      </div>
    </footer>
  );
}
