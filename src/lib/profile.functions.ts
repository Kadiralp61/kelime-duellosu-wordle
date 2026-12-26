import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { computeDailyStats, todayInIstanbul, type DailyStats } from "./daily";
import type { WalletSummary } from "./wallet.functions";

export type ProfileRow = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  is_public: boolean;
  xp: number;
  level: number;
  story_stage: number;
  story_stars: Record<string, { stars: number; bestGuesses: number }>;
  trophies: string[];
  created_at: string;
};

export type DuelStats = {
  games: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
};

export type MyProfile = {
  profile: ProfileRow;
  duel: DuelStats;
  daily: DailyStats;
  wallet: WalletSummary;
};

async function server() {
  const [{ supabaseAdmin }, { requireAuthUser }, { rateLimit }] = await Promise.all([
    import("@/integrations/supabase/client.server"),
    import("@/integrations/supabase/auth.server"),
    import("@/lib/rate-limit.server"),
  ]);
  return { sb: supabaseAdmin, requireAuthUser, rateLimit };
}

function normalizeStoryStars(value: unknown): Record<string, { stars: number; bestGuesses: number }> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, { stars: number; bestGuesses: number }> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (!/^\d+$/.test(k) || !v || typeof v !== "object" || Array.isArray(v)) continue;
    const rec = v as Record<string, unknown>;
    out[k] = {
      stars: Math.max(0, Math.min(3, Number(rec.stars ?? 0) || 0)),
      bestGuesses: Math.max(0, Number(rec.bestGuesses ?? 0) || 0),
    };
  }
  return out;
}

async function ensureProfile(
  sb: Awaited<ReturnType<typeof server>>["sb"],
  user: { id: string; displayName: string },
): Promise<ProfileRow> {
  const { data: existing } = await sb
    .from("profiles")
    .select("id, display_name, avatar_url, is_public, xp, level, story_stage, story_stars, trophies, created_at")
    .eq("id", user.id)
    .maybeSingle();

  if (existing) {
    return {
      ...existing,
      xp: existing.xp ?? 0,
      level: existing.level ?? 1,
      story_stage: existing.story_stage ?? 1,
      story_stars: normalizeStoryStars(existing.story_stars),
      trophies: Array.isArray(existing.trophies) ? (existing.trophies as string[]) : [],
    } as ProfileRow;
  }

  const { data: created, error } = await sb
    .from("profiles")
    .insert({ id: user.id, display_name: user.displayName })
    .select("id, display_name, avatar_url, is_public, xp, level, story_stage, story_stars, trophies, created_at")
    .maybeSingle();

  if (error || !created) {
    return {
      id: user.id,
      display_name: user.displayName,
      avatar_url: null,
      is_public: true,
      xp: 0,
      level: 1,
      story_stage: 1,
      story_stars: {},
      trophies: [],
      created_at: new Date().toISOString(),
    };
  }
  return {
    ...created,
    xp: created.xp ?? 0,
    level: created.level ?? 1,
    story_stage: created.story_stage ?? 1,
    story_stars: normalizeStoryStars(created.story_stars),
    trophies: Array.isArray(created.trophies) ? (created.trophies as string[]) : [],
  } as ProfileRow;
}

export const getMyProfile = createServerFn({ method: "POST" }).handler(
  async (): Promise<MyProfile> => {
    const { sb, requireAuthUser } = await server();
    const user = await requireAuthUser();
    const profile = await ensureProfile(sb, user);

    const { error: settleError } = await sb.rpc("settle_week_istanbul", {
      p_week_start: null,
    });
    if (settleError) console.error("[weekly-settle]", settleError);

    const { data: walletRows } = await sb.rpc("ensure_wallet", { p_user_id: user.id });
    const wallet = walletRows?.[0];

    const { data: matches } = await sb
      .from("matches")
      .select("winner, player1_id, player2_id")
      .or(`player1_id.eq.${user.id},player2_id.eq.${user.id}`)
      .limit(1000);

    let wins = 0;
    let draws = 0;
    for (const match of matches ?? []) {
      if (match.winner === "draw") {
        draws++;
        continue;
      }
      const winnerId = match.winner === "1" ? match.player1_id : match.player2_id;
      if (winnerId === user.id) wins++;
    }
    const games = matches?.length ?? 0;

    const { data: dailyRows } = await sb
      .from("daily_results")
      .select("day, won, shield_used")
      .eq("user_id", user.id)
      .order("day", { ascending: true })
      .limit(1000);

    return {
      profile,
      duel: {
        games,
        wins,
        draws,
        losses: Math.max(games - wins - draws, 0),
        winRate: games > 0 ? Math.round((wins / games) * 1000) / 10 : 0,
      },
      daily: computeDailyStats(
        (dailyRows ?? []).map((row) => ({
          day: row.day,
          won: row.won,
          shieldUsed: row.shield_used,
        })),
        todayInIstanbul(),
      ),
      wallet: {
        gold: wallet?.gold ?? 0,
        shields: wallet?.shields ?? 0,
      },
    };
  },
);

export const updateDisplayName = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ displayName: z.string().trim().min(1).max(32) }).parse(d))
  .handler(async ({ data }) => {
    const { sb, requireAuthUser, rateLimit } = await server();
    const user = await requireAuthUser();
    rateLimit(`profile:update:${user.id}`, 10, 60_000);

    const displayName = data.displayName.trim();
    const { error } = await sb
      .from("profiles")
      .upsert({ id: user.id, display_name: displayName }, { onConflict: "id" });

    if (error) throw new Error("UNKNOWN");
    return { displayName };
  });
