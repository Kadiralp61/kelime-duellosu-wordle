/** Misafir oyuncular için cihaz anahtarı (günlük mod istatistikleri). */
const GUEST_KEY = "kd_guest_key";

export function getGuestKey(): string {
  if (typeof window === "undefined") return "";
  let value = window.localStorage.getItem(GUEST_KEY);
  if (!value) {
    value =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    window.localStorage.setItem(GUEST_KEY, value);
  }
  return value;
}
