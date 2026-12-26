import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { evaluateGuess, isTurkishWord, isValidWord, serializeResult, trUpper } from "./game";
import type { Tables } from "@/integrations/supabase/types";

const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function genCode(): string {
  let out = "";
  for (let i = 0; i < 5; i++) {
    out += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  }
  return out;
}

const KNOWN_ERROR_CODES = [
  "AUTH_REQUIRED",
  "RATE_LIMITED",
  "ROOM_NOT_FOUND",
  "ROOM_FULL",
  "NOT_MEMBER",
  "WORD_PHASE_OVER",
  "WORD_ALREADY_SET",
  "GAME_NOT_ACTIVE",
  "GAME_NOT_FINISHED",
  "NOT_YOUR_TURN",
  "TURN_EXPIRED",
  "NO_GUESSES_LEFT",
  "OPPONENT_WORD_MISSING",
  "OPPONENT_LEFT",
  "NOT_WAITING",
  "NOT_EXPIRED",
  "ROOM_CREATE_FAILED",
  "UNKNOWN",
] as const;

const KNOWN = new Set<string>(KNOWN_ERROR_CODES);

/** Supabase hata mesajından bilinen hata kodunu çıkarır. */
function canonical(error: { message?: string; details?: string | null } | null): string {
  const raw = `${error?.message ?? ""} ${error?.details ?? ""}`;
  for (const code of KNOWN_ERROR_CODES) {
    if (raw.includes(code)) return code;
  }
  // Bilinmeyen veritabanı hatasını kaybetme: Workers günlüklerinde görünsün.
  console.error("[supabase-rpc]", error);
  return "UNKNOWN";
}

async function server() {
  const [{ supabaseAdmin }, { requireAuthUser, getAuthUser }, { rateLimit }] = await Promise.all([
    import("@/integrations/supabase/client.server"),
    import("@/integrations/supabase/auth.server"),
    import("@/lib/rate-limit.server"),
  ]);
  return { sb: supabaseAdmin, requireAuthUser, getAuthUser, rateLimit };
}

type RoomRow = Tables<"rooms">;

export type RoomStatus = "waiting" | "setting" | "playing" | "finished" | "abandoned";

export type RoomView = {
  id: string;
  code: string;
  status: RoomStatus;
  player1_name: string | null;
  player2_name: string | null;
  player1_avatar: string | null;
  player2_avatar: string | null;
  player1_level: number;
  player2_level: number;
  player1_word_set: boolean;
  player2_word_set: boolean;
  turn: number;
  winner: string | null;
  rematch_p1: boolean;
  rematch_p2: boolean;
  turn_deadline: string | null;
  match_no: number;
  closed_reason: string | null;
  created_at: string;
};

export type GuessView = {
  id: string;
  player_num: number;
  guess_no: number;
  guess: string;
  result: string;
  created_at: string;
};

export type RoomState = {
  room: RoomView | null;
  me: 1 | 2 | 0;
  guesses: GuessView[];
  revealed: { player1_word: string | null; player2_word: string | null } | null;
  requiresAuth: boolean;
  serverNow: string;
};

function toRoomView(
  room: RoomRow,
  playerProfiles: Map<string, { avatar_url: string | null; level: number }> = new Map(),
): RoomView {
  return {
    id: room.id,
    code: room.code,
    status: room.status as RoomStatus,
    player1_name: room.player1_name,
    player2_name: room.player2_name,
    player1_avatar: playerProfiles.get(String(room.player1_id))?.avatar_url ?? null,
    player2_avatar: playerProfiles.get(String(room.player2_id))?.avatar_url ?? null,
    player1_level: playerProfiles.get(String(room.player1_id))?.level ?? 1,
    player2_level: playerProfiles.get(String(room.player2_id))?.level ?? 1,
    player1_word_set: room.player1_word_set,
    player2_word_set: room.player2_word_set,
    turn: room.turn,
    winner: room.winner,
    rematch_p1: room.rematch_p1,
    rematch_p2: room.rematch_p2,
    turn_deadline: room.turn_deadline,
    match_no: room.match_no,
    closed_reason: room.closed_reason,
    created_at: room.created_at,
  };
}

async function resolveDisplayName(
  sb: Awaited<ReturnType<typeof server>>["sb"],
  user: { id: string; displayName: string },
): Promise<string> {
  const { data } = await sb.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  const name = (data?.display_name ?? user.displayName ?? "").trim().slice(0, 32);
  return name || "Oyuncu";
}

const roomIdSchema = z.string().uuid();
const wordSchema = z.string().trim().min(1).max(8);
const codeSchema = z
  .string()
  .trim()
  .min(4)
  .max(12)
  .transform((value) => trUpper(value));

export const createRoom = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({}).parse(d ?? {}))
  .handler(async () => {
    const { sb, requireAuthUser, rateLimit } = await server();
    const user = await requireAuthUser();
    rateLimit(`room:create:${user.id}`, 5, 10 * 60_000);

    const name = await resolveDisplayName(sb, user);

    for (let attempt = 0; attempt < 8; attempt++) {
      const code = genCode();
      const { data, error } = await sb.rpc("create_room", {
        p_code: code,
        p_player_id: user.id,
        p_name: name,
      });

      if (!error && data?.[0]) {
        return { code: data[0].room_code };
      }

      const message = error?.message ?? "";
      if (message.includes("duplicate") || message.includes("unique")) continue;
      throw new Error(canonical(error));
    }

    throw new Error("ROOM_CREATE_FAILED");
  });

export const joinRoom = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: codeSchema }).parse(d))
  .handler(async ({ data }) => {
    const { sb, requireAuthUser, rateLimit } = await server();
    const user = await requireAuthUser();
    rateLimit(`room:join:${user.id}`, 20, 10 * 60_000);

    const name = await resolveDisplayName(sb, user);
    const { data: rows, error } = await sb.rpc("join_room", {
      p_code: data.code,
      p_player_id: user.id,
      p_name: name,
    });

    if (error) throw new Error(canonical(error));
    const row = rows?.[0];
    if (!row) throw new Error("ROOM_NOT_FOUND");
    return { code: row.room_code };
  });

export const submitWord = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ roomId: roomIdSchema, word: wordSchema }).parse(d))
  .handler(async ({ data }) => {
    const { sb, requireAuthUser, rateLimit } = await server();
    const user = await requireAuthUser();
    rateLimit(`room:word:${user.id}`, 15, 60_000);

    const word = trUpper(data.word);
    if (!isValidWord(word)) throw new Error("INVALID_WORD");
    if (!(await isTurkishWord(word))) throw new Error("NOT_IN_DICTIONARY");

    const { error } = await sb.rpc("submit_word", {
      p_room_id: data.roomId,
      p_player_id: user.id,
      p_word: word,
    });
    if (error) throw new Error(canonical(error));
    return { ok: true as const };
  });

export const submitGuess = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ roomId: roomIdSchema, guess: wordSchema }).parse(d))
  .handler(async ({ data }) => {
    const { sb, requireAuthUser, rateLimit } = await server();
    const user = await requireAuthUser();
    rateLimit(`room:guess:${user.id}`, 40, 60_000);

    const guess = trUpper(data.guess);
    if (!isValidWord(guess)) throw new Error("INVALID_WORD");
    if (!(await isTurkishWord(guess))) throw new Error("NOT_IN_DICTIONARY");

    // Hedef kelimeyi yalnızca sunucu tarafında al; istemciye gönderme.
    const { data: beginRows, error: beginError } = await sb.rpc("begin_guess", {
      p_room_id: data.roomId,
      p_player_id: user.id,
      p_guess: guess,
    });
    if (beginError) throw new Error(canonical(beginError));

    const begin = beginRows?.[0];
    if (!begin) throw new Error("GAME_NOT_ACTIVE");

    const result = serializeResult(evaluateGuess(guess, begin.target_word));

    const { data: commitRows, error: commitError } = await sb.rpc("commit_guess", {
      p_room_id: data.roomId,
      p_player_id: user.id,
      p_guess: guess,
      p_result: result,
    });
    if (commitError) throw new Error(canonical(commitError));

    const commit = commitRows?.[0];
    return {
      result,
      correct: result === "GGGGG",
      status: commit?.status ?? "playing",
      winner: commit?.winner ?? null,
      turn: commit?.turn ?? 1,
      guessNo: begin.guess_no,
    };
  });

export const claimTimeout = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ roomId: roomIdSchema }).parse(d))
  .handler(async ({ data }) => {
    const { sb, requireAuthUser } = await server();
    const user = await requireAuthUser();

    const { data: rows, error } = await sb.rpc("claim_timeout", {
      p_room_id: data.roomId,
      p_player_id: user.id,
    });
    if (error) throw new Error(canonical(error));

    const row = rows?.[0];
    return { turn: row?.turn ?? 1, turnDeadline: row?.turn_deadline ?? null };
  });

export const leaveRoom = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ roomId: roomIdSchema }).parse(d))
  .handler(async ({ data }) => {
    const { sb, requireAuthUser, rateLimit } = await server();
    const user = await requireAuthUser();
    rateLimit(`room:leave:${user.id}`, 20, 60_000);

    const { error } = await sb.rpc("leave_room", {
      p_room_id: data.roomId,
      p_player_id: user.id,
    });
    if (error) throw new Error(canonical(error));
    return { ok: true as const };
  });

export const requestRematch = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ roomId: roomIdSchema }).parse(d))
  .handler(async ({ data }) => {
    const { sb, requireAuthUser, rateLimit } = await server();
    const user = await requireAuthUser();
    rateLimit(`room:rematch:${user.id}`, 20, 60_000);

    const { data: rows, error } = await sb.rpc("request_rematch", {
      p_room_id: data.roomId,
      p_player_id: user.id,
    });
    if (error) throw new Error(canonical(error));
    return { reset: rows?.[0]?.reset ?? false };
  });

/**
 * Oda durumunu ve tahmin geçmişini döndürür.
 * - Üye olmayan / giriş yapmamış kullanıcıya gizli veri verilmez.
 * - Gizli kelimeler yalnızca oyun bittiğinde ve yalnızca oyunculara açılır.
 */
async function getPlayerProfiles(
  sb: Awaited<ReturnType<typeof server>>["sb"],
  room: RoomRow,
): Promise<Map<string, { avatar_url: string | null; level: number }>> {
  const ids = [room.player1_id, room.player2_id].filter(
    (v): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v),
  );
  const out = new Map<string, { avatar_url: string | null; level: number }>();
  if (ids.length === 0) return out;
  const { data } = await sb.from("profiles").select("id, avatar_url, level").in("id", ids);
  for (const r of data ?? []) out.set(r.id, { avatar_url: r.avatar_url, level: r.level ?? 1 });
  return out;
}

export const getRoomState = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: codeSchema }).parse(d))
  .handler(async ({ data }): Promise<RoomState> => {
    const { sb, getAuthUser } = await server();
    const serverNow = new Date().toISOString();

    const { data: room } = await sb.from("rooms").select("*").eq("code", data.code).maybeSingle();

    if (!room) {
      return { room: null, me: 0, guesses: [], revealed: null, requiresAuth: false, serverNow };
    }

    const user = await getAuthUser();
    const me: 1 | 2 | 0 = !user
      ? 0
      : room.player1_id === user.id
        ? 1
        : room.player2_id === user.id
          ? 2
          : 0;

    if (!user) {
      return {
        room: toRoomView(room, await getPlayerProfiles(sb, room)),
        me: 0,
        guesses: [],
        revealed: null,
        requiresAuth: true,
        serverNow,
      };
    }

    if (me === 0) {
      return {
        room: toRoomView(room, await getPlayerProfiles(sb, room)),
        me: 0,
        guesses: [],
        revealed: null,
        requiresAuth: false,
        serverNow,
      };
    }

    const { data: guesses } = await sb
      .from("guesses")
      .select("id, player_num, guess_no, guess, result, created_at")
      .eq("room_id", room.id)
      .order("created_at", { ascending: true });

    let revealed: RoomState["revealed"] = null;
    if (room.status === "finished") {
      const { data: secret } = await sb
        .from("room_secrets")
        .select("player1_word, player2_word")
        .eq("room_id", room.id)
        .maybeSingle();
      revealed = {
        player1_word: secret?.player1_word ?? null,
        player2_word: secret?.player2_word ?? null,
      };
    }

    return {
      room: toRoomView(room, await getPlayerProfiles(sb, room)),
      me,
      guesses: guesses ?? [],
      revealed,
      requiresAuth: false,
      serverNow,
    };
  });
