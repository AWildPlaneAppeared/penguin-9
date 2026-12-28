import { BPM } from './config';
import { renderStems, type Stems } from './music';

export type Mood = 'move' | 'calm'; // 'move' adds drums, 'calm' is the muffled version for rests and countdowns
const BAR = (4 * 60) / BPM;
const mod = (v: number, n: number) => ((v % n) + n) % n;

/** Music and cues. The session clock is performance.now(); the music is started at the matching point and checked at every phase change. */
export class Sound {
  on = true; music = true;
  private ac: AudioContext | null = null; private out!: GainNode; private bed!: GainNode; private tone!: BiquadFilterNode; private kit!: GainNode;
  private stems: Promise<Stems> | null = null; private ready: Stems | null = null;
  private run: { nodes: AudioBufferSourceNode[]; fade: GainNode[]; t0: number; pos0: number } | null = null;
  private key = NaN; private mood: Mood | null = null; private audible = false;

  /** Renders the track ahead of time, so it is there when the workout starts. */
  prepare() { if (this.on && this.music && !this.stems) { this.stems = renderStems(); this.stems.then(s => { this.ready = s; }, () => { this.stems = null; }); } }

  /** Call from a tap. Browsers keep audio locked until then. */
  unlock() {
    if (!this.on) return;
    this.prepare();
    try {
      // With the music on, play even when the iPhone silent switch is set. With it off, mix with the person's own music.
      const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (s) s.type = this.music ? 'playback' : 'ambient';
      if (!this.ac) this.connect();
      void this.ac!.resume();
    } catch { this.ac = null; }
  }
  private connect() {
    const A = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext, ac = this.ac = new A();
    const limit = ac.createDynamicsCompressor(); limit.threshold.value = -8; limit.ratio.value = 8; limit.connect(ac.destination);
    this.out = ac.createGain(); this.out.gain.value = 0.9; this.out.connect(limit);
    this.bed = ac.createGain(); this.bed.gain.value = 0; this.bed.connect(this.out);
    this.tone = ac.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 900; this.tone.Q.value = 0.4; this.tone.connect(this.bed);
    this.kit = ac.createGain(); this.kit.gain.value = 0; this.kit.connect(this.bed);
  }
  setOn(v: boolean) { this.on = v; if (v) this.unlock(); else { this.hush(0.05); void this.ac?.suspend(); } }
  setMusic(v: boolean) { this.music = v; if (v) this.prepare(); else this.hush(0.2); }
  private get live() { return this.on && this.ac?.state === 'running'; }

  private startAt(pos: number) {
    const ac = this.ac!, t0 = ac.currentTime + 0.04, old = this.run;
    old?.fade.forEach(g => { g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(0, t0, 0.03); }); old?.nodes.forEach(n => n.stop(t0 + 0.3));
    const fade: GainNode[] = [], nodes = ([[this.ready!.music, this.tone], [this.ready!.drums, this.kit]] as const).map(([buffer, to]) => {
      const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buffer; s.loop = true; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(1, t0 + 0.06); s.connect(g).connect(to); s.start(t0, mod(pos + 0.04, buffer.duration)); fade.push(g); return s;
    });
    this.run = { nodes, fade, t0, pos0: pos + 0.04 };
  }
  /** Call every frame while the session is running. `start` is when the set or rest begins, on the same clock as `now`. A bar always starts there. */
  play(mood: Mood, start: number, now: number) {
    if (!this.live || !this.music || !this.ready) return;
    const ac = this.ac!, t = ac.currentTime;
    if (start !== this.key) {
      // Lead by the output delay, so that wireless speakers still land on the beat.
      this.key = start; const lead = Math.min(0.35, ac.outputLatency || ac.baseLatency || 0), want = now - start + lead;
      const pos = this.run ? this.run.pos0 + t - this.run.t0 : 0, off = mod(want - pos + BAR / 2, BAR) - BAR / 2;
      if (!this.run) this.startAt(want); else if (Math.abs(off) > 0.025) this.startAt(pos + off); // stay at the same point in the song and only line up the bar
    }
    if (!this.audible) { this.audible = true; this.bed.gain.cancelScheduledValues(t); this.bed.gain.setTargetAtTime(0.62, t, 0.12); }
    if (mood !== this.mood) { this.mood = mood; this.kit.gain.setTargetAtTime(mood === 'move' ? 0.65 : 0, t, mood === 'move' ? 0.02 : 0.15); this.tone.frequency.setTargetAtTime(mood === 'move' ? 6000 : 850, t, 0.2); }
  }
  /** Fades the music out. It picks up again at the next play(). */
  hush(sec: number) {
    this.key = NaN; if (!this.ac || !this.audible) return;
    this.audible = false; const t = this.ac.currentTime; this.bed.gain.cancelScheduledValues(t); this.bed.gain.setTargetAtTime(0, t, sec / 3);
  }

  private note(at: number, f0: number, len: number, vol: number) {
    const ac = this.ac!, o = ac.createOscillator(), g = ac.createGain(), t = Math.max(at, ac.currentTime);
    o.type = 'triangle'; o.frequency.setValueAtTime(f0, t); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len);
  }
  /** Cue notes are in F, the key of the track. */
  cue(name: 'tick' | 'go' | 'set' | 'finish') {
    if (!this.live) return; const t = this.ac!.currentTime;
    if (name === 'tick') this.note(t, 880, 0.09, 0.24);
    if (name === 'go') this.note(t, 1396.9, 0.3, 0.28);
    if (name === 'set') [698.5, 1046.5].forEach((f, i) => this.note(t + i * 0.11, f, 0.28, 0.26));
    if (name === 'finish') [698.5, 880, 1046.5, 1396.9].forEach((f, i) => this.note(t + i * 0.14, f, 0.5, 0.28));
  }
}
