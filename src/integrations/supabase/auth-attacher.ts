import { createMiddleware } from "@tanstack/react-start";
import { supabase } from "./client";

/**
 * Tarayıcıda çalışır ve server function RPC çağrılarına Supabase oturum
 * JWT'sini ekler. `src/start.ts` içinde global functionMiddleware olarak
 * kayıtlıdır.
 */
export const attachSupabaseAuth = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return next({
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  },
);
