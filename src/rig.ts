import type { Move } from './moves';

export const rad = (d: number) => (d * Math.PI) / 180;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const ramp = (v: number, a: number, b: number) => { const x = clamp((v - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export type Pose = number[]; // hipX, hipY, lean, nearFoot, farFoot, nearHand, farHand

export function poseAt(move: Move, t: number): Pose {
  t = ((t % 1) + 1) % 1;
  const k = move.keys; let i = 0;
  while (i < k.length - 2 && t >= k[i + 1][0]) i++;
  const a = k[i], b = k[i + 1], e = ramp(t, a[0], b[0]);
  return a.slice(1).map((v, j) => v + (b[j + 1] - v) * e);
}
export const mix = (a: Pose, b: Pose, e: number): Pose => a.map((v, i) => v + (b[i] - v) * e);

/** Two-bone IK with cartoon stretch. Returns the knee or elbow. */
export function joint(ax: number, ay: number, bx: number, by: number, seg: number, side: number): [number, number] {
  const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 0.001, s = Math.max(seg, d / 2), h = Math.sqrt(Math.max(0, s * s - (d * d) / 4));
  return [(ax + bx) / 2 - ((side * dy) / d) * h, (ay + by) / 2 + ((side * dx) / d) * h];
}
