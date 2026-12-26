import { useSyncExternalStore } from "react";

/**
 * /story harita görünümü normal sayfa kaydırmasını kullanırken,
 * oyun ekranında (__root ve bottom-nav) oyun kipi chrome'una geçmek için
 * kullanılan hafif istemci bayrağı.
 */
let storyPlaying = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return storyPlaying;
}

export function setStoryPlaying(value: boolean) {
  if (storyPlaying === value) return;
  storyPlaying = value;
  for (const listener of listeners) listener();
}

export function useStoryPlaying() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
