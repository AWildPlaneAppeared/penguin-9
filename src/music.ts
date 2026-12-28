/**
 * An original lofi loop, rendered once in memory. Nothing is downloaded and nothing needs a licence.
 * It runs at the workout's 120 BPM with half-time drums, so it feels slow while every move still lands on the beat.
 * Two stems: `music` (64 s: keys, bass, lead, vinyl noise) and `drums` (16 s). Rests drop the drums.
 */
import { BPM } from './config';

const SR = 32000, BEAT = 60 / BPM, TAIL = 5;
export const MUSIC_BEATS = 128, DRUM_BEATS = 32;
export interface Stems { music: AudioBuffer; drums: AudioBuffer }

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const at = (b: number) => (b + (Math.abs((b % 1) - 0.5) < 0.01 ? 0.08 : 0)) * BEAT; // off-beats are swung
function dice(seed: number) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* F major. Each chord lasts 8 beats: [bass, fifth or approach note, voicing] */
type Chord = [number, number, number[]];
const Gm9: Chord = [43, 38, [53, 57, 58, 62]], C13: Chord = [36, 43, [52, 57, 58, 62]], Fmaj9: Chord = [41, 36, [52, 55, 57, 60]], Dm9: Chord = [38, 45, [53, 57, 60, 64]];
const Bbmaj9: Chord = [46, 41, [57, 60, 62, 65]], Am7: Chord = [45, 40, [55, 60, 64, 67]], C13sus: Chord = [36, 43, [58, 62, 65, 69]];
const SONG: Chord[] = [Gm9, C13, Fmaj9, Dm9, Gm9, C13, Fmaj9, Dm9, Bbmaj9, Am7, Gm9, C13sus, Gm9, C13, Fmaj9, Dm9];
/* [beat, note, length]. The first section has no melody. */
const LEAD: [number, number, number][] = [
  [34, 72, 1], [35.5, 69, 0.5], [36, 67, 2.5], [42, 69, 1], [43.5, 67, 0.5], [44, 64, 2], [50, 65, 1], [51.5, 67, 0.5], [52, 69, 3], [58, 72, 1], [59.5, 74, 0.5], [60, 69, 3],
  [70, 77, 1.5], [78, 76, 1.5], [86, 74, 1.5], [92, 72, 3],
  [97.5, 74, 0.5], [98, 72, 1.5], [100, 69, 2], [105.5, 67, 0.5], [106, 69, 1], [107.5, 72, 0.5], [108, 74, 2.5], [113.5, 72, 0.5], [114, 69, 1], [116, 67, 3], [121.5, 69, 0.5], [122, 65, 1], [124, 62, 3],
];

function noise(ctx: BaseAudioContext, sec: number, rnd: () => number) { const b = ctx.createBuffer(1, Math.ceil(sec * SR), SR), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; return b; }
function gainEnv(ctx: BaseAudioContext, t: number, peak: number, attack: number, decay: number) { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.setTargetAtTime(0, t + attack, decay); return g; }
function osc(ctx: BaseAudioContext, type: OscillatorType, f: number, t: number, stop: number, to: AudioNode, detune = 0) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune; o.connect(to); o.start(t); o.stop(stop); return o; }
function filter(ctx: BaseAudioContext, type: BiquadFilterType, f: number, q = 0.7) { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }

function keys(ctx: BaseAudioContext, out: AudioNode, t: number, m: number, len: number, vel: number) {
  const f = hz(m), end = t + len + 1.6, g = ctx.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.012); g.gain.setTargetAtTime(vel * 0.4, t + 0.012, 0.7); g.gain.setTargetAtTime(0, t + len, 0.22); g.connect(out);
  const body = osc(ctx, 'sine', f, t, end, g, -3); osc(ctx, 'sine', f, t, end, g, 4);
  const depth = ctx.createGain(); depth.gain.setValueAtTime(f * 1.1 * Math.min(1, vel * 9), t); depth.gain.setTargetAtTime(f * 0.12, t, 0.35); osc(ctx, 'sine', f, t, end, depth); depth.connect(body.frequency); // electric piano bark
  const tine = gainEnv(ctx, t, vel * 0.16, 0.004, 0.12); tine.connect(out); osc(ctx, 'sine', f * 4, t, t + 0.9, tine);
  const second = gainEnv(ctx, t, vel * 0.42, 0.01, 0.6); second.connect(out); osc(ctx, 'sine', f * 2, t, Math.min(end, t + 3), second, 2); // carries the chord on small speakers
}
function bass(ctx: BaseAudioContext, out: AudioNode, t: number, m: number, len: number, vel: number) {
  const f = hz(m), g = ctx.createGain(), end = t + len + 0.5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.02); g.gain.setTargetAtTime(vel * 0.6, t + 0.02, 0.3); g.gain.setTargetAtTime(0, t + len, 0.06); g.connect(out);
  osc(ctx, 'sine', f, t, end, g); const h = ctx.createGain(); h.gain.value = 0.4; h.connect(g); osc(ctx, 'triangle', f * 2, t, end, h); // the octave is what phone speakers can play
}
function lead(ctx: BaseAudioContext, out: AudioNode, t: number, m: number, len: number, vel: number) {
  const g = ctx.createGain(), end = t + len + 0.8; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.05); g.gain.setTargetAtTime(vel * 0.55, t + 0.05, 0.4); g.gain.setTargetAtTime(0, t + len, 0.14); g.connect(out);
  const o = osc(ctx, 'triangle', hz(m), t, end, g), v = ctx.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(7, t + 0.5); osc(ctx, 'sine', 5, t, end, v); v.connect(o.detune);
}

/** Lays the parts end to end. Each ringing tail runs on into the next part, and the last one into the start, so the loop has no seam. */
function loop(parts: AudioBuffer[], sec: number, peak: number, extra?: (d: Float32Array, ch: number) => void): AudioBuffer {
  const n = Math.round(sec * SR), step = n / parts.length, chs = parts[0].numberOfChannels, b = new OfflineAudioContext(chs, 1, SR).createBuffer(chs, n, SR); let max = 1e-6;
  for (let ch = 0; ch < chs; ch++) {
    const d = b.getChannelData(ch);
    parts.forEach((p, k) => { const s = p.getChannelData(ch); for (let i = 0, j = k * step; i < s.length; i++, j++) { if (j >= n) j -= n; d[j] += s[i]; } });
    extra?.(d, ch); for (const v of d) max = Math.max(max, Math.abs(v));
  }
  for (let ch = 0; ch < b.numberOfChannels; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] *= peak / max; }
  return b;
}

const PARTS = 4; // short parts keep the audio graph small, which renders several times faster
async function renderPart(part: number): Promise<AudioBuffer> {
  const beats = MUSIC_BEATS / PARTS, sec = beats * BEAT, ctx = new OfflineAudioContext(2, Math.round((sec + TAIL) * SR), SR), rnd = dice(9 + part);
  const warm = filter(ctx, 'lowpass', 3800, 0.5), clean = filter(ctx, 'highpass', 55, 0.6), wow = ctx.createDelay(0.05); wow.delayTime.value = 0.012; // tape wobble. Every rate completes whole cycles in one part
  for (const [rate, depth] of [[0.5, 0.0011], [4.75, 0.00012]]) { const d = ctx.createGain(); d.gain.value = depth; osc(ctx, 'sine', rate, 0, sec + TAIL, d); d.connect(wow.delayTime); }
  const sway = ctx.createStereoPanner(), swing = ctx.createGain(); swing.gain.value = 0.22; osc(ctx, 'sine', 0.25, 0, sec + TAIL, swing); swing.connect(sway.pan);
  const room = ctx.createConvolver(), ir = ctx.createBuffer(2, SR * 1.4, SR); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (rnd() * 2 - 1) * Math.exp(-i / (SR * 0.28)); } room.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.22; const kb = ctx.createGain(), ld = filter(ctx, 'lowpass', 2200), echo = ctx.createDelay(1), back = ctx.createGain(); echo.delayTime.value = BEAT * 0.75; back.gain.value = 0.3;
  kb.connect(sway); sway.connect(warm); ld.connect(warm); ld.connect(echo); echo.connect(back); back.connect(echo); back.connect(warm); kb.connect(room); ld.connect(room); room.connect(wet); wet.connect(warm); warm.connect(wow); wow.connect(clean); clean.connect(ctx.destination);
  const low = filter(ctx, 'lowpass', 700), lowVol = ctx.createGain(); lowVol.gain.value = 0.42; low.connect(lowVol); lowVol.connect(clean);
  SONG.slice(part * 4, part * 4 + 4).forEach(([root, other, voicing], i) => {
    const b = i * 8, busy = i % 4 === 3;
    const hits: [number, number, number][] = busy ? [[0, 2.2, 0.1], [2.5, 1, 0.055], [4, 1.4, 0.075], [6.5, 1.2, 0.06]] : i % 2 ? [[0, 3, 0.1], [3.5, 2.6, 0.065]] : [[0, 2.8, 0.1], [3.5, 1.2, 0.06], [5, 2.4, 0.07]];
    for (const [h, len, vel] of hits) voicing.forEach((m, k) => keys(ctx, kb, at(b + h) + k * 0.012 + rnd() * 0.008, m, len * BEAT, vel * (0.85 + rnd() * 0.3)));
    bass(ctx, low, at(b), root, 1.7 * BEAT, 0.3); bass(ctx, low, at(b + 2.5), root, 0.9 * BEAT, 0.2); bass(ctx, low, at(b + 4), root, 1.4 * BEAT, 0.27); bass(ctx, low, at(b + 6.5), other, 0.9 * BEAT, 0.2);
  });
  for (const [b, m, len] of LEAD) if (Math.floor(b / beats) === part) lead(ctx, ld, at(b - part * beats) + rnd() * 0.012, m, len * BEAT, 0.15);
  return ctx.startRendering();
}
async function renderMusic(): Promise<AudioBuffer> {
  const sec = MUSIC_BEATS * BEAT, rnd = dice(21), parts: AudioBuffer[] = [];
  for (let i = 0; i < PARTS; i++) parts.push(await renderPart(i));
  const pops = Array.from({ length: 220 }, () => [Math.floor(rnd() * sec * SR), rnd() ** 3 * 0.05 + 0.006]); let slow = 0;
  return loop(parts, sec, 0.8, (d, ch) => {
    for (let i = 0; i < d.length; i++) { slow = slow * 0.93 + (rnd() * 2 - 1) * 0.07; d[i] += slow * 0.02; }
    for (const [p, a] of pops) for (let j = 0; j < 40 && p + j < d.length; j++) d[p + j] += a * Math.exp(-j / 7) * (j % 2 ? -1 : 1) * (ch ? 0.7 : 1);
  });
}

async function renderDrums(): Promise<AudioBuffer> {
  const sec = DRUM_BEATS * BEAT, ctx = new OfflineAudioContext(1, Math.round((sec + 1) * SR), SR), rnd = dice(4), hiss = noise(ctx, 0.6, rnd);
  const out = filter(ctx, 'lowpass', 5200, 0.5); out.connect(ctx.destination);
  const burst = (t: number, type: BiquadFilterType, f: number, vol: number, decay: number) => { const s = ctx.createBufferSource(), n = filter(ctx, type, f, 0.8), g = gainEnv(ctx, t, vol, 0.002, decay); s.buffer = hiss; s.connect(n); n.connect(g); g.connect(out); s.start(t, rnd() * 0.2, 0.35); };
  const kick = (b: number, vol: number) => { const t = at(b), g = gainEnv(ctx, t, vol, 0.004, 0.09); g.connect(out); const o = osc(ctx, 'sine', 120, t, t + 0.5, g); o.frequency.setValueAtTime(125, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.09); burst(t, 'lowpass', 900, vol * 0.25, 0.008); };
  const snare = (b: number, vol: number) => { const t = at(b) + 0.006, g = gainEnv(ctx, t, vol * 0.5, 0.002, 0.04); g.connect(out); osc(ctx, 'triangle', 185, t, t + 0.3, g); burst(t, 'bandpass', 1900, vol, 0.055); };
  for (let bar = 0; bar < DRUM_BEATS / 4; bar++) {
    const b = bar * 4, last = bar === 7;
    kick(b, 0.9); kick(b + (bar % 2 ? 1.5 : 2.5), 0.5); if (bar % 4 === 3) kick(b + 3.5, 0.4);
    snare(b + 2, 0.75); if (last) { snare(b + 3, 0.2); snare(b + 3.5, 0.28); }
    for (let h = 0; h < 8; h++) burst(at(b + h / 2), 'highpass', 5000, (h % 2 ? 0.16 : 0.26) * (0.75 + rnd() * 0.5), h === 7 && bar % 2 ? 0.06 : 0.018);
  }
  return loop([await ctx.startRendering()], sec, 0.8);
}

export const renderStems = async (): Promise<Stems> => { const [music, drums] = await Promise.all([renderMusic(), renderDrums()]); return { music, drums }; };
