/**
 * Günlük mod kelime havuzu (SADECE sunucuda kullanılır).
 *
 * Hedef kelime tarihe göre deterministik seçilir; istemciye oyun bitmeden
 * asla gönderilmez. Yeni kelime eklemek için listeye 5 harfli, büyük harfli
 * Türkçe kelime eklemek yeterlidir.
 */
export const DAILY_WORDS: readonly string[] = [
  "AÇLIK", "ABİYE", "CACIK", "CAMCI", "CÜMLE", "ÇÖPÇÜ", "ÇÜRÜK", "ÇÖZÜM",
  "DİLİM", "DAİMİ", "DİLEK", "DIŞKI", "EZBER", "EVLAT", "ENFES", "FOSİL",
  "FELEK", "GAYET", "GİYİM", "GAZOZ", "HAMAK", "HOŞAF", "HAMSİ", "İNKAR",
  "IRKÇI", "ILGAZ", "JOKEY", "KREDİ", "KALIN", "KABLO", "LÜZUM", "LOTUS",
  "LEĞEN", "MEVLA", "MASAL", "MELEZ", "NİŞAN", "NİNNİ", "OĞLAK", "ÖRDEK",
  "PİLOT", "POSTA", "RAMPA", "ROMAN", "SAKIZ", "SAVCI", "ŞİFRE", "TEKNE",
  "UZMAN", "ÜZGÜN", "VAKIF", "YALIN", "ZEHİR", "SAVAŞ", "SİNİR", "ŞAFAK",
  "ŞURUP", "TAVİZ", "TEPSİ", "UYSAL", "ÜÇGEN", "VİŞNE", "YAKIN", "POLİS",
  "ÖNLÜK", "ÖDÜNÇ", "POŞET", "NABIZ", "NEZLE", "NARİN", "NAMAZ", "FIKRA",
  "GÜREŞ", "GÜMÜŞ", "GÜNAH", "GÖREV", "HAFTA", "HARAM", "HAVVA", "HOROZ",
  "İPTAL", "İPUCU", "İSHAL", "İLHAM", "IRGAT", "ISSIZ", "JAPON", "JİLET",
  "KÖMÜR", "KORNA", "KORSE", "KAYIK", "LEVHA", "LAVAŞ", "LİSAN", "LİDER",
  "METRE", "MAKAS", "MERAK", "MİRAS", "CEZVE", "ÇOCUK", "ÇUVAL", "ÇAMUR",
  "ÇUBUK", "DİREK", "DAYAK", "DARBE", "EŞARP", "ECDAT", "ERKEK", "KİTAP",
  "KALEM", "BALIK", "BÖCEK", "BAHÇE", "TAVUK", "DENİZ", "ARABA", "SAYFA",
  "MUTLU", "SEVGİ", "TATLI", "PASTA", "ŞEKER", "KAHVE", "ORMAN", "NEHİR",
  "BULUT", "CEKET", "TABAK", "KAŞIK", "ÇATAL", "KOMŞU", "BEBEK", "GELİN",
  "DAMAT", "ELMAS", "YEMEK", "KAPAK", "KUMAŞ", "YOLCU", "BURUN", "BADEM",
  "KADER", "YARIŞ", "ZÜRVE", "DUVAR", "ÇANTA", "RADYO", "SEHPA", "ASLAN",
  "TİLKİ", "ŞAHİN", "SİNEK", "ÇAYIR", "IRMAK", "DOLAP", "PERDE", "KAĞIT",
  "LAMBA", "FENER", "KÜLÜM", "SEPET", "LİMON", "KİRAZ", "SOĞAN", "DÜNYA",
  "ZAMAN", "AKŞAM", "SABAH", "YÜREK", "BEYAZ", "SİYAH", "YEŞİL", "DÜDÜK",
  "TAVAN", "TABAN", "KURAL", "SICAK", "KAÇAK", "KÜREK", "SÜMÜK", "TUZLU",
  "KAYIK", "BÜZÜM", "KUZEN", "HIZLI", "YAVAŞ",
];

/** FNV-1a benzeri basit ve deterministik hash. */
function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** Verilen gün (YYYY-MM-DD) için hedef kelimeyi seçer. */
export function pickDailyTarget(day: string): string {
  return DAILY_WORDS[hashString(day) % DAILY_WORDS.length];
}
