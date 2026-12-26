import { createServerFn } from "@tanstack/react-start";
import { todayInIstanbul } from "./daily";

export type WheelRewardKey =
  | "gold_10"
  | "gold_20"
  | "gold_35"
  | "gold_50"
  | "gold_100"
  | "shield_1"
  | "xp_100"
  | "xp_500";

export type WheelReward = {
  key: WheelRewardKey;
  label: string;
  gold: number;
  shields: number;
  xp: number;
  weight: number;
  tone: "purple" | "purple2" | "gold" | "lilac" | "lilacDark" | "teal";
};

export const WHEEL_REWARDS: WheelReward[] = [
  { key: "gold_10", label: "10 Altın", gold: 10, shields: 0, xp: 0, weight: 28, tone: "purple" },
  { key: "gold_20", label: "20 Altın", gold: 20, shields: 0, xp: 0, weight: 22, tone: "purple2" },
  { key: "gold_35", label: "35 Altın", gold: 35, shields: 0, xp: 0, weight: 13, tone: "purple" },
  { key: "gold_50", label: "50 Altın", gold: 50, shields: 0, xp: 0, weight: 8, tone: "purple2" },
  { key: "gold_100", label: "100 Altın", gold: 100, shields: 0, xp: 0, weight: 1, tone: "gold" },
  { key: "shield_1", label: "1 Seri Kalkanı", gold: 0, shields: 1, xp: 0, weight: 6, tone: "teal" },
  { key: "xp_100", label: "100 XP", gold: 0, shields: 0, xp: 100, weight: 18, tone: "lilacDark" },
  { key: "xp_500", label: "500 XP", gold: 0, shields: 0, xp: 500, weight: 4, tone: "lilac" },
];

const TOTAL_WEIGHT = WHEEL_REWARDS.reduce((s, r) => s + r.weight, 0);

export type DailyWheelState = {
  signedIn: boolean;
  canSpin: boolean;
  day: string;
  reward: { key: WheelRewardKey; label: string; gold: number; shields: number; xp: number } | null;
};

export type DailyWheelSpinResult = {
  ok: boolean;
  alreadySpun: boolean;
  day: string;
  reward: { key: WheelRewardKey; label: string; gold: number; shields: number; xp: number };
  balances: { gold: number; shields: number; xp: number; level: number };
};

function pickWeighted(): WheelReward {
  let roll = Math.random() * TOTAL_WEIGHT;
  for (const reward of WHEEL_REWARDS) {
    roll -= reward.weight;
    if (roll < 0) return reward;
  }
  return WHEEL_REWARDS[0];
}

async function server() {
  const [{ supabaseAdmin }, { getAuthUser, requireAuthUser }, { rateLimit }] = await Promise.all([
    import("@/integrations/supabase/client.server"),
    import("@/integrations/supabase/auth.server"),
    import("@/lib/rate-limit.server"),
  ]);
  return { sb: supabaseAdmin as any, getAuthUser, requireAuthUser, rateLimit };
}

export const getDailyWheelState = createServerFn({ method: "POST" }).handler(
  async (): Promise<DailyWheelState> => {
    const { sb, getAuthUser } = await server();
    const user = await getAuthUser();
    const day = todayInIstanbul();
    if (!user) return { signedIn: false, canSpin: false, day, reward: null };

    const { data, error } = await sb
      .from("daily_wheel_spins")
      .select("reward_key, reward_label, gold_delta, shield_delta, xp_delta")
      .eq("user_id", user.id)
      .eq("day", day)
      .maybeSingle();

    if (error) {
      // Table may not exist yet; fail open as "can spin" so UI still works after SQL is applied.
      console.error("[wheel:state]", error);
      return { signedIn: true, canSpin: true, day, reward: null };
    }

    if (!data) return { signedIn: true, canSpin: true, day, reward: null };
    return {
      signedIn: true,
      canSpin: false,
      day,
      reward: {
        key: data.reward_key as WheelRewardKey,
        label: data.reward_label,
        gold: data.gold_delta ?? 0,
        shields: data.shield_delta ?? 0,
        xp: data.xp_delta ?? 0,
      },
    };
  },
);

export const spinDailyWheel = createServerFn({ method: "POST" }).handler(
  async (): Promise<DailyWheelSpinResult> => {
    const { sb, requireAuthUser, rateLimit } = await server();
    const user = await requireAuthUser();
    rateLimit(`wheel:spin:${user.id}`, 8, 60_000);

    const day = todayInIstanbul();
    const picked = pickWeighted();

    const { data, error } = await sb.rpc("spin_daily_wheel", {
      p_user_id: user.id,
      p_day: day,
      p_reward_key: picked.key,
      p_reward_label: picked.label,
      p_gold: picked.gold,
      p_shields: picked.shields,
      p_xp: picked.xp,
    });

    if (error) {
      const raw = `${error.message ?? ""} ${error.details ?? ""}`;
      if (raw.includes("AUTH_REQUIRED")) throw new Error("AUTH_REQUIRED");
      console.error("[wheel:spin]", error);
      throw new Error("WHEEL_UNAVAILABLE");
    }

    const row = Array.isArray(data) ? data[0] : data;
    const reward = {
      key: (row?.reward_key ?? picked.key) as WheelRewardKey,
      label: row?.reward_label ?? picked.label,
      gold: Number(row?.gold_delta ?? picked.gold),
      shields: Number(row?.shield_delta ?? picked.shields),
      xp: Number(row?.xp_delta ?? picked.xp),
    };

    return {
      ok: true,
      alreadySpun: Boolean(row?.already_spun),
      day,
      reward,
      balances: {
        gold: Number(row?.gold ?? 0),
        shields: Number(row?.shields ?? 0),
        xp: Number(row?.total_xp ?? 0),
        level: Number(row?.level ?? 1),
      },
    };
  },
);
