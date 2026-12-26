import { createServerFn } from "@tanstack/react-start";

const ANON_NAME = "Silinmiş Oyuncu";

function anonId(): string {
  return `deleted-${crypto.randomUUID()}`;
}

/**
 * Hesabı ve ilişkili tüm verileri kalıcı olarak siler.
 * Yalnızca oturum açmış kullanıcı kendi hesabını silebilir.
 */
export const deleteMyAccount = createServerFn({ method: "POST" }).handler(async () => {
  const [{ supabaseAdmin }, { requireAuthUser }, { rateLimit }] = await Promise.all([
    import("@/integrations/supabase/client.server"),
    import("@/integrations/supabase/auth.server"),
    import("@/lib/rate-limit.server"),
  ]);
  const sb = supabaseAdmin;
  const user = await requireAuthUser();
  rateLimit(`account:delete:${user.id}`, 3, 60_000);

  // Metin olarak tutulan oyuncu kimliklerini/adlarını anonimleştir
  // (bu sütunlarda auth.users'a FK olmadığı için cascade temizlemez).
  const anonymizations = [
    sb.from("rooms").update({ player1_id: anonId(), player1_name: ANON_NAME }).eq("player1_id", user.id),
    sb.from("rooms").update({ player2_id: anonId(), player2_name: ANON_NAME }).eq("player2_id", user.id),
    sb.from("matches").update({ player1_id: anonId(), player1_name: ANON_NAME }).eq("player1_id", user.id),
    sb.from("matches").update({ player2_id: anonId(), player2_name: ANON_NAME }).eq("player2_id", user.id),
    sb.from("daily_results").update({ player_key: anonId() }).eq("user_id", user.id),
    sb.from("weekly_awards").update({ display_name: ANON_NAME }).eq("user_id", user.id),
  ];

  for (const [i, result] of (await Promise.allSettled(anonymizations)).entries()) {
    if (result.status === "rejected" || result.value.error) {
      console.error("[account:delete] anonimleştirme hatası", i, result);
    }
  }

  // auth.users silinince FK'lı tüm tablolar (profiles, wallets, coin_ledger,
  // profile_avatars, profile_xp_ledger, daily_results.user_id, weekly_awards.user_id)
  // mevcut cascade / set null kurallarıyla temizlenir.
  const { error } = await sb.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[account:delete] deleteUser hatası", error);
    throw new Error("DELETE_FAILED");
  }

  return { deleted: true };
});
