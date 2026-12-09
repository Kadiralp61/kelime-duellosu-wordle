/** Günlük mod tarih ve istatistik yardımcıları (istemci + sunucu ortak). */

export const DAILY_TZ = "Europe/Istanbul";

export type DailyStatRow = { day: string; won: boolean };

export type DailyStats = {
  games: number;
  wins: number;
  currentStreak: number;
  maxStreak: number;
};

/** Türkiye saatine göre bugünün tarihi (YYYY-MM-DD). */
export function todayInIstanbul(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: DAILY_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** YYYY-MM-DD tarihine gün ekler/çıkarır. */
export function addDays(day: string, delta: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const base = Date.UTC(y, (m ?? 1) - 1, d ?? 1);
  const next = new Date(base + delta * 86_400_000);
  const yy = next.getUTCFullYear();
  const mm = String(next.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(next.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/**
 * Günlük istatistikleri hesaplar.
 * - `currentStreak`: bugünden (bugün oynanmadıysa dünden) geriye doğru
 *   kesintisiz kazanılan gün sayısı. Kaybedilen gün seriyi sıfırlar.
 * - `maxStreak`: tüm geçmişteki en uzun kazanma serisi.
 */
export function computeDailyStats(rows: DailyStatRow[], today: string): DailyStats {
  const wonByDay = new Map<string, boolean>();
  for (const row of rows) wonByDay.set(row.day, row.won);

  const games = rows.length;
  const wins = rows.filter((r) => r.won).length;

  // Mevcut seri
  let currentStreak = 0;
  const todayResult = wonByDay.get(today);
  if (todayResult === false) {
    currentStreak = 0;
  } else {
    let cursor = todayResult === true ? today : addDays(today, -1);
    while (wonByDay.get(cursor) === true) {
      currentStreak++;
      cursor = addDays(cursor, -1);
    }
  }

  // En uzun seri
  const sorted = [...rows].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  let maxStreak = 0;
  let run = 0;
  let prevDay: string | null = null;
  for (const row of sorted) {
    if (!row.won) {
      run = 0;
      prevDay = row.day;
      continue;
    }
    if (prevDay && addDays(prevDay, 1) === row.day) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > maxStreak) maxStreak = run;
    prevDay = row.day;
  }

  return { games, wins, currentStreak, maxStreak };
}
