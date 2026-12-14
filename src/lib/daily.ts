/** Günlük mod tarih ve istatistik yardımcıları (istemci + sunucu ortak). */

export const DAILY_TZ = "Europe/Istanbul";

export type DailyStatRow = { day: string; won: boolean; shieldUsed?: boolean };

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

/** Türkiye saatine göre haftanın başlangıcı (Pazartesi), YYYY-MM-DD. */
export function weekStartIstanbul(now: Date = new Date()): string {
  const today = todayInIstanbul(now);
  const [y, m, d] = today.split("-").map(Number);
  const base = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
  const weekday = base.getUTCDay(); // 0 = Pazar
  const diff = weekday === 0 ? 6 : weekday - 1;
  base.setUTCDate(base.getUTCDate() - diff);
  return base.toISOString().slice(0, 10);
}

/** Haftanın son günü (Pazar), YYYY-MM-DD. */
export function weekEndIstanbul(weekStart: string): string {
  return addDays(weekStart, 6);
}

/**
 * Günlük istatistikleri hesaplar.
 * - `currentStreak`: bugünden (bugün oynanmadıysa dünden) geriye doğru
 *   kesintisiz kazanılan gün sayısı.
 * - `maxStreak`: tüm geçmişteki en uzun kazanma serisi.
 * - Kalkan kullanılan gün seriyi bozmaz ama seriyi de uzatmaz.
 */
export function computeDailyStats(rows: DailyStatRow[], today: string): DailyStats {
  const byDay = new Map<string, DailyStatRow>();
  for (const row of rows) byDay.set(row.day, row);

  const games = rows.length;
  const wins = rows.filter((r) => r.won).length;

  // Mevcut seri: bugün oynanmadıysa dünden başla; kalkanlı günü atla.
  let currentStreak = 0;
  const todayRow = byDay.get(today);
  let cursor: string | null = null;
  if (todayRow) {
    cursor = todayRow.won || todayRow.shieldUsed ? today : null;
  } else {
    cursor = addDays(today, -1);
  }

  while (cursor) {
    const row = byDay.get(cursor);
    if (!row) break;
    if (row.won) {
      currentStreak++;
      cursor = addDays(cursor, -1);
    } else if (row.shieldUsed) {
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }

  // En uzun seri: kalkanlı gün köprü kurar, boş gün seriyi sıfırlar.
  const sorted = [...rows].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  let maxStreak = 0;
  let run = 0;
  let prevDay: string | null = null;
  for (const row of sorted) {
    const consecutive = prevDay !== null && addDays(prevDay, 1) === row.day;
    if (row.won) {
      run = consecutive ? run + 1 : 1;
      if (run > maxStreak) maxStreak = run;
      prevDay = row.day;
    } else if (row.shieldUsed) {
      // Seri bozulmaz, uzamaz; sonraki gün devam edebilir.
      prevDay = row.day;
    } else {
      run = 0;
      prevDay = null;
    }
  }

  return { games, wins, currentStreak, maxStreak };
}
