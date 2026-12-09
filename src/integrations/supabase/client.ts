import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

/**
 * Tarayıcı (ve SSR) Supabase istemcisi.
 *
 * Sadece publishable/anon anahtarı kullanır. Oturum localStorage'da tutulur ve
 * otomatik yenilenir. Server function çağrılarına JWT `auth-attacher`
 * middleware'i tarafından eklenir.
 */
function isOpaqueKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

function createSupabaseFetch(supabaseKey: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );

    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    }

    headers.set("apikey", supabaseKey);

    // Opak anahtar Bearer olarak gönderilmez; oturum varsa supabase-js
    // gerçek kullanıcı JWT'sini Authorization başlığına koyar.
    if (isOpaqueKey(supabaseKey) && headers.get("authorization") === `Bearer ${supabaseKey}`) {
      headers.delete("authorization");
    }

    return fetch(input, { ...init, headers });
  };
}

function createSupabaseClient() {
  const url =
    import.meta.env.VITE_SUPABASE_URL ||
    (typeof process !== "undefined" ? process.env.SUPABASE_URL : undefined);
  const key =
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
    (typeof process !== "undefined"
      ? (process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY)
      : undefined);

  if (!url || !key) {
    throw new Error(
      "[Supabase] VITE_SUPABASE_URL ve VITE_SUPABASE_PUBLISHABLE_KEY/.env üzerinden tanımlanmalı.",
    );
  }

  return createClient<Database>(url, key, {
    global: { fetch: createSupabaseFetch(key) },
    auth: {
      storage: typeof window !== "undefined" ? window.localStorage : undefined,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

let _supabase: ReturnType<typeof createSupabaseClient> | undefined;

export const supabase = new Proxy({} as ReturnType<typeof createSupabaseClient>, {
  get(_, prop, receiver) {
    if (!_supabase) _supabase = createSupabaseClient();
    return Reflect.get(_supabase, prop, receiver);
  },
});
