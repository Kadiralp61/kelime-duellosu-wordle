/**
 * Marka bilgilerinin tek kaynağı.
 *
 * Site adı/URL değiştiğinde SADECE bu dosyayı güncellemek yeterlidir.
 * (Worker adı ve Cloudflare URL'si ayrıca wrangler.toml içinde güncellenir.)
 */
export const BRAND = {
  /** Görünen tam ad */
  name: "Kelime Düellosu",
  /** Kısa ad (logo yanı, başlık son ekleri) */
  shortName: "Kelime",
  /** Tek satır slogan */
  tagline: "İki kişilik Türkçe kelime düellosu",
  /** Meta description */
  description:
    "Arkadaşlarınla sıra tabanlı Türkçe kelime düellosu. Bir oda kur, kodu paylaş ve tahmin savaşı başlasın.",
  /** Kanonik üretim adresi (sonunda / olmadan) */
  url: "https://kiral-oyun.kelime-duellosu.workers.dev",
  /** İletişim adresi */
  email: "iletisim.kiraloyun@gmail.com",
  locale: "tr_TR",
  lang: "tr",
  themeColor: "#0b1020",
} as const;

/** Mutlak site URL'i üretir. */
export function siteUrl(path = "/"): string {
  const base = BRAND.url.replace(/\/+$/, "");
  if (!path || path === "/") return base + "/";
  return base + (path.startsWith("/") ? path : `/${path}`);
}

/** Sayfa başlığı üretir: "Başlık • Kelime Düellosu" veya sadece marka adı. */
export function pageTitle(title?: string): string {
  if (!title) return BRAND.name;
  return `${title} • ${BRAND.name}`;
}

/** Route `head.links` için kanonik bağlantı üretir. */
export function canonicalLink(path = "/"): { rel: "canonical"; href: string } {
  return { rel: "canonical", href: siteUrl(path) };
}
