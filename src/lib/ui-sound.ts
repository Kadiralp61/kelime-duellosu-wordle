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
  noise: number;
};

const PRESETS: Record<SoundKind, Preset> = {
  tap: { from: 620, to: 430, duration: 0.075, peak: 0.045, noise: 0.012 },
  confirm: { from: 720, to: 980, duration: 0.11, peak: 0.05, noise: 0.008 },
  "toggle-on": { from: 520, to: 880, duration: 0.12, peak: 0.05, noise: 0.006 },
  "toggle-off": { from: 700, to: 420, duration: 0.1, peak: 0.04, noise: 0.006 },
};

const MIN_INTERVAL_MS = 45;

let audioContext: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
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

function getNoiseBuffer(context: AudioContext): AudioBuffer {
  if (!noiseBuffer || noiseBuffer.sampleRate !== context.sampleRate) {
    const frames = Math.ceil(context.sampleRate * 0.03);
    noiseBuffer = context.createBuffer(1, frames, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  return noiseBuffer;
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
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.01);
}

function addNoiseTick(context: AudioContext, start: number, duration: number, peak: number) {
  const source = context.createBufferSource();
  source.buffer = getNoiseBuffer(context);

  const filter = context.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 1800;

  const gain = context.createGain();
  gain.gain.setValueAtTime(peak, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  source.connect(filter).connect(gain).connect(context.destination);
  source.start(start);
  source.stop(start + duration + 0.01);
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
    preset.peak * 0.22,
    "triangle",
  );
  addNoiseTick(context, start, Math.min(0.018, preset.duration), preset.noise);
}

/** Buton, bağlantı ve benzeri etkileşimli öğeler için kısa bir tıklama sesi. */
export function playUiSound(kind: SoundKind = "tap"): void {
  playSound(kind);
}
