/**
 * Sunucu tarafı ortam değişkenleri.
 *
 * Cloudflare Workers'ta (`nodejs_compat`) değerler `process.env` üzerinden gelir.
 * Vite build sırasında `VITE_*` değerleri `import.meta.env` içine gömülür.
 * Bu dosya YALNIZCA sunucu kodunda import edilmelidir.
 */

const buildEnv = {
  url: import.meta.env?.VITE_SUPABASE_URL as string | undefined,
  publishable: (import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ??
    import.meta.env?.VITE_SUPABASE_ANON_KEY) as string | undefined,
};

function readProcessEnv(name: string): string | undefined {
  try {
    if (typeof process !== "undefined" && process.env && process.env[name]) {
      return process.env[name];
    }
  } catch {
    // process erişimi yoksa yoksay
  }
  return undefined;
}

function required(value: string | undefined, name: string): string {
  if (!value) {
    throw new Error(
      `[Supabase] ${name} tanımlı değil. Yerelde .dev.vars / .env, üretimde wrangler secret ile ayarlayın.`,
    );
  }
  return value;
}

export function supabaseUrl(): string {
  return required(
    readProcessEnv("SUPABASE_URL") ?? readProcessEnv("VITE_SUPABASE_URL") ?? buildEnv.url,
    "SUPABASE_URL",
  ).replace(/\/+$/, "");
}

export function supabasePublishableKey(): string {
  return required(
    readProcessEnv("SUPABASE_PUBLISHABLE_KEY") ??
      readProcessEnv("VITE_SUPABASE_PUBLISHABLE_KEY") ??
      readProcessEnv("VITE_SUPABASE_ANON_KEY") ??
      buildEnv.publishable,
    "SUPABASE_PUBLISHABLE_KEY",
  );
}

export function supabaseSecretKey(): string {
  return required(
    readProcessEnv("SUPABASE_SERVICE_ROLE_KEY") ??
      readProcessEnv("SUPABASE_SECRET_KEY") ??
      readProcessEnv("MY_SUPABASE_SERVICE_ROLE_KEY"),
    "SUPABASE_SERVICE_ROLE_KEY",
  );
}

/**
 * Yeni Supabase anahtarları (`sb_publishable_...`, `sb_secret_...`) opak
 * string'lerdir; JWT değildir. Bu anahtarlar `Authorization: Bearer` olarak
 * gönderilmemelidir, yalnızca `apikey` başlığında taşınır.
 */
export function isOpaqueSupabaseKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}
