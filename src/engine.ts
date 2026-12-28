import { doneAt, type SetPlan } from './program';

export type Phase = 'idle' | 'ready' | 'work' | 'rest' | 'done';
export interface SetResult { moveId: string; target: number; done: number; status: 'done' | 'skipped' }
export type Hold = 'none' | 'paused' | 'countin';

/** The whole session as one state machine. It reads a clock and never draws. */
export class Engine {
  phase: Phase = 'idle';
  index = 0;
  hold: Hold = 'none';
  results: SetResult[] = [];
  onSet: (r: SetResult, index: number) => void = () => {};
  onPhase: (p: Phase) => void = () => {};
  private start = 0;       // clock time at which the current phase began
  private frozen = 0;      // elapsed seconds held while paused
  private resumeAt = 0;
  private extraRest = 0;

  constructor(private now: () => number, readonly plan: SetPlan[], private restSec: number, readonly readySec: number) {}

  get set(): SetPlan { return this.plan[this.index]; }
  get next(): SetPlan | undefined { return this.plan[this.index + 1]; }
  get phaseStart(): number { return this.start; }

  duration(): number {
    if (this.phase === 'ready') return this.readySec;
    if (this.phase === 'work') return this.set.seconds;
    if (this.phase === 'rest') return this.restSec + this.extraRest;
    return Infinity;
  }
  elapsed(): number { return this.hold === 'none' ? Math.max(0, this.now() - this.start) : this.frozen; }
  /** Seconds until movement restarts, or 0. */
  countIn(): number { return this.hold === 'countin' ? Math.max(0, this.resumeAt - this.now()) : 0; }
  left(): number {
    if (this.phase === 'work') return this.set.target - doneAt(this.set, this.elapsed());
    return Math.max(0, Math.ceil(this.duration() - this.elapsed() - 1e-6));
  }

  begin(from = 0, earlier: SetResult[] = []) {
    this.index = from; this.results = [...earlier]; this.hold = 'none'; this.enter('ready', this.now());
  }
  tick() {
    if (this.hold === 'countin' && this.now() >= this.resumeAt) { this.start = this.resumeAt - this.frozen; this.hold = 'none'; }
    // Each phase starts exactly where the last one ended, so late frames never add time.
    while (this.hold === 'none' && this.phase !== 'idle' && this.phase !== 'done' && this.now() - this.start >= this.duration() - 1e-9) {
      this.advance(this.start + this.duration(), 'done');
    }
  }
  pause() {
    if (this.phase === 'idle' || this.phase === 'done') return;
    if (this.hold === 'none') this.frozen = Math.max(0, this.now() - this.start);
    this.hold = 'paused';
  }
  resume(countIn = 3) { if (this.hold === 'paused') { this.resumeAt = this.now() + countIn; this.hold = 'countin'; } }
  /** Leaves the current set or rest immediately. */
  skip() {
    if (this.phase === 'idle' || this.phase === 'done') return;
    const at = this.elapsed();
    this.hold = 'none';
    this.advance(this.now(), 'skipped', at);
  }
  addRest(sec: number) { if (this.phase === 'rest') this.extraRest += sec; }
  stop() { this.phase = 'idle'; this.hold = 'none'; }

  private advance(at: number, how: 'done' | 'skipped', elapsed = Infinity) {
    if (this.phase === 'ready') return this.enter('work', at);
    if (this.phase === 'rest') { this.index++; return this.enter('work', at); }
    const s = this.set, r: SetResult = { moveId: s.move.id, target: s.target, done: how === 'done' ? s.target : doneAt(s, elapsed), status: how };
    this.results.push(r);
    this.onSet(r, this.index);
    this.enter(this.index === this.plan.length - 1 ? 'done' : 'rest', at);
  }
  private enter(p: Phase, at: number) { this.phase = p; this.start = at; this.extraRest = 0; this.onPhase(p); }
}
