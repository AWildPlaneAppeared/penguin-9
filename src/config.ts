export const APP = { zh: '企鹅九式', en: 'Penguin 9' };
export const BPM = 120;
export const READY_SEC = 3;
export const REST_CHOICES = [30, 45, 60] as const;
export const HALF_STAMP_SETS = 3;
export const DAYS_OFF_PER_WEEK = 2; // rest or gym, Monday to Sunday
export const CARD_SIZE = 30;
export const UNLOCKS = [
  { at: 3, id: 'band' }, { at: 7, id: 'scarf' }, { at: 14, id: 'dawn' }, { at: 21, id: 'shades' }, { at: 30, id: 'gold' },
] as const;
export type UnlockId = (typeof UNLOCKS)[number]['id'];
export const STORE_PREFIX = 'penguin9-'; // every project site on one github.io address shares storage
