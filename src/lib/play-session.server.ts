/**
 * Hikâye ve maraton için sunucu taraflı oyun oturumu yardımcıları.
 * Hedef kelime oturum bitene kadar istemciye gönderilmez.
 */
import { evaluateGuess, serializeResult } from "./game";

type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];

export type PlayGuess = { guess: string; result: string };

export type PlaySession = {
  id: string;
  target: string;
  guesses: PlayGuess[];
  finished: boolean;
  won: boolean;
  deadline: string | null;
};

export const SESSION_COLUMNS = "id, target, guesses, finished, won, deadline";

const CODES = [
  "SESSION_NOT_FOUND",
  "SESSION_DONE",
  "TIME_UP",
  "STAGE_LOCKED",
  "REALM_GATE_LOCKED",
] as const;

export function playError(
  scope: string,
  error: { message?: string; details?: string | null },
): Error {
  const raw = `${error.message ?? ""} ${error.details ?? ""}`;
  const code = CODES.find((c) => raw.includes(c));
  if (!code) console.error(`[${scope}]`, error);
  return new Error(code ?? "UNKNOWN");
}

export async function getOwnSession(
  sb: Admin,
  userId: string,
  mode: "story" | "marathon",
  sessionId: string,
): Promise<PlaySession> {
  const { data, error } = await sb
    .from("play_sessions")
    .select(SESSION_COLUMNS)
    .eq("id", sessionId)
    .eq("user_id", userId)
    .eq("mode", mode)
    .maybeSingle();
  if (error) throw playError(`${mode}:session`, error);
  if (!data) throw new Error("SESSION_NOT_FOUND");
  return data as PlaySession;
}

/** Tahmini değerlendirir ve atomik olarak kaydeder. */
export async function recordGuess(sb: Admin, userId: string, session: PlaySession, guess: string) {
  const result = serializeResult(evaluateGuess(guess, session.target));
  const { data, error } = await sb.rpc("play_guess", {
    p_user_id: userId,
    p_session_id: session.id,
    p_guess: guess,
    p_result: result,
  });
  if (error) throw playError("play:guess", error);
  const outcome = data as {
    won: boolean;
    finished: boolean;
    reward: Record<string, unknown> | null;
  };
  return { result, ...outcome, target: outcome.finished ? session.target : null };
}
