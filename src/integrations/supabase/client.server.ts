import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";
import {
  isOpaqueSupabaseKey,
  supabaseSecretKey,
  supabaseUrl,
} from "@/lib/env.server";

/**
 * Service-role Supabase istemcisi. RLS'i atlar; YALNIZCA sunucu tarafında
 * (server function / server route) kullanılmalıdır.
 *
 * Önemli: İstemciye asla sızdırılmamalı. Anon/publishable anahtara geri
 * düşme YOKTUR; eksik yapılandırma açıkça hata verir.
 */
function createSupabaseFetch(supabaseKey: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );

    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    }

    headers.set("apikey", supabaseKey);

    if (isOpaqueSupabaseKey(supabaseKey)) {
      // Yeni opak anahtarlar Bearer token değildir.
      if (headers.get("authorization") === `Bearer ${supabaseKey}`) {
        headers.delete("authorization");
      }
    } else {
      // Eski JWT tabanlı service_role anahtarları için.
      headers.set("Authorization", `Bearer ${supabaseKey}`);
    }

    return fetch(input, { ...init, headers });
  };
}

function createSupabaseAdminClient() {
  const url = supabaseUrl();
  const key = supabaseSecretKey();

  return createClient<Database>(url, key, {
    global: { fetch: createSupabaseFetch(key) },
    auth: {
      storage: undefined,
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

let _supabaseAdmin: ReturnType<typeof createSupabaseAdminClient> | undefined;

export const supabaseAdmin = new Proxy({} as ReturnType<typeof createSupabaseAdminClient>, {
  get(_, prop, receiver) {
    if (!_supabaseAdmin) _supabaseAdmin = createSupabaseAdminClient();
    return Reflect.get(_supabaseAdmin, prop, receiver);
  },
});
