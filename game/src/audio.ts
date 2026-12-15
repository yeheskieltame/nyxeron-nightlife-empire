/* Club music synthesized with Web Audio: our own tracks, no audio files, no copyright claims.
   Tempo follows the DJ's genre (sim BPM). Each genre has its own drums, bassline, chord pad and lead; a 32-bar
   arrangement (groove -> full -> breakdown + riser -> drop) loops all night. The crowd's energy opens a low-pass
   filter on the whole mix, so a cold floor sounds muffled and a hot floor sounds bright.
   The beat clock (beat()) is what the DROP button is judged against.
   ponytail: hand-made voices + 16-step scheduler; swap for recorded loops if the project gets an audio budget. */
import { BPM } from './sim.ts';

type G = keyof typeof BPM | 'Lounge';
// chords as semitones from A, one chord per bar
const PROG: Record<G, number[][]> = {
  House: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 9]], // Am7 Fmaj7 Cmaj7 G6
  EDM: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], // Am F C G
  Techno: [[0, 3, 7], [0, 3, 7], [1, 5, 8], [0, 3, 7]], // Am Am Bb Am
  'Hip-hop': [[5, 8, 12, 15], [0, 3, 7, 10], [5, 8, 12, 15], [-2, 2, 5, 8]], // Dm7 Am7 Dm7 G7
  Lounge: [[0, 3, 7, 10], [5, 8, 12, 15], [-4, 0, 3, 7], [-2, 2, 5, 9]],
};
const A1 = 55, hz = (semi: number, base = A1) => base * Math.pow(2, semi / 12);

let ctx: AudioContext | null = null, master: GainNode | null = null, bus: GainNode | null = null, lp: BiquadFilterNode | null = null, duck: GainNode | null = null;
let noise: AudioBuffer | null = null, timer = 0, nextT = 0, step = 0, bar = 0, origin = 0;
let genre: G = 'Lounge', bpm = 100, energy = 30, running = false;
let muted = (() => { try { return localStorage.getItem('nyx-muted') === '1'; } catch { return false; } })();
const VOL = 0.5;

function init() {
  if (ctx) return ctx;
  ctx = new AudioContext();
  master = ctx.createGain(); master.gain.value = muted ? 0 : VOL;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
  lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; lp.Q.value = 0.8;
  bus = ctx.createGain(); bus.gain.value = 1;
  duck = ctx.createGain(); duck.gain.value = 1; // sidechain: pad + bass duck under every kick (the "pumping" club sound)
  duck.connect(bus); bus.connect(lp).connect(comp).connect(master).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}
function env(g: GainNode, t: number, v: number, dur: number, attack = 0.002) {
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}
function kick(t: number, v = 1) {
  const c = ctx!, o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.11);
  env(g, t, v, 0.32); o.connect(g).connect(bus!); o.start(t); o.stop(t + 0.34);
  duck!.gain.cancelScheduledValues(t); duck!.gain.setValueAtTime(0.25, t); duck!.gain.linearRampToValueAtTime(1, t + 60 / bpm * 0.55);
}
function hiss(t: number, v: number, dur: number, type: BiquadFilterType, freq: number, to = bus!) {
  const c = ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noise; s.loopStart = Math.random() * 0.5; f.type = type; f.frequency.value = freq; env(g, t, v, dur);
  s.connect(f).connect(g).connect(to); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.02);
}
function clap(t: number, v: number) { for (let i = 0; i < 3; i++) hiss(t + i * 0.011, v * (i === 2 ? 1 : 0.6), i === 2 ? 0.16 : 0.03, 'bandpass', 1400); }
function tone(t: number, f: number, dur: number, v: number, type: OscillatorType, cut: number, to: AudioNode = duck!, attack = 0.004) {
  const c = ctx!, o = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain();
  o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.setValueAtTime(cut, t); fl.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.25), t + dur);
  env(g, t, v, dur, attack); o.connect(fl).connect(g).connect(to); o.start(t); o.stop(t + dur + 0.05);
}
function pad(t: number, chord: number[], dur: number, v: number) {
  for (const n of chord) for (const det of [-7, 7]) { const o = hz(n, 220); tone(t, o * Math.pow(2, det / 1200), dur, v, 'sawtooth', 1600, duck!, dur * 0.3); }
}
function riser(t: number, dur: number) {
  const c = ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(7000, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.02);
  s.connect(f).connect(g).connect(bus!); s.start(t); s.stop(t + dur + 0.05);
}

/** One 16th step. section: 0 groove, 1 full, 2 breakdown (no kick, riser at the end), 3 drop. */
function play(i: number, t: number) {
  const s16 = 60 / bpm / 4, beat = s16 * 4, sec = Math.floor(bar / 8) % 4, inBar = bar % 8;
  const chord = PROG[genre][bar % 4], root = chord[0], hot = energy > 55 || sec === 3;
  const breakdown = sec === 2 && inBar < 7, kickOn = sec !== 2 || inBar === 7 && i < 8;
  if (i === 0 && (sec === 3 && inBar === 0)) hiss(t, 0.35, 1.6, 'highpass', 3000); // crash on the drop
  if (i === 0) pad(t, chord, beat * 4, breakdown ? 0.05 : 0.03);
  if (sec === 2 && inBar === 6 && i === 0) riser(t, beat * 8);
  if (genre === 'Hip-hop') {
    const swing = i % 2 ? s16 * 0.18 : 0; t += swing;
    if (!breakdown && (i === 0 || i === 7 || i === 10)) kick(t, 0.95);
    if (!breakdown && (i === 4 || i === 12)) clap(t, 0.5);
    if (i % 2 === 0) hiss(t, 0.12, 0.04, 'highpass', 8000);
    if (!breakdown && (i === 0 || i === 10 || i === 14)) tone(t, hz(root), s16 * 2.5, 0.42, 'sine', 600);
    if (hot && (i === 3 || i === 11)) tone(t, hz(chord[(i >> 2) % chord.length] + 24), s16 * 1.5, 0.06, 'square', 2600);
    return;
  }
  if (genre === 'Lounge') {
    if (i % 4 === 0) kick(t, 0.45);
    if (i % 4 === 2) hiss(t, 0.06, 0.05, 'highpass', 8000);
    if (i === 6 || i === 14) tone(t, hz(root, 110), s16 * 2, 0.18, 'triangle', 700);
    if (i === 8) tone(t, hz(chord[2] + 12, 220), s16 * 3, 0.04, 'triangle', 2000);
    return;
  }
  // four-on-the-floor: House / EDM / Techno
  if (kickOn && i % 4 === 0) kick(t);
  if (sec === 2 && inBar === 7 && i >= 8) kick(t, 0.5 + i * 0.03); // snare-roll style build
  if (!breakdown && i % 4 === 2) hiss(t, genre === 'Techno' ? 0.2 : 0.28, genre === 'House' ? 0.12 : 0.06, 'highpass', 7000); // open hat on the off-beat
  if (genre !== 'House' && i % 2 === 1) hiss(t, 0.05, 0.025, 'highpass', 10000);
  if (!breakdown && (i === 4 || i === 12) && genre !== 'Techno') clap(t, 0.45);
  if (!breakdown) {
    if (genre === 'EDM') { if (i % 2 === 0) tone(t, hz(root + 12), s16 * 1.6, 0.3, 'sawtooth', 900); }
    else if (genre === 'Techno') { if (i % 4 !== 0) tone(t, hz(root + (i % 3 === 0 ? 12 : 0)), s16 * 0.9, 0.32, 'sawtooth', 500 + energy * 12); }
    else if (i % 4 === 2 || i === 15) tone(t, hz(root), s16 * 1.8, 0.4, 'sawtooth', 700);
  }
  // lead / arp: only when the floor is hot or in the drop, so the crowd's energy is audible
  if (hot || sec === 1) {
    const arp = [0, 1, 2, 1, 3, 2, 1, 2], n = chord[arp[i % 8] % chord.length] + 24;
    if (genre === 'EDM' && i % 2 === 0) tone(t, hz(n, 220), s16 * 1.2, 0.07, 'sawtooth', 4200);
    if (genre === 'House' && (i === 3 || i === 6 || i === 11 || i === 14)) tone(t, hz(chord[(i >> 2) % chord.length], 440), s16 * 1.3, 0.06, 'triangle', 3000);
    if (genre === 'Techno' && i % 4 === 3) tone(t, hz(root + 31), s16, 0.05, 'square', 3500);
  }
}
function schedule() {
  const c = ctx!;
  while (nextT < c.currentTime + 0.12) {
    play(step, nextT); nextT += 60 / bpm / 4; step = (step + 1) % 16; if (step === 0) bar++;
  }
}

export const music = {
  get muted() { return muted; },
  /** Must be called from a user gesture (browser autoplay rules). genre null = lounge playlist (daytime, no DJ). */
  start(g: keyof typeof BPM | null) {
    const c = init(); void c.resume();
    const ng: G = g || 'Lounge', nb = g ? BPM[g] : 100;
    if (running && ng === genre) return;
    clearInterval(timer);
    genre = ng; bpm = nb; nextT = c.currentTime + 0.06; origin = nextT; step = 0; bar = 0; running = true;
    timer = window.setInterval(schedule, 25);
  },
  stop() { clearInterval(timer); timer = 0; running = false; },
  pause(p: boolean) { if (ctx) void (p ? ctx.suspend() : ctx.resume()); },
  /** Crowd energy 0..100 opens the filter: cold floor = muffled, hot floor = bright. */
  setEnergy(e: number) {
    energy = e; if (!ctx || !lp) return;
    lp.frequency.setTargetAtTime(500 + Math.pow(e / 100, 1.4) * 11000, ctx.currentTime, 0.4);
  },
  /** Beat clock. pos = beats since the track started (fraction = where we are inside the beat). */
  beat() {
    if (!ctx || !running || ctx.state !== 'running') return { on: false, bpm, pos: performance.now() / (60000 / bpm), bar };
    const lat = (ctx as AudioContext & { outputLatency?: number }).outputLatency || ctx.baseLatency || 0;
    return { on: true, bpm, pos: Math.max(0, (ctx.currentTime - lat - origin) / (60 / bpm)), bar };
  },
  /** How far (ms) a tap is from the nearest kick, judged on the audio clock. */
  judge(wide = false): { ms: number; q: 'perfect' | 'good' | 'miss' } {
    const b = this.beat(), f = b.pos % 1, off = (f > 0.5 ? f - 1 : f) * 60000 / b.bpm, a = Math.abs(off), k = wide ? 1.4 : 1; // Relaxed: wider window
    return { ms: Math.round(off), q: a <= 90 * k ? 'perfect' : a <= 170 * k ? 'good' : 'miss' };
  },
  toggleMute() {
    muted = !muted; try { localStorage.setItem('nyx-muted', muted ? '1' : '0'); } catch { /* storage blocked in some iframes */ }
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : VOL, ctx.currentTime, 0.05);
    return muted;
  },
  /** Soft UI tick for game buttons (also unlocks audio on the first tap). */
  click() {
    const c = init(); if (muted) return; void c.resume();
    const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(660, t); o.frequency.exponentialRampToValueAtTime(990, t + 0.04);
    env(g, t, 0.06, 0.07); o.connect(g).connect(master!); o.start(t); o.stop(t + 0.08);
  },
  /** Cash-register blip for serving a drink by hand. */
  blip() {
    if (!ctx || muted) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(880, t); o.frequency.setValueAtTime(1320, t + 0.06);
    env(g, t, 0.1, 0.16); o.connect(g).connect(master!); o.start(t); o.stop(t + 0.18);
  },
  /** Air horn + impact for a good drop, a sad down-sweep for a missed one. */
  dropFx(q: 'perfect' | 'good' | 'miss') {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    if (q === 'miss') { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(400, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.35); env(g, t, 0.12, 0.4); o.connect(g).connect(master!); o.start(t); o.stop(t + 0.42); return; }
    for (const f of [466, 470, 587]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.setValueAtTime(f * 0.94, t + 0.2); env(g, t, q === 'perfect' ? 0.07 : 0.045, 0.5, 0.01); o.connect(g).connect(master!); o.start(t); o.stop(t + 0.55); }
    hiss(t, 0.3, 0.9, 'highpass', 2500, master!);
  },
};
