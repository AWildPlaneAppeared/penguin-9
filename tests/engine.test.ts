import { describe, expect, it } from 'vitest';
import { Engine, type Phase } from '../src/engine';
import { standard } from '../src/program';

function run(rest: number, step = 1 / 60) {
  let t = 100; const e = new Engine(() => t, standard(), rest, 3); const log: [Phase, number][] = [];
  e.onPhase = p => log.push([p, e.phaseStart - 100]);
  e.begin(); while (e.phase !== 'done' && t < 5000) { t += step; e.tick(); }
  return { e, log };
}
describe('session timing', () => {
  it.each([[30, 900], [45, 1020]])('rest %i s finishes %i s after the count-in', (rest, total) => {
    const { log, e } = run(rest);
    expect(log.at(-1)![0]).toBe('done'); expect(log.at(-1)![1] - 3).toBeCloseTo(total, 6);
    expect(e.results).toHaveLength(9); expect(e.results.every(r => r.done === r.target && r.status === 'done')).toBe(true);
  });
  it('late or slow frames do not change the length', () => expect(run(30, 0.73).log.at(-1)![1]).toBeCloseTo(903, 6));
  it('survives one huge jump', () => { let t = 0; const e = new Engine(() => t, standard(), 30, 3); e.begin(); t = 2000; e.tick(); expect(e.phase).toBe('done'); });
});
describe('controls', () => {
  it('a 60 s pause adds exactly 60 s plus the count-in and loses no reps', () => {
    let t = 0; const e = new Engine(() => t, standard(), 30, 3); e.begin(); t = 3 + 21; e.tick();
    const before = e.left(); e.pause(); t += 60; e.tick(); expect(e.left()).toBe(before);
    e.resume(3); t += 1; e.tick(); expect(e.countIn()).toBeCloseTo(2); expect(e.left()).toBe(before);
    t += 2; e.tick(); expect(e.left()).toBe(before);
    t = 3 + 60 + 60 + 3 - .01; e.tick(); expect(e.phase).toBe('work'); t += .02; e.tick(); expect(e.phase).toBe('rest');
  });
  it('pausing during the count-in keeps the place', () => {
    let t = 0; const e = new Engine(() => t, standard(), 30, 3); e.begin(); t = 13; e.tick(); e.pause(); t = 50; e.resume(); t = 51; e.tick(); e.pause(); expect(e.elapsed()).toBeCloseTo(10);
  });
  it('counts each set down to the last beat', () => {
    for (const p of standard()) { let t = 0; const e = new Engine(() => t, [p, p], 30, 0); e.begin(); e.tick(); expect(e.left()).toBe(p.target); t = p.seconds - .02; e.tick(); expect(e.left()).toBe(1); t = p.seconds; e.tick(); expect(e.phase).toBe('rest'); }
  });
  it('skip records partial reps, and rest can be extended or skipped', () => {
    let t = 0; const e = new Engine(() => t, standard(), 30, 3); e.begin(); t = 3 + 8.5; e.tick(); e.skip();
    expect(e.results[0]).toEqual({ moveId: 'burpee', target: 15, done: 2, status: 'skipped' });
    e.addRest(15); t += 44; e.tick(); expect(e.phase).toBe('rest'); e.skip(); expect(e.phase).toBe('work'); expect(e.set.move.id).toBe('squat');
  });
  it('continues from a later set', () => { let t = 0; const e = new Engine(() => t, standard(), 30, 3); e.begin(4, []); t = 4; e.tick(); expect(e.set.move.id).toBe('situp'); });
});
