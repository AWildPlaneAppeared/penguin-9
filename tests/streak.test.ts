import { describe, expect, it } from 'vitest';
import { addDays, canRest, card, localDate, merge, stampFor, streak, unlocked, weekOf, type Stamp } from '../src/streak';
import { fromCode, parse, Store, toCode } from '../src/store';

const s = (date: string, kind: Stamp['kind'] = 'full', offset = 780): Stamp => ({ date, kind, offset });
describe('dates', () => {
  it('uses the local calendar date on both sides of midnight', () => {
    expect(localDate(new Date(2026, 11, 31, 23, 59, 59))).toBe('2026-12-31'); expect(localDate(new Date(2027, 0, 1, 0, 0, 1))).toBe('2027-01-01');
  });
  it('weeks run Monday to Sunday', () => { expect(weekOf('2026-12-28')[0]).toBe('2026-12-28'); expect(weekOf('2027-01-03')).toEqual(weekOf('2026-12-28')); expect(weekOf('2027-01-04')[0]).toBe('2027-01-04'); });
  it('steps over leap days', () => expect(addDays('2028-02-28', 1)).toBe('2028-02-29'));
});
describe('streak', () => {
  const three = [s('2026-12-26'), s('2026-12-27', 'half'), s('2026-12-28')];
  it('counts days in a row, and today can still be open', () => { expect(streak(three, '2026-12-28')).toBe(3); expect(streak(three, '2026-12-29')).toBe(3); });
  it('a missed day resets it', () => { expect(streak(three, '2026-12-30')).toBe(0); expect(streak([s('2026-12-25'), s('2026-12-27')], '2026-12-27')).toBe(1); });
  it('a rest day holds it without adding', () => expect(streak([s('2026-12-26'), s('2026-12-27', 'rest'), s('2026-12-28')], '2026-12-28')).toBe(2));
  it('a China to New Zealand flight may skip one date, not two', () => {
    expect(streak([s('2027-01-04', 'full', 480), s('2027-01-06', 'full', 780)], '2027-01-06')).toBe(2);
    expect(streak([s('2027-01-04', 'full', 480), s('2027-01-07', 'full', 780)], '2027-01-07')).toBe(1);
    expect(streak([s('2027-01-04'), s('2027-01-06')], '2027-01-06')).toBe(1);
  });
});
describe('stamps', () => {
  const r = (n: number) => Array.from({ length: 9 }, (_, i) => ({ moveId: 'x', target: 1, done: 1, status: i < n ? 'done' as const : 'skipped' as const }));
  it('nine sets is full, three is half, two is none', () => { expect(stampFor(r(9), 9)).toBe('full'); expect(stampFor(r(8), 9)).toBe('half'); expect(stampFor(r(3), 9)).toBe('half'); expect(stampFor(r(2), 9)).toBeNull(); });
  it('two sessions in one day make one stamp and the better one stays', () => { expect(merge([s('2026-12-28', 'half')], [s('2026-12-28')])).toEqual([s('2026-12-28')]); expect(merge([s('2026-12-28')], [s('2026-12-28', 'half')])).toEqual([s('2026-12-28')]); });
  it('allows two days off per week and none after training', () => {
    const one = [s('2026-12-30', 'rest')], two = [...one, s('2027-01-02', 'rest')];
    expect(canRest([], '2026-12-28')).toBe(true); expect(canRest(one, '2027-01-03')).toBe(true); expect(canRest(two, '2027-01-03')).toBe(false); expect(canRest(two, '2027-01-04')).toBe(true); expect(canRest([s('2026-12-28')], '2026-12-28')).toBe(false);
  });
  it('five workouts, a gym day and a day off keep the streak going', () => {
    const week = (from: string) => ['full', 'full', 'rest', 'full', 'full', 'full', 'rest'].map((k, i) => s(addDays(from, i), k as Stamp['kind']));
    expect(streak([...week('2027-03-08'), ...week('2027-03-15')], '2027-03-21')).toBe(10);
  });
  it('fills cards of 30 and unlocks on workout stamps only', () => {
    const many = Array.from({ length: 31 }, (_, i) => s(addDays('2027-01-01', i)));
    expect(card(many.slice(0, 30)).number).toBe(1); expect(card(many).number).toBe(2); expect(card(many).slots.filter(Boolean)).toHaveLength(1);
    expect(card([s('2027-01-01', 'rest')]).total).toBe(0); expect(unlocked(2)).toEqual([]); expect(unlocked(7)).toEqual(['band', 'scarf']); expect(unlocked(30)).toHaveLength(5);
  });
});
describe('storage and backup', () => {
  const list = [s('2026-12-26'), s('2026-12-27', 'rest', 480), s('2026-12-28', 'half')];
  it('a code restores the same card and never deletes stamps', () => { expect(fromCode(toCode(list))).toEqual(list); expect(merge([s('2026-12-20')], fromCode(` ${toCode(list)}\n`)!)).toHaveLength(4); });
  it('rejects damaged or foreign text', () => { expect(fromCode('hello')).toBeNull(); const c = toCode(list); expect(fromCode(c.replace(/^P9\.(.)/, (_, x) => 'P9.' + (x === 'A' ? 'B' : 'A')))).toBeNull(); });
  it('ignores bad saved data and keeps working without storage', () => {
    expect(parse('{oops', 'en').stamps).toEqual([]); expect(parse(JSON.stringify({ stamps: [{ date: '2026-02-31', kind: 'full', offset: 0 }, s('2026-12-28')] }), 'zh').stamps).toEqual([s('2026-12-28')]);
    const st = new Store('en', null); st.addStamps(list); expect(st.data.stamps).toHaveLength(3); expect(st.durable).toBe(false);
  });
});
