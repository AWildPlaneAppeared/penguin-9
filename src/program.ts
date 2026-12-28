import { BPM } from './config';
import { MOVES, type Move } from './moves';

export interface SetPlan { move: Move; target: number; seconds: number }
export const beatSec = 60 / BPM;
export const loopSec = (m: Move) => m.cycle * beatSec;
export const setSeconds = (m: Move) => (m.kind === 'time' ? m.n : (m.n / m.reps) * loopSec(m));
export const standard = (): SetPlan[] => MOVES.map(move => ({ move, target: move.n, seconds: setSeconds(move) }));
/** Whole reps or seconds finished after `elapsed` seconds of a set. */
export function doneAt(p: SetPlan, elapsed: number): number {
  const v = p.move.kind === 'time' ? elapsed : (elapsed / loopSec(p.move)) * p.move.reps;
  return Math.max(0, Math.min(p.target, Math.floor(v + 1e-6)));
}
