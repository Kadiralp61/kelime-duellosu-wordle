import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getAvatarById } from "@/config/avatars";
import type { WalletSummary } from "./wallet.functions";

export type AvatarState = {
  currentAvatarUrl: string | null;
  ownedAvatarIds: string[];
};

async function server() {
  const [{ supabaseAdmin }, { requireAuthUser }, { rateLimit }] = await Promise.all([
    import("@/integrations/supabase/client.server"),
    import("@/integrations/supabase/auth.server"),
    import("@/lib/rate-limit.server"),
  ]);
  return { sb: supabaseAdmin, requireAuthUser, rateLimit };
}

export const getMyAvatarState = createServerFn({ method: "POST" }).handler(
  async (): Promise<AvatarState> => {
    const { sb, requireAuthUser } = await server();
    const user = await requireAuthUser();

    const [{ data: profile }, ownedRes] = await Promise.all([
      sb.from("profiles").select("avatar_url").eq("id", user.id).maybeSingle(),
      sb.from("profile_avatars").select("avatar_id").eq("user_id", user.id),
    ]);

    // Tablo henüz yoksa (migration uygulanmadıysa) sahiplik listesini boş say.
    if (ownedRes.error) {
      console.error("[avatar:owned]", ownedRes.error);
    }

    return {
      currentAvatarUrl: (profile?.avatar_url as string | null) ?? null,
      ownedAvatarIds: (ownedRes.data ?? []).map((r: { avatar_id: string }) => r.avatar_id),
    };
  },
);

export const equipAvatar = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ avatarId: z.string().trim().min(1).max(64) }).parse(d))
  .handler(async ({ data }) => {
    const { sb, requireAuthUser, rateLimit } = await server();
    const user = await requireAuthUser();
    rateLimit(`profile:avatar:${user.id}`, 20, 60_000);

    const avatar = getAvatarById(data.avatarId);
    if (!avatar) throw new Error("INVALID_AVATAR");

    if (avatar.price > 0) {
      const { data: owned, error } = await sb
        .from("profile_avatars")
        .select("avatar_id")
        .eq("user_id", user.id)
        .eq("avatar_id", avatar.id)
        .maybeSingle();
      if (error) {
        console.error("[avatar:equip:owned]", error);
        throw new Error("UNKNOWN");
      }
      if (!owned) throw new Error("AVATAR_LOCKED");
    }

    const { error } = await sb
      .from("profiles")
      .upsert(
        { id: user.id, display_name: user.displayName, avatar_url: avatar.src },
        { onConflict: "id" },
      );

    if (error) {
      console.error("[avatar:equip]", error);
      throw new Error("UNKNOWN");
    }
    return { avatarUrl: avatar.src };
  });

export const buyAvatar = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ avatarId: z.string().trim().min(1).max(64) }).parse(d))
  .handler(async ({ data }): Promise<WalletSummary & { avatarUrl: string }> => {
    const { sb, requireAuthUser, rateLimit } = await server();
    const user = await requireAuthUser();
    rateLimit(`shop:avatar:${user.id}`, 10, 60_000);

    const avatar = getAvatarById(data.avatarId);
    if (!avatar) throw new Error("INVALID_AVATAR");
    if (avatar.price <= 0) throw new Error("AVATAR_FREE");

    const { data: rows, error } = await sb.rpc("buy_avatar", {
      p_user_id: user.id,
      p_avatar_id: avatar.id,
      p_avatar_src: avatar.src,
      p_cost: avatar.price,
    } as never);

    if (error) {
      const raw = `${error.message ?? ""} ${error.details ?? ""}`;
      if (raw.includes("INSUFFICIENT_GOLD")) throw new Error("INSUFFICIENT_GOLD");
      if (raw.includes("ALREADY_OWNED")) throw new Error("ALREADY_OWNED");
      console.error("[shop:avatar]", error);
      throw new Error("UNKNOWN");
    }

    const row = (rows as Array<{ gold: number; shields: number; avatar_url: string }> | null)?.[0];
    return {
      gold: row?.gold ?? 0,
      shields: row?.shields ?? 0,
      avatarUrl: row?.avatar_url ?? avatar.src,
    };
  });
