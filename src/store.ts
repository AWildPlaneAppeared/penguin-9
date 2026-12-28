import { STORE_PREFIX, REST_CHOICES, type UnlockId, UNLOCKS } from './config';
import type { SetResult } from './engine';
import { isDate, merge, type Stamp, type StampKind } from './streak';

export interface Settings { lang: 'zh' | 'en'; restSec: number; sound: boolean; music: boolean; off: UnlockId[]; installSeen: boolean }
export interface Session { date: string; offset: number; startedAt: number; finishedAt: number | null; sets: SetResult[] }
export interface Data { schema: 1; stamps: Stamp[]; sessions: Session[]; current: Session | null; settings: Settings }

const KEY = STORE_PREFIX + 'data';
export const defaults = (lang: 'zh' | 'en'): Data => ({
  schema: 1, stamps: [], sessions: [], current: null, settings: { lang, restSec: 30, sound: true, music: true, off: [], installSeen: false },
});
const KINDS: StampKind[] = ['full', 'half', 'rest'];
const cleanStamps = (v: unknown): Stamp[] => (Array.isArray(v) ? v : []).flatMap(s =>
  s && isDate(s.date) && KINDS.includes(s.kind) && Number.isInteger(s.offset) && Math.abs(s.offset) <= 840 ? [{ date: s.date, kind: s.kind, offset: s.offset }] : []);

export function parse(text: string | null, lang: 'zh' | 'en'): Data {
  const d = defaults(lang);
  if (!text) return d;
  try {
    const v = JSON.parse(text), s = v.settings ?? {};
    d.stamps = merge([], cleanStamps(v.stamps));
    d.sessions = Array.isArray(v.sessions) ? v.sessions : [];
    d.current = v.current && isDate(v.current.date) && Array.isArray(v.current.sets) ? v.current : null;
    d.settings = {
      lang: s.lang === 'zh' || s.lang === 'en' ? s.lang : lang, restSec: (REST_CHOICES as readonly number[]).includes(s.restSec) ? s.restSec : 30,
      sound: s.sound !== false, music: s.music !== false, off: Array.isArray(s.off) ? s.off.filter((x: UnlockId) => UNLOCKS.some(u => u.id === x)) : [], installSeen: s.installSeen === true,
    };
  } catch { /* unreadable data starts fresh */ }
  return d;
}

export class Store {
  data: Data;
  /** False when the browser refuses to keep data, such as some private windows. */
  durable = true;
  constructor(lang: 'zh' | 'en', private box: Pick<Storage, 'getItem' | 'setItem'> | null = safeBox()) {
    this.data = parse(box?.getItem(KEY) ?? null, lang);
    if (!box) this.durable = false;
  }
  save() { try { if (!this.box) throw 0; this.box.setItem(KEY, JSON.stringify(this.data)); } catch { this.durable = false; } }
  addStamps(s: Stamp[]) { this.data.stamps = merge(this.data.stamps, s); this.save(); }
}
function safeBox() { try { const k = STORE_PREFIX + 'probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch { return null; } }

/* Backup code: P9.<payload>.<check>. Dates and stamp kinds only. */
const check = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h.toString(36); };
export function toCode(stamps: Stamp[]): string {
  const p = btoa(JSON.stringify(stamps.map(s => [s.date, KINDS.indexOf(s.kind), s.offset]))).replace(/=+$/, '');
  return `P9.${p}.${check(p)}`;
}
export function fromCode(text: string): Stamp[] | null {
  const m = /^P9\.([A-Za-z0-9+/]+)\.([a-z0-9]+)$/.exec(text.replace(/\s+/g, ''));
  if (!m || check(m[1]) !== m[2]) return null;
  try { return cleanStamps((JSON.parse(atob(m[1])) as unknown[][]).map(([date, k, offset]) => ({ date, kind: KINDS[k as number], offset }))); } catch { return null; }
}
