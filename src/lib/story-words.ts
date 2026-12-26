import { TR_WORDS_5 } from "./tr-words";
import { WORDS_5, WORDS_6, WORDS_7, type WordLength } from "./solo-words";
import { getRealmIndexForStage } from "./story";

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function uniqueUpper(words: string[], length: number): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const w of words) {
    const up = w.trim().toLocaleUpperCase("tr-TR");
    if (up.length !== length) continue;
    if (seen.has(up)) continue;
    seen.add(up);
    out.push(up);
  }
  return out;
}

// Diyar bazlı, bilinirliğe göre kademeli hedef havuzları.
// 1. Diyar (1-10): 5 harf, çok yaygın/kolay
const STORY_5_COMMON = uniqueUpper([
  ...WORDS_5.kolay,
], 5);
// 2. Diyar (11-20): 5 harf, orta-yaygın
const STORY_5_MEDIUM = uniqueUpper([
  ...WORDS_5.orta,
  ...WORDS_5.kolay,
], 5);
// 3. Diyar (21-30): 6 harf, günlük/bilinen
const STORY_6_COMMON = uniqueUpper([
  ...WORDS_6.kolay,
], 6);
// 4. Diyar (31-40): 6 harf, daha çeşitli/iddialı ama anlamlı
const STORY_6_VARIETY = uniqueUpper([
  ...WORDS_6.orta,
  ...WORDS_6.kolay,
  ...WORDS_6.zor,
], 6);
// 5. Diyar (41-50): 7 harf, final ama anlamlı (aşırı nadir kaçınılır)
const STORY_7_FINAL = uniqueUpper([
  ...WORDS_7.kolay,
  ...WORDS_7.orta,
], 7);

function getRealmPool(stage: number, length: WordLength): string[] {
  const realm = getRealmIndexForStage(stage);
  if (length === 5) return realm <= 1 ? STORY_5_COMMON : STORY_5_MEDIUM;
  if (length === 6) return realm <= 3 ? STORY_6_COMMON : STORY_6_VARIETY;
  return STORY_7_FINAL;
}

// Doğrulama havuzları (hedef havuzundan bağımsız, geniş): geçerli kelime reddedilmesin.
const ALLOWED_5: ReadonlySet<string> = new Set(uniqueUpper([
  ...Array.from(TR_WORDS_5),
  ...WORDS_5.kolay, ...WORDS_5.orta, ...WORDS_5.zor,
  ...STORY_5_COMMON, ...STORY_5_MEDIUM,
], 5));
const ALLOWED_6: ReadonlySet<string> = new Set(uniqueUpper([
  ...WORDS_6.kolay, ...WORDS_6.orta, ...WORDS_6.zor,
  ...STORY_6_COMMON, ...STORY_6_VARIETY,
], 6));
const ALLOWED_7: ReadonlySet<string> = new Set(uniqueUpper([
  ...WORDS_7.kolay, ...WORDS_7.orta, ...WORDS_7.zor,
  ...STORY_7_FINAL,
], 7));

export function getStoryAllowedSet(length: number): ReadonlySet<string> {
  if (length === 6) return ALLOWED_6;
  if (length === 7) return ALLOWED_7;
  return ALLOWED_5;
}

export function isStoryGuessWord(word: string, length: number): boolean {
  const up = word.trim().toLocaleUpperCase("tr-TR");
  if ([...up].length !== length) return false;
  return getStoryAllowedSet(length).has(up);
}

export function getStoryWordPool(stage: number, length: WordLength): string[] {
  const pool = getRealmPool(stage, length);
  return pool.length > 0 ? pool : (length === 7 ? STORY_7_FINAL : length === 6 ? STORY_6_VARIETY : STORY_5_MEDIUM);
}

/** Deterministic letter count per stage (for realms with mixed 5/6 or 6/7 lengths). */
export function pickStoryLength(stage: number, lengths: readonly number[]): WordLength {
  if (lengths.length <= 1) return (lengths[0] ?? 5) as WordLength;
  const rand = mulberry32(hashSeed(`story:len:${stage}:v1`));
  return (lengths[Math.floor(rand() * lengths.length)] ?? 5) as WordLength;
}

export function pickStoryTarget(args: {
  stage: number;
  length: WordLength;
  attempt: number;
  exclude?: string[];
}): string {
  const pool = getStoryWordPool(args.stage, args.length);
  if (pool.length === 0) return args.length === 7 ? "KELIMEL" : args.length === 6 ? "KELIME" : "KALEM";
  const exclude = new Set((args.exclude ?? []).map((w) => w.toLocaleUpperCase("tr-TR")));

  if (args.attempt <= 0) {
    // Deterministic per stage+length so everyone gets same word on first try.
    const rand = mulberry32(hashSeed(`story:${args.stage}:${args.length}:v1`));
    const idx = Math.floor(rand() * pool.length);
    const primary = pool[idx] ?? pool[0];
    if (!exclude.has(primary)) return primary;
  }

  // Retry / fallback: random different word, same tier pool.
  const candidates = pool.filter((w) => !exclude.has(w));
  const list = candidates.length > 0 ? candidates : pool;
  const buf = new Uint32Array(1);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
    return list[buf[0] % list.length] ?? list[0];
  }
  return list[Math.floor(Math.random() * list.length)] ?? list[0];
}
