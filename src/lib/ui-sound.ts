/**
 * Arayüz sesleri: harici ses dosyası indirmeden Web Audio API ile üretilir.
 * Tarayıcılar ilk kullanıcı etkileşiminden önce ses başlatılmasına izin
 * vermediği için AudioContext ilk tıklamada oluşturulur.
 */

const STORAGE_KEY = "kelime-duellosu:sound-enabled";
export const SOUND_CHANGE_EVENT = "ui-sound-change";

type SoundKind = "tap" | "confirm" | "toggle-on" | "toggle-off";

type Preset = {
  from: number;
  to: number;
  duration: number;
  peak: number;
};

// Düşük frekanslı, kısa ve yumuşak tonlar: tiz bileşen ve gürültü katmanı yok.
const PRESETS: Record<SoundKind, Preset> = {
  tap: { from: 300, to: 190, duration: 0.07, peak: 0.05 },
  confirm: { from: 320, to: 440, duration: 0.1, peak: 0.045 },
  "toggle-on": { from: 280, to: 420, duration: 0.11, peak: 0.045 },
  "toggle-off": { from: 360, to: 220, duration: 0.1, peak: 0.04 },
};

const MIN_INTERVAL_MS = 45;

let audioContext: AudioContext | null = null;
let lastPlayedAt = 0;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!audioContext) {
      const Ctor =
        window.AudioContext ??
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      audioContext = new Ctor();
    }
    return audioContext;
  } catch {
    return null;
  }
}

function addTone(
  context: AudioContext,
  start: number,
  from: number,
  to: number,
  duration: number,
  peak: number,
  type: OscillatorType,
) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.01);
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
  } catch {
    // Depolama kapalıysa ses yine de bu oturum için değişir.
  }
  window.dispatchEvent(new CustomEvent(SOUND_CHANGE_EVENT, { detail: enabled }));
  playSound(enabled ? "toggle-on" : "toggle-off", true);
}

function playSound(kind: SoundKind, force = false): void {
  if (!force && !isSoundEnabled()) return;

  const now = performance.now();
  if (!force && now - lastPlayedAt < MIN_INTERVAL_MS) return;
  lastPlayedAt = now;

  const context = getContext();
  if (!context) return;
  if (context.state === "suspended") void context.resume();

  const preset = PRESETS[kind];
  const variation = 0.96 + Math.random() * 0.08;
  const start = context.currentTime + 0.001;

  addTone(
    context,
    start,
    preset.from * variation,
    preset.to * variation,
    preset.duration,
    preset.peak,
    "sine",
  );
  addTone(
    context,
    start,
    preset.from * variation * 2,
    preset.to * variation * 2,
    preset.duration * 0.55,
    preset.peak * 0.12,
    "triangle",
  );
}

/** Buton, bağlantı ve benzeri etkileşimli öğeler için kısa bir tıklama sesi. */
export function playUiSound(kind: SoundKind = "tap"): void {
  playSound(kind);
}
