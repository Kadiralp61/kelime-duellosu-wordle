/**
 * Marka bilgilerinin tek kaynağı.
 *
 * Site adı/URL değiştiğinde SADECE bu dosyayı güncellemek yeterlidir.
 * (Worker adı `kiral-oyun` ve Cloudflare bağlantısı wrangler.toml / panelde korunur.)
 */
export const SITE_URL = "https://kelimeris.com";

export const BRAND = {
  /** Görünen tam ad */
  name: "Kelimeris",
  /** Kısa ad (logo yanı, başlık son ekleri) */
  shortName: "Kelimeris",
  /** Tek satır slogan */
  tagline: "Türkçe kelime oyunu: günlük, maraton, hikâye ve düello",
  /** Meta description */
  description:
    "Kelimeris: Türkçe kelime oyunu. Günlük mod, Maraton, Kraliyet Yolculuğu ve arkadaşınla düello; yıldız, altın ve liderlik tablosuyla oyna.",
  /** Kanonik üretim adresi (sonunda / olmadan) */
  url: SITE_URL,
  /** İletişim adresi */
  email: "iletisim.kiraloyun@gmail.com",
  locale: "tr_TR",
  lang: "tr",
  themeColor: "#18141E",
} as const;

/** Mutlak site URL'i üretir. */
export function siteUrl(path = "/"): string {
  const base = BRAND.url.replace(/\/+$/, "");
  if (!path || path === "/") return base + "/";
  return base + (path.startsWith("/") ? path : `/${path}`);
}

/** Sayfa başlığı üretir: "Başlık • Kelimeris" veya sadece marka adı. */
export function pageTitle(title?: string): string {
  if (!title) return BRAND.name;
  return `${title} • ${BRAND.name}`;
}

/** Route `head.links` için kanonik bağlantı üretir. */
export function canonicalLink(path = "/"): { rel: "canonical"; href: string } {
  return { rel: "canonical", href: siteUrl(path) };
}
