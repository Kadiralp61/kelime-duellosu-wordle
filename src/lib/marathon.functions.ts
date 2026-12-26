import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { isValidWord, trUpper } from "./game";
import { stageConfig } from "./marathon";
import { pickWord } from "./solo-words";

export type MarathonSubmitResult = {
  stagesPassed: number;
  goldEarned: number;
  rewarded: boolean;
  rewardedRunsToday: number;
  totalGold: number;
  totalShields: number;
  xpEarned: number;
  totalXp: number;
  level: number;
  /** Son aşamanın kelimesi (koşu bittiği için artık gösterilebilir). */
  target: string;
};

/** İstemci sayacı ile sunucu arasındaki ağ gecikmesi payı. */
const DEADLINE_GRACE_SECONDS = 5;

async function server() {
  const [{ supabaseAdmin }, { requireAuthUser }, { rateLimit }, session] = await Promise.all([
    import("@/integrations/supabase/client.server"),
    import("@/integrations/supabase/auth.server"),
    import("@/lib/rate-limit.server"),
    import("@/lib/play-session.server"),
  ]);
  return { sb: supabaseAdmin, requireAuthUser, rateLimit, ...session };
}

/** Aşamayı sunucuda başlatır; kelime seçimi ve süre sunucudadır. */
export const startMarathonStage = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ runId: z.string().uuid(), stage: z.number().int().min(1).max(500) }).parse(d),
  )
  .handler(async ({ data }): Promise<{ sessionId: string }> => {
    const { sb, requireAuthUser, rateLimit, playError } = await server();
    const user = await requireAuthUser();
    rateLimit(`marathon:start:${user.id}`, 30, 60_000);

    const { data: rows, error: readError } = await sb
      .from("play_sessions")
      .select("id, stage, target, won, attempts, finished")
      .eq("user_id", user.id)
      .eq("run_id", data.runId)
      .order("stage", { ascending: true });
    if (readError) throw playError("marathon:start", readError);

    const previous = rows ?? [];
    const last = previous[previous.length - 1];
    // İlk yanıt ağda kaybolduysa aynı aşamayı yeniden istemek koşuyu kilitlemesin.
    if (last && last.stage === data.stage && !last.finished && last.attempts === 0) {
      return { sessionId: last.id };
    }
    if (data.stage !== (last?.stage ?? 0) + 1 || (last && !last.won)) {
      throw new Error("STAGE_LOCKED");
    }

    const cfg = stageConfig(data.stage);
    const target = pickWord(
      cfg.length,
      cfg.difficulty,
      previous.map((r) => r.target),
    );
    const { data: created, error } = await sb
      .from("play_sessions")
      .insert({
        user_id: user.id,
        mode: "marathon",
        run_id: data.runId,
        stage: data.stage,
        target,
        deadline: new Date(
          Date.now() + (cfg.seconds + DEADLINE_GRACE_SECONDS) * 1000,
        ).toISOString(),
      })
      .select("id")
      .single();
    if (error) throw playError("marathon:start", error);
    return { sessionId: created.id };
  });

export const submitMarathonGuess = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ sessionId: z.string().uuid(), guess: z.string().trim().min(5).max(8) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { sb, requireAuthUser, rateLimit, getOwnSession, recordGuess } = await server();
    const user = await requireAuthUser();
    rateLimit(`marathon:guess:${user.id}`, 60, 60_000);

    const session = await getOwnSession(sb, user.id, "marathon", data.sessionId);
    const guess = trUpper(data.guess);
    if (!isValidWord(guess, session.target.length)) throw new Error("INVALID_WORD");

    const { result, won, finished } = await recordGuess(sb, user.id, session, guess);
    return { result, won, finished };
  });

/** Koşuyu bitirir. Geçilen aşama sayısı istemciden alınmaz, oturumlardan sayılır. */
export const finishMarathonRun = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ runId: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<MarathonSubmitResult> => {
    const { sb, requireAuthUser, rateLimit, playError } = await server();
    const user = await requireAuthUser();
    rateLimit(`marathon:submit:${user.id}`, 20, 60_000);

    const { data: raw, error } = await sb.rpc("finish_marathon_run", {
      p_user_id: user.id,
      p_run_id: data.runId,
    });
    if (error) throw playError("marathon:submit", error);

    const row = (raw ?? {}) as Record<string, unknown>;
    return {
      stagesPassed: Number(row.stages_passed ?? 0),
      goldEarned: Number(row.gold_earned ?? 0),
      rewarded: Boolean(row.rewarded),
      rewardedRunsToday: Number(row.rewarded_runs_today ?? 0),
      totalGold: Number(row.total_gold ?? 0),
      totalShields: Number(row.total_shields ?? 0),
      xpEarned: Number(row.xp_earned ?? 0),
      totalXp: Number(row.total_xp ?? 0),
      level: Number(row.level ?? 1),
      target: String(row.target ?? ""),
    };
  });
