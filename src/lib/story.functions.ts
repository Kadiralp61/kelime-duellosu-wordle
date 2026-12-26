import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { clampStage, type StoryStageProgress } from "./story";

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
  const [{ supabaseAdmin }, { getAuthUser, requireAuthUser }, { rateLimit }] = await Promise.all([
    import("@/integrations/supabase/client.server"),
    import("@/integrations/supabase/auth.server"),
    import("@/lib/rate-limit.server"),
  ]);
  return { sb: supabaseAdmin, getAuthUser, requireAuthUser, rateLimit };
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

export const submitStoryStageResult = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        stage: z.number().int().min(1).max(50),
        won: z.boolean(),
        guesses: z.number().int().min(1).max(6),
      })
      .parse(d),
  )
  .handler(async ({ data }): Promise<StorySubmitResult> => {
    const { sb, requireAuthUser, rateLimit } = await server();
    const user = await requireAuthUser();
    rateLimit(`story:submit:${user.id}`, 30, 60_000);

    const { data: rows, error } = await sb.rpc("submit_story_result", {
      p_user_id: user.id,
      p_stage: clampStage(data.stage),
      p_won: data.won,
      p_guesses: data.guesses,
    });

    if (error) {
      const raw = `${error.message ?? ""} ${error.details ?? ""}`;
      if (raw.includes("STAGE_LOCKED")) throw new Error("Bu bölüm henüz kilitli.");
      if (raw.includes("REALM_GATE_LOCKED")) throw new Error("Önceki diyardan yeterli yıldız toplamalısın.");
      console.error("[story:submit]", error);
      throw new Error("UNKNOWN");
    }

    const row = rows?.[0];
    return {
      stage: row?.stage ?? data.stage,
      won: row?.won ?? data.won,
      stars: row?.stars ?? 0,
      bestStars: row?.best_stars ?? 0,
      bestGuesses: row?.best_guesses ?? 0,
      storyStage: row?.story_stage ?? 1,
      storyStars: normalizeStars(row?.story_stars),
      trophies: Array.isArray(row?.trophies) ? (row?.trophies as string[]) : [],
      xpEarned: row?.xp_earned ?? 0,
      goldEarned: row?.gold_earned ?? 0,
      totalXp: row?.total_xp ?? 0,
      level: row?.level ?? 1,
      gold: row?.gold ?? 0,
      shields: row?.shields ?? 0,
    };
  });
