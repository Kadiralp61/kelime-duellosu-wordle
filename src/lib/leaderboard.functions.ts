import { createServerFn } from "@tanstack/react-start";

export type DuelLeaderboardRow = {
  id: string;
  display_name: string;
  avatar_url: string | null;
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
  games: number;
  wins: number;
  losses: number;
  win_rate: number;
  last_day: string | null;
};

const LIMIT = 50;

/** Herkese açık liderlik tabloları (yalnızca özet alanlar). */
export const getLeaderboard = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const [duel, daily] = await Promise.all([
    supabaseAdmin
      .from("leaderboard_duel")
      .select("id, display_name, avatar_url, games, wins, draws, losses, win_rate, last_match_at")
      .order("wins", { ascending: false })
      .order("win_rate", { ascending: false })
      .order("games", { ascending: false })
      .limit(LIMIT),
    supabaseAdmin
      .from("leaderboard_daily")
      .select("id, display_name, avatar_url, games, wins, losses, win_rate, last_day")
      .order("wins", { ascending: false })
      .order("win_rate", { ascending: false })
      .order("games", { ascending: false })
      .limit(LIMIT),
  ]);

  return {
    duel: (duel.data ?? []) as DuelLeaderboardRow[],
    daily: (daily.data ?? []) as DailyLeaderboardRow[],
  };
});
