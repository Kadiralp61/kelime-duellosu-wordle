import { getRequest } from "@tanstack/react-start/server";
import { supabasePublishableKey, supabaseUrl } from "@/lib/env.server";

export type AuthUser = {
  id: string;
  email: string | null;
  displayName: string;
};

type SupabaseAuthUser = {
  id?: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
};

function pickDisplayName(user: SupabaseAuthUser): string {
  const meta = user.user_metadata ?? {};
  const candidates = [meta.username, meta.full_name, meta.name, meta.display_name];
  for (const value of candidates) {
    if (typeof value === "string" && value.trim()) {
      return value.trim().slice(0, 32);
    }
  }
  const email = user.email ?? "";
  const prefix = email.split("@")[0];
  return (prefix || "Oyuncu").slice(0, 32);
}

function readBearerToken(): string | null {
  try {
    const request = getRequest();
    const header = request?.headers?.get("authorization") ?? "";
    if (!header.startsWith("Bearer ")) return null;
    const token = header.slice("Bearer ".length).trim();
    return token || null;
  } catch {
    return null;
  }
}

/**
 * Aynı izolat içinde kısa süreli oturum önbelleği.
 *
 * Oda sayfası sık sık durum yoklar; her istekte Supabase Auth'a gitmek
 * gereksiz yük ve gecikme yaratır. Token'lar zaten kendi süresiyle sınırlıdır.
 */
const USER_CACHE_TTL_MS = 60_000;
const userCache = new Map<string, { user: AuthUser; expiresAt: number }>();

function readCachedUser(token: string): AuthUser | null {
  const hit = userCache.get(token);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    userCache.delete(token);
    return null;
  }
  return hit.user;
}

function cacheUser(token: string, user: AuthUser): void {
  if (userCache.size > 2000) userCache.clear();
  userCache.set(token, { user, expiresAt: Date.now() + USER_CACHE_TTL_MS });
}

/**
 * İstekteki Supabase oturum JWT'sini doğrular ve kullanıcıyı döndürür.
 * Geçerli oturum yoksa `null`.
 */
export async function getAuthUser(): Promise<AuthUser | null> {
  const token = readBearerToken();
  if (!token) return null;

  const cached = readCachedUser(token);
  if (cached) return cached;

  let response: Response;
  try {
    response = await fetch(`${supabaseUrl()}/auth/v1/user`, {
      headers: {
        apikey: supabasePublishableKey(),
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    return null;
  }

  if (!response.ok) return null;

  const user = (await response.json()) as SupabaseAuthUser;
  if (!user?.id) return null;

  const authUser: AuthUser = {
    id: user.id,
    email: user.email ?? null,
    displayName: pickDisplayName(user),
  };
  cacheUser(token, authUser);
  return authUser;
}

/** Oturum yoksa `AUTH_REQUIRED` hatası fırlatır. */
export async function requireAuthUser(): Promise<AuthUser> {
  const user = await getAuthUser();
  if (!user) throw new Error("AUTH_REQUIRED");
  return user;
}
