import { createServerFn } from "@tanstack/react-start";
import { weekEndIstanbul, weekStartIstanbul } from "./daily";

export type DuelLeaderboardRow = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  level: number;
  xp: number;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  win_rate: number;
  last_match_at: string | null;
};

export type DailyLeaderboardRow = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  level: number;
  xp: number;
  games: number;
  wins: number;
  losses: number;
  win_rate: number;
  last_day: string | null;
};

export type MarathonLeaderboardRow = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  level: number;
  xp: number;
  runs: number;
  best_stage: number;
  total_stages: number;
  total_gold: number;
  last_played_at: string | null;
};

export type WeeklyChampionRow = {
  week_start: string;
  mode: "duel" | "daily";
  rank: number;
  display_name: string;
  games: number;
  wins: number;
  win_rate: number;
  gold_reward: number;
  shield_reward: number;
};

export type LeaderboardPayload = {
  duel: DuelLeaderboardRow[];
  daily: DailyLeaderboardRow[];
  duelWeekly: DuelLeaderboardRow[];
  dailyWeekly: DailyLeaderboardRow[];
  marathon: MarathonLeaderboardRow[];
  marathonWeekly: MarathonLeaderboardRow[];
  weekStart: string;
  weekEnd: string;
  champions: WeeklyChampionRow[];
};

const LIMIT = 50;
const CHAMPION_LIMIT = 18;

const DUEL_COLUMNS =
  "id, display_name, avatar_url, level, xp, games, wins, draws, losses, win_rate, last_match_at";
const DAILY_COLUMNS = "id, display_name, avatar_url, level, xp, games, wins, losses, win_rate, last_day";
const MARATHON_COLUMNS =
  "id, display_name, avatar_url, level, xp, runs, best_stage, total_stages, total_gold, last_played_at";

/**
 * Herkese açık liderlik tabloları: bu hafta + tüm zamanlar + geçmiş
 * haftaların şampiyonları. Kapanan haftaların ödülleri burada, ilk ziyarette
 * idempotent olarak dağıtılır (ayrı bir cron gerekmez).
 */
export const getLeaderboard = createServerFn({ method: "GET" }).handler(
  async (): Promise<LeaderboardPayload> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error: settleError } = await supabaseAdmin.rpc("settle_week_istanbul", {
      p_week_start: null,
    });
    if (settleError) console.error("[weekly-settle]", settleError);

    const weekStart = weekStartIstanbul();

    const [duel, daily, duelWeekly, dailyWeekly, marathon, marathonWeekly, champions] =
      await Promise.all([
        supabaseAdmin
          .from("leaderboard_duel")
          .select(DUEL_COLUMNS)
          .order("wins", { ascending: false })
          .order("win_rate", { ascending: false })
          .order("games", { ascending: false })
          .limit(LIMIT),
        supabaseAdmin
          .from("leaderboard_daily")
          .select(DAILY_COLUMNS)
          .order("wins", { ascending: false })
          .order("win_rate", { ascending: false })
          .order("games", { ascending: false })
          .limit(LIMIT),
        supabaseAdmin
          .from("leaderboard_duel_weekly")
          .select(DUEL_COLUMNS)
          .order("wins", { ascending: false })
          .order("win_rate", { ascending: false })
          .order("games", { ascending: false })
          .limit(LIMIT),
        supabaseAdmin
          .from("leaderboard_daily_weekly")
          .select(DAILY_COLUMNS)
          .order("wins", { ascending: false })
          .order("win_rate", { ascending: false })
          .order("games", { ascending: false })
          .limit(LIMIT),
        supabaseAdmin
          .from("leaderboard_marathon")
          .select(MARATHON_COLUMNS)
          .order("best_stage", { ascending: false })
          .order("total_stages", { ascending: false })
          .order("runs", { ascending: false })
          .limit(LIMIT),
        supabaseAdmin
          .from("leaderboard_marathon_weekly")
          .select(MARATHON_COLUMNS)
          .order("best_stage", { ascending: false })
          .order("total_stages", { ascending: false })
          .order("runs", { ascending: false })
          .limit(LIMIT),
        supabaseAdmin
          .from("weekly_champions")
          .select(
            "week_start, mode, rank, display_name, games, wins, win_rate, gold_reward, shield_reward",
          )
          .order("week_start", { ascending: false })
          .order("mode", { ascending: true })
          .order("rank", { ascending: true })
          .limit(CHAMPION_LIMIT),
      ]);

    for (const result of [duel, daily, duelWeekly, dailyWeekly, marathon, marathonWeekly, champions]) {
      if (result.error) console.error("[leaderboard]", result.error);
    }

    const championRows: WeeklyChampionRow[] = (champions.data ?? []).map((row) => ({
      week_start: row.week_start,
      mode: row.mode === "daily" ? "daily" : "duel",
      rank: row.rank,
      display_name: row.display_name,
      games: row.games,
      wins: row.wins,
      win_rate: row.win_rate,
      gold_reward: row.gold_reward,
      shield_reward: row.shield_reward,
    }));

    return {
      duel: (duel.data ?? []) as DuelLeaderboardRow[],
      daily: (daily.data ?? []) as DailyLeaderboardRow[],
      duelWeekly: (duelWeekly.data ?? []) as DuelLeaderboardRow[],
      dailyWeekly: (dailyWeekly.data ?? []) as DailyLeaderboardRow[],
      marathon: (marathon.data ?? []) as MarathonLeaderboardRow[],
      marathonWeekly: (marathonWeekly.data ?? []) as MarathonLeaderboardRow[],
      weekStart,
      weekEnd: weekEndIstanbul(weekStart),
      champions: championRows,
    };
  },
);
