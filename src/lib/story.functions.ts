import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { trUpper } from "./game";
import { canPlayStage, getStageConfig, type StoryStageProgress } from "./story";
import { isStoryGuessWord, pickStoryLength, pickStoryTarget } from "./story-words";
import type { PlayGuess, PlaySession } from "./play-session.server";

export type StoryProfileState = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  xp: number;
  level: number;
  story_stage: number;
  story_stars: Record<string, StoryStageProgress>;
  trophies: string[];
  gold: number;
};

export type StoryProgressPayload = {
  signedIn: boolean;
  profile: StoryProfileState | null;
};

export type StorySubmitResult = {
  stage: number;
  won: boolean;
  stars: number;
  bestStars: number;
  bestGuesses: number;
  storyStage: number;
  storyStars: Record<string, StoryStageProgress>;
  trophies: string[];
  xpEarned: number;
  goldEarned: number;
  totalXp: number;
  level: number;
  gold: number;
  shields: number;
};

async function server() {
  const [{ supabaseAdmin }, { getAuthUser, requireAuthUser }, { rateLimit }, session] = await Promise.all([
    import("@/integrations/supabase/client.server"),
    import("@/integrations/supabase/auth.server"),
    import("@/lib/rate-limit.server"),
    import("@/lib/play-session.server"),
  ]);
  return { sb: supabaseAdmin, getAuthUser, requireAuthUser, rateLimit, ...session };
}

function normalizeStars(value: unknown): Record<string, StoryStageProgress> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, StoryStageProgress> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const stageNum = Number(k);
    if (!Number.isInteger(stageNum) || stageNum < 1 || stageNum > 50) continue;
    if (!v || typeof v !== "object" || Array.isArray(v)) continue;
    const rec = v as Record<string, unknown>;
    const stars = Math.max(0, Math.min(3, Number(rec.stars ?? 0) || 0));
    const bestGuesses = Math.max(0, Math.min(99, Number(rec.bestGuesses ?? 0) || 0));
    out[String(stageNum)] = { stars, bestGuesses };
  }
  return out;
}

export const getStoryProgress = createServerFn({ method: "POST" }).handler(
  async (): Promise<StoryProgressPayload> => {
    const { sb, getAuthUser } = await server();
    const user = await getAuthUser();
    if (!user) return { signedIn: false, profile: null };

    const { data: row } = await sb
      .from("profiles")
      .select("id, display_name, avatar_url, xp, level, story_stage, story_stars, trophies")
      .eq("id", user.id)
      .maybeSingle();

    // Ensure wallet exists for header display
    const { data: walletRows } = await sb.rpc("ensure_wallet", { p_user_id: user.id });
    const wallet = walletRows?.[0];

    const profile: StoryProfileState = {
      id: row?.id ?? user.id,
      display_name: row?.display_name ?? user.displayName ?? "Oyuncu",
      avatar_url: row?.avatar_url ?? null,
      xp: row?.xp ?? 0,
      level: row?.level ?? 1,
      story_stage: row?.story_stage ?? 1,
      story_stars: normalizeStars(row?.story_stars),
      trophies: Array.isArray(row?.trophies) ? (row?.trophies as string[]) : [],
      gold: wallet?.gold ?? 0,
    };

    // If no profile row existed, create lightweight one.
    if (!row) {
      await sb.from("profiles").upsert({ id: user.id, display_name: profile.display_name }, { onConflict: "id" });
    }

    return { signedIn: true, profile };
  },
);

export type StoryStageStart = {
  sessionId: string;
  length: number;
  /** Yarıda bırakılan bölümde daha önce yapılmış tahminler. */
  guesses: PlayGuess[];
};

/**
 * Bölümü sunucuda başlatır. Açık bir oturum varsa onu döndürür; böylece
 * bölümden çıkıp yeniden girmek tahmin hakkını yenilemez.
 */
export const startStoryStage = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ stage: z.number().int().min(1).max(50) }).parse(d))
  .handler(async ({ data }): Promise<StoryStageStart> => {
    const { sb, requireAuthUser, rateLimit, playError, SESSION_COLUMNS } = await server();
    const user = await requireAuthUser();
    rateLimit(`story:start:${user.id}`, 30, 60_000);

    const { data: profile } = await sb
      .from("profiles")
      .select("story_stage, story_stars")
      .eq("id", user.id)
      .maybeSingle();
    const storyStars = normalizeStars(profile?.story_stars);
    const check = canPlayStage(data.stage, profile?.story_stage ?? 1, storyStars);
    if (!check.ok) throw new Error(check.reason ?? "STAGE_LOCKED");

    const { data: rows, error } = await sb
      .from("play_sessions")
      .select(SESSION_COLUMNS)
      .eq("user_id", user.id)
      .eq("mode", "story")
      .eq("stage", data.stage)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error) throw playError("story:start", error);

    const sessions = (rows ?? []) as PlaySession[];
    const toStart = (s: PlaySession): StoryStageStart => ({
      sessionId: s.id,
      length: [...s.target].length,
      guesses: s.guesses,
    });
    const open = sessions.find((s) => !s.finished);
    if (open) return toStart(open);

    // İlk denemede herkes aynı kelimeyi alır; sonraki denemelerde kelime değişir.
    const replay = sessions.length > 0 || Boolean(storyStars[String(data.stage)]);
    const target = pickStoryTarget({
      stage: data.stage,
      length: pickStoryLength(data.stage, getStageConfig(data.stage).lengths),
      attempt: replay ? 1 : 0,
      exclude: sessions.map((s) => s.target),
    });
    const { data: created, error: insertError } = await sb
      .from("play_sessions")
      .insert({ user_id: user.id, mode: "story", stage: data.stage, target })
      .select(SESSION_COLUMNS)
      .single();
    if (insertError) throw playError("story:start", insertError);
    return toStart(created as PlaySession);
  });

export const submitStoryGuess = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ sessionId: z.string().uuid(), guess: z.string().trim().min(5).max(8) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { sb, requireAuthUser, rateLimit, getOwnSession, recordGuess } = await server();
    const user = await requireAuthUser();
    rateLimit(`story:guess:${user.id}`, 60, 60_000);

    const session = await getOwnSession(sb, user.id, "story", data.sessionId);
    const guess = trUpper(data.guess);
    if (!isStoryGuessWord(guess, session.target.length)) throw new Error("NOT_IN_DICTIONARY");

    const { reward: raw, ...outcome } = await recordGuess(sb, user.id, session, guess);
    const reward: StorySubmitResult | null = raw
      ? {
          stage: Number(raw.stage),
          won: Boolean(raw.won),
          stars: Number(raw.stars ?? 0),
          bestStars: Number(raw.best_stars ?? 0),
          bestGuesses: Number(raw.best_guesses ?? 0),
          storyStage: Number(raw.story_stage ?? 1),
          storyStars: normalizeStars(raw.story_stars),
          trophies: Array.isArray(raw.trophies) ? (raw.trophies as string[]) : [],
          xpEarned: Number(raw.xp_earned ?? 0),
          goldEarned: Number(raw.gold_earned ?? 0),
          totalXp: Number(raw.total_xp ?? 0),
          level: Number(raw.level ?? 1),
          gold: Number(raw.gold ?? 0),
          shields: Number(raw.shields ?? 0),
        }
      : null;
    return { ...outcome, reward };
  });
