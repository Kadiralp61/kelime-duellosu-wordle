import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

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
};

const inputSchema = z.object({
  runId: z.string().uuid(),
  stagesPassed: z.number().int().min(0).max(15),
});

async function server() {
  const [{ supabaseAdmin }, { requireAuthUser }, { rateLimit }] = await Promise.all([
    import("@/integrations/supabase/client.server"),
    import("@/integrations/supabase/auth.server"),
    import("@/lib/rate-limit.server"),
  ]);
  return { sb: supabaseAdmin, requireAuthUser, rateLimit };
}

export const submitMarathonRun = createServerFn({ method: "POST" })
  .inputValidator((input: z.infer<typeof inputSchema>) => inputSchema.parse(input))
  .handler(async ({ data }): Promise<MarathonSubmitResult> => {
    const { sb, requireAuthUser, rateLimit } = await server();
    const user = await requireAuthUser();
    rateLimit(`marathon:submit:${user.id}`, 20, 60_000);

    const { data: rows, error } = await sb.rpc("submit_marathon_run", {
      p_user_id: user.id,
      p_run_id: data.runId,
      p_stages_passed: data.stagesPassed,
    });

    if (error) {
      console.error("[marathon:submit]", error);
      throw new Error("UNKNOWN");
    }

    const row = rows?.[0];
    return {
      stagesPassed: row?.stages_passed ?? data.stagesPassed,
      goldEarned: row?.gold_earned ?? 0,
      rewarded: row?.rewarded ?? false,
      rewardedRunsToday: row?.rewarded_runs_today ?? 0,
      totalGold: row?.total_gold ?? 0,
      totalShields: row?.total_shields ?? 0,
      xpEarned: (row as any)?.xp_earned ?? 0,
      totalXp: (row as any)?.total_xp ?? 0,
      level: (row as any)?.level ?? 1,
    };
  });
