// Türkçe Wordle yardımcıları (istemci + sunucu ortak).

export const WORD_LEN = 5; // Varsayılan kelime uzunluğu
export const MAX_GUESSES = 6; // Düello ve günlük modda tahmin hakkı
export const TURN_SECONDS = 90; // Düelloda sıra süresi (saniye)

// Türk alfabesi (büyük harf)
export const TR_LETTERS = "ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ".split("");

export type LetterResult = "correct" | "present" | "absent";
export type WordLength = 5 | 6 | 7;

/** Türkçe yerel ayarıyla büyük harfe çevirir (i -> İ, ı -> I). */
export function trUpper(s: string): string {
  return (s || "").trim().toLocaleUpperCase("tr-TR");
}

export function trLower(s: string): string {
  return (s || "").trim().toLocaleLowerCase("tr-TR");
}

/** Türkçe bir metni görünür harflerine (kod noktası bazlı) ayırır. */
export function letters(word: string): string[] {
  return [...trUpper(word)];
}

/** Şekil kontrolü: N adet Türk harfi. Sözlükte olup olmadığını kontrol ETMEZ. */
export function isValidWord(w: string, expectedLen: number = WORD_LEN): boolean {
  const ls = letters(w);
  if (ls.length !== expectedLen) return false;
  return ls.every((ch) => TR_LETTERS.includes(ch));
}

/** 5 harfli kelimeler için sözlük kontrolü. */
export async function isTurkishWord(w: string, expectedLen: number = WORD_LEN): Promise<boolean> {
  if (!isValidWord(w, expectedLen)) return false;
  if (expectedLen !== 5) return true; // 6/7 harf için yalnızca şekil kontrolü
  const { TR_WORDS_5 } = await import("./tr-words");
  return TR_WORDS_5.has(trUpper(w));
}

/** Wordle değerlendirmesi (5, 6 veya 7 harf destekler). */
export function evaluateGuess(guess: string, target: string): LetterResult[] {
  const g = letters(trUpper(guess));
  const t = letters(trUpper(target));
  const len = t.length;

  const res: LetterResult[] = new Array(len).fill("absent");
  const remaining: Record<string, number> = {};

  // 1. Aşama: tam eşleşmeler (yeşil) ve kalan harf sayımı
  for (let i = 0; i < len; i++) {
    if (g[i] === t[i]) {
      res[i] = "correct";
    } else {
      remaining[t[i]] = (remaining[t[i]] ?? 0) + 1;
    }
  }

  // 2. Aşama: yanlış yerdeki harfler (sarı)
  for (let i = 0; i < len; i++) {
    if (res[i] === "correct") continue;
    const c = g[i];
    if ((remaining[c] ?? 0) > 0) {
      res[i] = "present";
      remaining[c]--;
    }
  }

  return res;
}

export function serializeResult(r: LetterResult[]): string {
  return r.map((x) => (x === "correct" ? "G" : x === "present" ? "Y" : "X")).join("");
}

export function parseResult(s: string): LetterResult[] {
  return [...s].map((c) => (c === "G" ? "correct" : c === "Y" ? "present" : "absent"));
}

export function isAllCorrect(r: LetterResult[]): boolean {
  return r.length > 0 && r.every((x) => x === "correct");
}

export function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 5; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}
