/** Beat and cues, synthesised in Web Audio. The session clock is performance.now(), and every note is mapped onto the audio clock when it is scheduled. */
export class Sound {
  private ac: AudioContext | null = null; private out: GainNode | null = null;
  private key = NaN; private step = 0;
  on = true;

  /** Call from a tap. Browsers keep audio locked until then. */
  unlock() {
    if (!this.on) return;
    try {
      const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession; if (s) s.type = 'playback'; // audible with the iPhone silent switch on
      if (!this.ac) { const A = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; this.ac = new A(); this.out = this.ac.createGain(); this.out.gain.value = 0.8; this.out.connect(this.ac.destination); }
      void this.ac.resume();
    } catch { this.ac = null; }
  }
  setOn(v: boolean) { this.on = v; if (v) this.unlock(); else void this.ac?.suspend(); }
  quiet() { this.key = NaN; }

  private note(at: number, f0: number, f1: number, len: number, vol: number, type: OscillatorType = 'sine') {
    const ac = this.ac!, o = ac.createOscillator(), g = ac.createGain(), t = Math.max(at, ac.currentTime);
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(this.out!); o.start(t); o.stop(t + len);
  }
  private get live() { return this.on && this.ac?.state === 'running'; }

  /** Schedules the next quarter second of music. Half-beat steps are counted from the start of the phase. */
  pump(start: number, end: number, now: number, half: number, soft: boolean) {
    if (!this.live) return;
    if (start !== this.key) { this.key = start; this.step = Math.max(0, Math.ceil((now - start) / half - 1e-6)); }
    for (; ; this.step++) {
      const t = start + this.step * half; if (t > now + 0.25 || t >= end - 1e-3) return; if (t < now - 0.05) continue;
      const at = this.ac!.currentTime + (t - now), s = this.step, bass = [110, 110, 131, 98][Math.floor(s / 8) % 4];
      if (soft) { if (s % 4 === 0) this.note(at, bass * 2, bass * 1.99, 0.5, 0.1, 'triangle'); continue; }
      if (s % 2 === 0) this.note(at, 150, 45, 0.18, 0.5); else this.note(at, 5200, 4200, 0.04, 0.05, 'square');
      if (s % 4 !== 0) this.note(at, bass, bass * 0.99, 0.16, 0.12, 'triangle');
      if (s % 8 === 6) this.note(at, bass * 6, bass * 5.95, 0.12, 0.05, 'triangle');
    }
  }
  cue(name: 'tick' | 'go' | 'set' | 'finish') {
    if (!this.live) return; const t = this.ac!.currentTime;
    if (name === 'tick') this.note(t, 880, 870, 0.09, 0.22, 'triangle');
    if (name === 'go') this.note(t, 1320, 1310, 0.28, 0.26, 'triangle');
    if (name === 'set') [660, 990].forEach((f, i) => this.note(t + i * 0.11, f, f * 0.99, 0.25, 0.24, 'triangle'));
    if (name === 'finish') [523, 659, 784, 1047].forEach((f, i) => this.note(t + i * 0.14, f, f * 0.995, 0.45, 0.26, 'triangle'));
  }
}
