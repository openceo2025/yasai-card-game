import { sharedAudioContext } from "./feedback";

/**
 * Background music synthesized with WebAudio: a gentle farm tune in C major pentatonic over
 * C – Am – F – G, with a soft pad, a plucked melody and a round bass. No audio files are shipped.
 * Browsers only allow sound after a user gesture, so `start()` is called from a tap.
 */

const BPM = 84;
const EIGHTH = 60 / BPM / 2;
const LOOKAHEAD = 0.25;
const CHORDS = [
  [60, 64, 67],
  [57, 60, 64],
  [53, 57, 60],
  [55, 59, 62],
];
const SCALE = [60, 62, 64, 67, 69, 72, 74, 76];
// Melody as scale-degree offsets per eighth note; -1 is a rest. Two phrases alternate.
const PHRASES = [
  [4, -1, 5, 4, 2, -1, 3, -1, 2, -1, 0, 2, 3, -1, -1, -1, 1, -1, 2, 3, 4, -1, 2, -1, 3, 2, 1, -1, 0, -1, -1, -1],
  [5, -1, 4, 5, 7, -1, 5, -1, 4, -1, 2, 4, 5, -1, -1, -1, 3, -1, 2, 1, 2, -1, 4, -1, 3, -1, 1, 2, 0, -1, -1, -1],
];

let enabled = false;
let playing = false;
let timer: number | undefined;
let master: GainNode | undefined;
let nextTime = 0;
let step = 0;

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function voice(ctx: AudioContext, out: AudioNode, midi: number, start: number, length: number, type: OscillatorType, peak: number, attack: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(hz(midi), start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(out);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

function schedule(ctx: AudioContext) {
  if (!master) return;
  while (nextTime < ctx.currentTime + LOOKAHEAD) {
    const bar = Math.floor(step / 8) % CHORDS.length;
    const inBar = step % 8;
    const chord = CHORDS[bar];
    if (inBar === 0) {
      for (const note of chord) voice(ctx, master, note, nextTime, EIGHTH * 8, "sine", 0.05, 0.4);
      voice(ctx, master, chord[0] - 24, nextTime, EIGHTH * 3.5, "sine", 0.12, 0.02);
    }
    if (inBar === 4) voice(ctx, master, chord[0] - 12 - (bar === 1 ? 0 : 5), nextTime, EIGHTH * 3.5, "sine", 0.09, 0.02);
    const phrase = PHRASES[Math.floor(step / 32) % PHRASES.length];
    const degree = phrase[step % 32];
    if (degree >= 0) voice(ctx, master, SCALE[degree] + 12, nextTime, EIGHTH * 1.8, "triangle", 0.07, 0.01);
    // A soft "twinkle" at the end of every other phrase.
    if (step % 64 === 60) voice(ctx, master, 96, nextTime, EIGHTH * 2, "sine", 0.02, 0.01);
    nextTime += EIGHTH;
    step += 1;
  }
}

function start() {
  if (playing || !enabled) return;
  const ctx = sharedAudioContext();
  if (!ctx) return;
  playing = true;
  master = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 2600;
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.exponentialRampToValueAtTime(0.55, ctx.currentTime + 1.5);
  master.connect(filter).connect(ctx.destination);
  nextTime = ctx.currentTime + 0.1;
  timer = window.setInterval(() => schedule(ctx), 60);
  schedule(ctx);
}

function stop() {
  if (!playing) return;
  playing = false;
  if (timer) window.clearInterval(timer);
  timer = undefined;
  const ctx = sharedAudioContext();
  const node = master;
  master = undefined;
  if (ctx && node) {
    node.gain.cancelScheduledValues(ctx.currentTime);
    node.gain.setValueAtTime(Math.max(node.gain.value, 0.0001), ctx.currentTime);
    node.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    window.setTimeout(() => node.disconnect(), 800);
  }
}

export const music = {
  /** Call from a user gesture; does nothing when music is switched off. */
  start,
  stop,
  setEnabled(value: boolean) {
    enabled = value;
    if (!value) stop();
  },
  get playing() {
    return playing;
  },
};

// Pause while the page is hidden so the tune never plays from a background tab.
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
}
