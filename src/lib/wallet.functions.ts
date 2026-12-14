import { createServerFn } from "@tanstack/react-start";

export type WalletSummary = {
  gold: number;
  shields: number;
};

export type CoinLedgerRow = {
  id: string;
  gold_delta: number;
  shield_delta: number;
  reason: string;
  created_at: string;
};

export type WalletPayload = {
  wallet: WalletSummary;
  history: CoinLedgerRow[];
  shieldCost: number;
};

export const SHIELD_COST = 120;

async function server() {
  const [{ supabaseAdmin }, { requireAuthUser }, { rateLimit }] = await Promise.all([
    import("@/integrations/supabase/client.server"),
    import("@/integrations/supabase/auth.server"),
    import("@/lib/rate-limit.server"),
  ]);
  return { sb: supabaseAdmin, requireAuthUser, rateLimit };
}

async function ensureWeeklyRewards(sb: Awaited<ReturnType<typeof server>>["sb"]): Promise<void> {
  const { error } = await sb.rpc("settle_week_istanbul", { p_week_start: null });
  if (error) console.error("[weekly-settle]", error);
}

export const getMyWallet = createServerFn({ method: "POST" }).handler(
  async (): Promise<WalletPayload> => {
    const { sb, requireAuthUser } = await server();
    const user = await requireAuthUser();

    await ensureWeeklyRewards(sb);

    const { data: walletRows, error: walletError } = await sb.rpc("ensure_wallet", {
      p_user_id: user.id,
    });
    if (walletError) {
      console.error("[wallet]", walletError);
      throw new Error("UNKNOWN");
    }

    const { data: history } = await sb
      .from("coin_ledger")
      .select("id, gold_delta, shield_delta, reason, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(25);

    const wallet = walletRows?.[0];

    return {
      wallet: {
        gold: wallet?.gold ?? 0,
        shields: wallet?.shields ?? 0,
      },
      history: (history ?? []) as CoinLedgerRow[],
      shieldCost: SHIELD_COST,
    };
  },
);

export const buyStreakShield = createServerFn({ method: "POST" }).handler(
  async (): Promise<WalletSummary> => {
    const { sb, requireAuthUser, rateLimit } = await server();
    const user = await requireAuthUser();
    rateLimit(`shop:shield:${user.id}`, 5, 60_000);

    const { data, error } = await sb.rpc("buy_streak_shield", {
      p_user_id: user.id,
      p_cost: SHIELD_COST,
    });

    if (error) {
      const raw = `${error.message ?? ""} ${error.details ?? ""}`;
      if (raw.includes("INSUFFICIENT_GOLD")) throw new Error("INSUFFICIENT_GOLD");
      console.error("[shop:shield]", error);
      throw new Error("UNKNOWN");
    }

    const row = data?.[0];
    return { gold: row?.gold ?? 0, shields: row?.shields ?? 0 };
  },
);
