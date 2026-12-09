import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  MAX_GUESSES,
  evaluateGuess,
  isTurkishWord,
  isValidWord,
  serializeResult,
  trUpper,
} from "./game";
import { computeDailyStats, todayInIstanbul, type DailyStats } from "./daily";
import { pickDailyTarget } from "./daily-words";

export type DailyGuess = { guess: string; result: string };

export type DailyState = {
  day: string;
  guesses: DailyGuess[];
  attempts: number;
  won: boolean;
  finished: boolean;
  target: string | null;
  stats: DailyStats;
  maxAttempts: number;
  serverNow: string;
};

const guestKeySchema = z
  .string()
  .trim()
  .min(8)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);

async function server() {
  const [{ supabaseAdmin }, { getAuthUser }, { rateLimit }] = await Promise.all([
    import("@/integrations/supabase/client.server"),
    import("@/integrations/supabase/auth.server"),
    import("@/lib/rate-limit.server"),
  ]);
  return { sb: supabaseAdmin, getAuthUser, rateLimit };
}

async function resolveIdentity(
  sb: Awaited<ReturnType<typeof server>>["sb"],
  getAuthUser: Awaited<ReturnType<typeof server>>["getAuthUser"],
  guestKey: string | undefined,
): Promise<{ playerKey: string; userId: string | null }> {
  const user = await getAuthUser();
  if (user) return { playerKey: `u:${user.id}`, userId: user.id };
  if (!guestKey) throw new Error("GUEST_KEY_REQUIRED");
  return { playerKey: `g:${guestKey}`, userId: null };
}

function parseGuesses(value: unknown): DailyGuess[] {
  if (!Array.isArray(value)) return [];
  const out: DailyGuess[] = [];
  for (const item of value) {
    if (item && typeof item === "object") {
      const guess = (item as Record<string, unknown>).guess;
      const result = (item as Record<string, unknown>).result;
      if (typeof guess === "string" && typeof result === "string" && /^[GYX]{5}$/.test(result)) {
        out.push({ guess, result });
      }
    }
  }
  return out;
}

async function loadStats(
  sb: Awaited<ReturnType<typeof server>>["sb"],
  playerKey: string,
  day: string,
): Promise<DailyStats> {
  const { data } = await sb
    .from("daily_results")
    .select("day, won")
    .eq("player_key", playerKey)
    .order("day", { ascending: true })
    .limit(400);
  return computeDailyStats(data ?? [], day);
}

function dailyError(error: { message?: string; details?: string | null } | null): string {
  const raw = `${error?.message ?? ""} ${error?.details ?? ""}`;
  if (raw.includes("DAILY_DONE")) return "DAILY_DONE";
  if (raw.includes("DAILY_TARGET_MISMATCH")) return "DAILY_TARGET_MISMATCH";
  return "UNKNOWN";
}

export const getDailyState = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ guestKey: guestKeySchema.optional() }).parse(d ?? {}))
  .handler(async ({ data }): Promise<DailyState> => {
    const { sb, getAuthUser } = await server();
    const identity = await resolveIdentity(sb, getAuthUser, data.guestKey);
    const day = todayInIstanbul();

    const { data: row } = await sb
      .from("daily_results")
      .select("target, guesses, won, attempts")
      .eq("player_key", identity.playerKey)
      .eq("day", day)
      .maybeSingle();

    const target = row?.target ?? pickDailyTarget(day);
    const guesses = parseGuesses(row?.guesses);
    const attempts = row?.attempts ?? 0;
    const won = row?.won ?? false;
    const finished = won || attempts >= MAX_GUESSES;
    const stats = await loadStats(sb, identity.playerKey, day);

    return {
      day,
      guesses,
      attempts,
      won,
      finished,
      target: finished ? target : null,
      stats,
      maxAttempts: MAX_GUESSES,
      serverNow: new Date().toISOString(),
    };
  });

export const submitDailyGuess = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        guess: z.string().trim().min(1).max(8),
        guestKey: guestKeySchema.optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { sb, getAuthUser, rateLimit } = await server();
    const identity = await resolveIdentity(sb, getAuthUser, data.guestKey);
    rateLimit(`daily:${identity.playerKey}`, 30, 60_000);

    const guess = trUpper(data.guess);
    if (!isValidWord(guess)) throw new Error("INVALID_WORD");
    if (!(await isTurkishWord(guess))) throw new Error("NOT_IN_DICTIONARY");

    const day = todayInIstanbul();

    const { data: existing } = await sb
      .from("daily_results")
      .select("target")
      .eq("player_key", identity.playerKey)
      .eq("day", day)
      .maybeSingle();

    const target = existing?.target ?? pickDailyTarget(day);
    const result = serializeResult(evaluateGuess(guess, target));
    const won = result === "GGGGG";

    const { data: rows, error } = await sb.rpc("append_daily_guess", {
      p_player_key: identity.playerKey,
      p_user_id: identity.userId,
      p_day: day,
      p_target: target,
      p_guess: guess,
      p_result: result,
      p_won: won,
    });

    if (error) throw new Error(dailyError(error));

    const row = rows?.[0];
    const attempts = row?.attempts ?? 1;
    const finished = row?.finished ?? (won || attempts >= MAX_GUESSES);

    return {
      result,
      correct: won,
      attempts,
      won: row?.won ?? won,
      finished,
      target: finished ? target : null,
    };
  });
