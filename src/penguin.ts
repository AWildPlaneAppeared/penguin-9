import type { UnlockId } from './config';
import { loopSec } from './program';
import type { Move } from './moves';
import { joint, poseAt, rad, ramp, type Pose } from './rig';

const BODY = '#3d1468', FAR = '#280b48', BELLY = '#ffeef6', PINK = '#ff4fb0', CYAN = '#37e6ff', FOOT = '#ff9a3d', LEAD = '#ffe14a', INK = '#22063d';
type Draw = (outline: number, colour: string) => void;
type Shape = [Draw, string];
export interface Look { has: (u: UnlockId) => boolean }

export class Penguin {
  constructor(private c: CanvasRenderingContext2D) {}

  private limb(pts: number[][], w: number): Draw {
    const c = this.c;
    return (o, col) => { c.strokeStyle = col; c.lineWidth = w + 2 * o; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); };
  }
  private local(x: number, y: number, r: number, path: () => void): Draw {
    const c = this.c;
    return (o, col) => { c.save(); c.translate(x, y); c.rotate(r); c.beginPath(); path(); c.fillStyle = col; c.fill(); if (o) { c.strokeStyle = col; c.lineWidth = 2 * o; c.stroke(); } c.restore(); };
  }
  /** The glow is stacked strokes. Canvas blur is too slow on older iPads. */
  layer(shapes: Shape[], glow: string, line = '#fff', alpha = 1) {
    const c = this.c;
    c.globalCompositeOperation = 'lighter';
    for (const [o, a] of [[13, 0.07], [8.5, 0.1], [5, 0.18]]) { c.globalAlpha = a * alpha; for (const [d] of shapes) d(o, glow); }
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = alpha; for (const [d] of shapes) d(2.4, line);
    c.globalAlpha = 1; for (const [d, f] of shapes) d(0, f);
  }
  wall(x: number) { const c = this.c; c.fillStyle = '#ffffff1f'; c.fillRect(x - 16, 0, 16, 176); this.layer([[this.limb([[x, 2], [x, 176]], 2), '#fff']], CYAN); }

  private build(move: Move, p: Pose) {
    const c = this.c, [hx, hy, lean, nfx, nfy, ffx, ffy, nhx, nhy, fhx, fhy] = p, a = rad(lean), F = !!move.front;
    const cx = hx + 44 * Math.sin(a), cy = hy + 44 * Math.cos(a);
    const lift = Math.min(30, Math.max(0, lean) * 0.65) - 14 * ramp(-lean, 40, 82), ha = rad(lean - lift * 0.6), hr = rad(lean - lift);
    const kx = cx + 31 * Math.sin(ha), ky = cy + 31 * Math.cos(ha);
    const hull = (r1: number, r2: number, L: number) => () => { const f = Math.asin((r1 - r2) / L); c.arc(0, 0, r1, f, Math.PI - f, true); c.arc(0, L, r2, Math.PI - f, f, true); c.closePath(); };
    const leg = (fx: number, fy: number, s: number) => { const ax = F ? hx + s * 13 : hx, ay = F ? hy - 6 : hy; return this.limb([[ax, ay], joint(ax, ay, fx, fy, 35, F ? -s : 1), [fx, fy]], 15); };
    const arm = (x: number, y: number, s: number) => {
      const ax = F ? cx + s * 21 : cx, ay = F ? cy + 4 : cy, up = F ? ramp(y, ay, ay + 50) : 0;
      const seg = up ? Math.max(31, (Math.hypot(x - ax, y - ay) / 2) * (1 + 0.22 * up)) : 31;
      return this.limb([[ax, ay], joint(ax, ay, x, y, seg, F ? (up ? s : -s) : -1), [x, y]], 14);
    };
    const foot = (fx: number, fy: number, s: number) => {
      let r = move.foot != null ? rad(move.foot) : rad(-68 * ramp(lean, 60, 80));
      if (move.foot == null && lean < 40 && !F) { if (fx < hx - 25) r = rad(-55); else if (fy > 12) r = rad(-24 * ramp(fy, 12, 36)); }
      return this.local(fx, fy, r, () => c.ellipse(F ? s * 4 : 8, -1, F ? 13 : 15, 6.5, 0, 0, 7));
    };
    const body: Shape[] = [[this.local(hx, hy, -a, hull(32, 26, 44)), BODY], [this.local(kx, ky, -hr, () => c.arc(0, 0, 29, 0, 7)), BODY]];
    if (!F) body.push(
      [this.local(hx, hy, -a, () => { c.moveTo(-26, -8); c.lineTo(-44, -14); c.lineTo(-28, -24); c.closePath(); }), BODY],
      [this.local(kx, ky, -hr, () => { c.moveTo(24, 8); c.quadraticCurveTo(46, 2, 45, -3); c.quadraticCurveTo(40, -9, 24, -9); c.closePath(); }), FOOT]);
    return { hx, hy, a, cx, cy, kx, ky, hr, F, body, raised: nhy > cy + 18,
      far: [[leg(ffx, ffy, 1), FAR], [foot(ffx, ffy, 1), '#d9731f'], [arm(fhx, fhy, 1), FAR]] as Shape[],
      farLeg: [[leg(ffx, ffy, 1), BODY], [foot(ffx, ffy, 1), FOOT]] as Shape[], farArm: [[arm(fhx, fhy, 1), BODY]] as Shape[],
      nearLeg: [[leg(nfx, nfy, -1), BODY], [foot(nfx, nfy, -1), FOOT]] as Shape[], nearArm: [[arm(nhx, nhy, -1), LEAD]] as Shape[] };
  }

  private face(q: ReturnType<Penguin['build']>, time: number, eyes: 'open' | 'shut', look: Look) {
    const c = this.c, { F } = q, band = look.has('band') ? '#25e0c0' : PINK;
    const dot = (col: string, x: number, y: number, rx: number, ry: number) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
    c.save(); c.translate(q.hx, q.hy); c.rotate(-q.a);
    if (F) dot(BELLY, 0, 16, 22, 34); else dot(BELLY, 13, 16, 16, 34);
    if (look.has('scarf')) {
      c.strokeStyle = '#ff5a4d'; c.lineWidth = 11; c.beginPath(); c.moveTo(-22, 50); c.quadraticCurveTo(0, 40, 24, 50); c.stroke();
      c.lineWidth = 9; c.beginPath(); const w = Math.sin(time * 5) * 4, x = F ? 13 : -20; c.moveTo(x, 46); c.quadraticCurveTo(x - (F ? 0 : 9), 34, x + (F ? 3 : -13) + w, 22); c.stroke();
    }
    c.restore();
    c.save(); c.translate(q.kx, q.ky); c.rotate(-q.hr);
    c.save(); c.beginPath(); c.arc(0, 0, 29, 0, 7); c.clip();
    if (F) { dot(BELLY, -10, -4, 13, 15); dot(BELLY, 10, -4, 13, 15); dot(BELLY, 0, -14, 17, 12); } else dot(BELLY, 17, -5, 18, 17);
    c.strokeStyle = band; c.lineWidth = 8; c.beginPath(); c.moveTo(-34, 13); c.quadraticCurveTo(0, F ? 18 : 22, 34, 13); c.stroke();
    const shut = eyes === 'shut' || time % 3.7 < 0.12;
    for (const x of F ? [-10, 10] : [13]) {
      if (shut) { c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.arc(x, -1, 4.4, 0.2, Math.PI - 0.2); c.stroke(); } else { dot(INK, x, 1, 4.2, 5.4); dot('#fff', x + 1.4, 3, 1.6, 1.6); }
    }
    for (const x of F ? [-18, 18] : [7]) dot('#ff9ec4', x, -10, 4.6, 3);
    if (F) { c.fillStyle = FOOT; c.beginPath(); c.moveTo(-8, -6); c.quadraticCurveTo(0, -1, 8, -6); c.quadraticCurveTo(0, -17, -8, -6); c.fill(); }
    c.restore();
    if (look.has('shades')) {
      c.fillStyle = '#16042b'; c.strokeStyle = '#ffe14a'; c.lineWidth = 2;
      for (const x of F ? [-11, 11] : [16]) { c.beginPath(); c.moveTo(x - 9, 7); c.lineTo(x + 9, 7); c.quadraticCurveTo(x + 9, -6, x, -6); c.quadraticCurveTo(x - 9, -6, x - 9, 7); c.fill(); c.stroke(); }
      c.beginPath(); c.moveTo(F ? -2 : 7, 5); c.lineTo(F ? 2 : -20, 5); c.stroke();
    }
    if (!F) {
      const w = Math.sin(time * 7) * 5; c.strokeStyle = band; c.lineWidth = 6;
      c.beginPath(); c.moveTo(-28, 13); c.quadraticCurveTo(-40, 16 + w, -48, 8 + w); c.moveTo(-28, 13); c.quadraticCurveTo(-38, 8 - w * 0.6, -42, -3 - w * 0.6); c.stroke();
    }
    c.restore();
  }

  draw(move: Move, t: number, time: number, look: Look, pose = poseAt(move, t), echoes = true) {
    const c = this.c, line = look.has('gold') ? '#ffd84d' : '#fff', dt = 0.07 / loopSec(move);
    const moving = !move.calm && (move.kind === 'reps' || move.id === 'highknee' || move.id === 'cheer');
    if (moving && echoes) for (const [n, col, al] of [[2, CYAN, 0.22], [1, PINK, 0.34]] as const) {
      const g = this.build(move, poseAt(move, t - n * dt)); c.globalCompositeOperation = 'lighter'; c.globalAlpha = al * 0.35;
      for (const [d] of [...g.body, ...g.nearLeg, ...g.nearArm, ...g.farArm]) d(3, col);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
    const q = this.build(move, pose), shut = ['plank', 'wallsit', 'sleep', 'cheer'].includes(move.id) ? 'shut' : 'open';
    if (q.F) {
      const arms = () => { this.layer(q.farArm, CYAN, line); this.layer(q.nearArm, LEAD, line); };
      this.layer([...q.farLeg, ...q.nearLeg], CYAN, line); if (q.raised) arms();
      this.layer(q.body, PINK, line); this.face(q, time, shut, look); if (!q.raised) arms();
    } else {
      this.layer(q.far, CYAN, line, 0.75); this.layer(q.body, PINK, line); this.face(q, time, shut, look);
      this.layer(q.nearLeg, CYAN, line); this.layer(q.nearArm, LEAD, line);
    }
  }
}
