import { CARD_SIZE, DAYS_OFF_PER_WEEK, HALF_STAMP_SETS, UNLOCKS, type UnlockId } from './config';
import type { SetResult } from './engine';

export type StampKind = 'full' | 'half' | 'rest';
export interface Stamp { date: string; kind: StampKind; offset: number } // offset = minutes ahead of UTC
const RANK: Record<StampKind, number> = { rest: 0, half: 1, full: 2 };

/** The device's own calendar date. Never derived from UTC. */
export const localDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const offsetOf = (d: Date) => -d.getTimezoneOffset();
const serial = (date: string) => { const [y, m, d] = date.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
export const addDays = (date: string, n: number) => new Date((serial(date) + n) * 864e5).toISOString().slice(0, 10);
export const weekOf = (date: string) => { const monday = addDays(date, -((serial(date) + 3) % 7)); return Array.from({ length: 7 }, (_, i) => addDays(monday, i)); };
export const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && addDays(s, 0) === s;

export const sortStamps = (s: Stamp[]) => [...s].sort((a, b) => (a.date < b.date ? -1 : 1));
/** One stamp per date. The better stamp wins, and nothing is ever removed. */
export function merge(a: Stamp[], b: Stamp[]): Stamp[] {
  const m = new Map(a.map(s => [s.date, s]));
  for (const s of b) { const old = m.get(s.date); if (!old || RANK[s.kind] > RANK[old.kind]) m.set(s.date, s); }
  return sortStamps([...m.values()]);
}
export function stampFor(results: SetResult[], total: number): 'full' | 'half' | null {
  const n = results.filter(r => r.status === 'done').length;
  return n >= total ? 'full' : n >= HALF_STAMP_SETS ? 'half' : null;
}
export function canRest(stamps: Stamp[], today: string): boolean {
  const week = weekOf(today);
  return !stamps.some(s => s.date === today) && stamps.filter(s => s.kind === 'rest' && week.includes(s.date)).length < DAYS_OFF_PER_WEEK;
}
/** Workout days in a row up to today. Rest days hold the streak without adding to it. */
export function streak(stamps: Stamp[], today: string): number {
  const list = sortStamps(stamps).filter(s => s.date <= today);
  let count = 0, next: { date: string; offset: number } | null = null;
  for (let i = list.length - 1; i >= 0; i--) {
    const s = list[i], gap = serial(next ? next.date : today) - serial(s.date);
    // Today may still be open. One missing date is forgiven when the time zone changed, because a flight can skip it.
    const allowed = next && next.offset !== s.offset ? 2 : 1;
    if (gap > allowed) break;
    if (s.kind !== 'rest') count++;
    next = s;
  }
  return count;
}
export const workouts = (stamps: Stamp[]) => sortStamps(stamps).filter(s => s.kind !== 'rest');
export function card(stamps: Stamp[]) {
  const w = workouts(stamps), n = w.length, page = n === 0 ? 0 : Math.floor((n - 1) / CARD_SIZE);
  return { total: n, number: page + 1, slots: Array.from({ length: CARD_SIZE }, (_, i) => w[page * CARD_SIZE + i] ?? null) };
}
export const unlocked = (total: number): UnlockId[] => UNLOCKS.filter(u => total >= u.at).map(u => u.id);
