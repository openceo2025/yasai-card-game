/**
 * Soft synthesized sound effects and haptics. Everything is generated with WebAudio so the app
 * ships no audio files and works offline. The context is created lazily on the first user gesture.
 */
let context: AudioContext | undefined;
let soundOn = false;
let hapticsOn = false;
let menuSoundOn = false;

export function configureFeedback(options: { sound: boolean; haptics: boolean; menuSound: boolean }): void {
  soundOn = options.sound;
  hapticsOn = options.haptics;
  menuSoundOn = options.menuSound;
}

/** The one AudioContext shared by sound effects and background music. */
export function sharedAudioContext(): AudioContext | undefined {
  try {
    const Ctor = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return undefined;
    context ??= new Ctor();
    if (context.state === "suspended") void context.resume();
    return context;
  } catch {
    return undefined;
  }
}

function audio(): AudioContext | undefined {
  return soundOn ? sharedAudioContext() : undefined;
}

function tone(freq: number, start: number, duration: number, options: { type?: OscillatorType; gain?: number; slideTo?: number } = {}, enabled = soundOn): void {
  const ctx = enabled ? sharedAudioContext() : undefined;
  if (!ctx) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = options.type ?? "sine";
  osc.frequency.setValueAtTime(freq, t0);
  if (options.slideTo) osc.frequency.exponentialRampToValueAtTime(options.slideTo, t0 + duration);
  const peak = options.gain ?? 0.12;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

function noise(start: number, duration: number, gainValue = 0.08, frequency = 1800): void {
  const ctx = audio();
  if (!ctx) return;
  const t0 = ctx.currentTime + start;
  const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * duration)), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  const gain = ctx.createGain();
  gain.gain.value = gainValue;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(t0);
}

function vibrate(pattern: number | number[]): void {
  if (!hapticsOn) return;
  // Browsers refuse (and log) vibration until the person has actually touched the page.
  const activation = (globalThis.navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (activation && !activation.hasBeenActive) return;
  try {
    globalThis.navigator?.vibrate?.(pattern);
  } catch {
    // Unsupported on iOS Safari; silently ignored.
  }
}

export const feedback = {
  /** A quiet wooden click, never played just for focus or hover. Menu audio is a separate opt-in. */
  menu(way: "forward" | "back" = "forward") {
    if (!menuSoundOn) return;
    const note = way === "forward" ? 470 : 370;
    tone(note, 0, 0.045, { type: "triangle", gain: 0.05, slideTo: note * 0.86 }, true);
    tone(note * 1.47, 0.037, 0.055, { type: "sine", gain: 0.021 }, true);
  },
  tap() {
    tone(660, 0, 0.06, { type: "triangle", gain: 0.05 });
  },
  select() {
    tone(520, 0, 0.08, { type: "triangle", gain: 0.07 });
    tone(780, 0.05, 0.1, { type: "triangle", gain: 0.06 });
    vibrate(8);
  },
  place() {
    noise(0, 0.08, 0.1, 500);
    tone(392, 0.02, 0.12, { type: "sine", gain: 0.1, slideTo: 523 });
    vibrate(14);
  },
  dice() {
    for (let i = 0; i < 7; i += 1) noise(i * 0.09, 0.04, 0.12, 2200 + i * 120);
    vibrate([10, 40, 10, 40, 10]);
  },
  success(level: 1 | 2 | 3) {
    const notes = level === 3 ? [523, 659, 784, 1047] : level === 2 ? [523, 659, 784] : [523, 659];
    notes.forEach((note, index) => tone(note, index * 0.09, 0.28, { type: "triangle", gain: 0.1 }));
    if (level === 3) tone(1319, notes.length * 0.09, 0.4, { type: "sine", gain: 0.06 });
    vibrate(level === 3 ? [20, 30, 20, 30, 40] : [20, 30, 20]);
  },
  fail() {
    tone(392, 0, 0.2, { type: "triangle", gain: 0.08, slideTo: 330 });
    tone(330, 0.16, 0.3, { type: "triangle", gain: 0.07, slideTo: 262 });
    vibrate(40);
  },
  month() {
    tone(784, 0, 0.5, { type: "sine", gain: 0.07 });
    tone(1175, 0.12, 0.6, { type: "sine", gain: 0.05 });
  },
  draw() {
    noise(0, 0.12, 0.05, 3200);
  },
  event() {
    tone(330, 0, 0.18, { type: "square", gain: 0.03 });
    tone(294, 0.18, 0.28, { type: "square", gain: 0.03 });
    vibrate([30, 60, 30]);
  },
  fanfare() {
    [523, 659, 784, 1047, 784, 1047].forEach((note, index) => tone(note, index * 0.12, 0.3, { type: "triangle", gain: 0.09 }));
    vibrate([20, 40, 20, 40, 60]);
  },
};
