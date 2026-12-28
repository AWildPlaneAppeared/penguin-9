import { IDLE, type Move } from './moves';
import { Penguin, type Look } from './penguin';
import { mix, poseAt, ramp, type Pose } from './rig';

/** Paints the scene and places the penguin inside the box the current screen reserves for it. */
export class Stage {
  private c: CanvasRenderingContext2D; private p: Penguin; private back = document.createElement('canvas');
  private W = 0; private H = 0; private D = 1; private S = 1; private CX = 0; private GY = 0; private dawn = false;
  private move: Move = IDLE; private from: Pose | null = null; private shown: Pose | null = null; private since = -9;

  constructor(readonly cv: HTMLCanvasElement, private look: Look) { this.c = cv.getContext('2d')!; this.p = new Penguin(this.c); }

  fit(box: DOMRect) {
    const cv = this.cv; this.D = Math.min(devicePixelRatio || 1, 2); this.W = cv.clientWidth; this.H = cv.clientHeight;
    if (!this.W || !this.H) return;
    const w = Math.round(this.W * this.D), h = Math.round(this.H * this.D); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    this.S = Math.max(0.2, Math.min(box.width / 236, box.height / 246)); this.CX = box.left + box.width / 2;
    this.GY = Math.min(box.bottom - 14 * this.S, box.top + box.height / 2 + 112 * this.S);
    this.dawn = this.look.has('dawn'); this.scene();
  }
  private scene() {
    const { W, H, GY, CX, D } = this, k = this.back; k.width = this.cv.width; k.height = this.cv.height; const b = k.getContext('2d')!; b.scale(D, D);
    const sky = this.dawn ? ['#3b1466', '#d9447f', '#ffc06a'] : ['#2b0b4a', '#6d1a86', '#ff5f8f'], hills = this.dawn ? '#c93f6f' : '#a62a83', ice = this.dawn ? ['#ff9a6b', '#a83a7c', '#3a1050'] : ['#8b3fd0', '#4f1a8c', '#210840'];
    let g = b.createLinearGradient(0, 0, 0, GY); sky.forEach((x, i) => g.addColorStop([0, 0.55, 1][i], x)); b.fillStyle = g; b.fillRect(0, 0, W, H);
    b.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      g = b.createLinearGradient(0, H * (0.06 + i * 0.09), 0, H * (0.34 + i * 0.09)); g.addColorStop(0, '#37e6ff00'); g.addColorStop(0.6, ['#37e6ff30', '#8f6bff38', '#ffb45a26'][i]); g.addColorStop(1, '#37e6ff00'); b.fillStyle = g;
      b.beginPath(); b.moveTo(0, H * (0.12 + i * 0.08)); b.bezierCurveTo(W * 0.3, H * i * 0.1, W * 0.6, H * (0.26 + i * 0.06), W, H * (0.06 + i * 0.09)); b.lineTo(W, H * (0.3 + i * 0.09)); b.bezierCurveTo(W * 0.6, H * (0.46 + i * 0.05), W * 0.3, H * (0.2 + i * 0.1), 0, H * (0.36 + i * 0.08)); b.fill();
    }
    b.globalCompositeOperation = 'source-over';
    const hill = Math.min(H, GY * 1.4); b.fillStyle = hills; b.beginPath(); b.moveTo(0, GY);
    [[0, 0.1], [0.09, 0.17], [0.17, 0.08], [0.28, 0.13], [0.4, 0.05], [0.55, 0.09], [0.68, 0.04], [0.8, 0.15], [0.9, 0.09], [1, 0.18]].forEach(([x, y]) => b.lineTo(W * x, GY - hill * y)); b.lineTo(W, GY); b.fill();
    const F0 = GY - 22 * this.S * 0.6; g = b.createLinearGradient(0, F0, 0, H); ice.forEach((x, i) => g.addColorStop([0, 0.3, 1][i], x)); b.fillStyle = g; b.fillRect(0, F0, W, H - F0);
    b.strokeStyle = '#ffffff22'; b.lineWidth = 1.5; const r = Math.max(W, 700); for (let i = -11; i <= 11; i++) { b.beginPath(); b.moveTo(CX + i * r * 0.055, F0); b.lineTo(CX + i * r * 0.2, H); b.stroke(); }
  }
  /** `t` is the loop position, `beat` the position inside one beat, `time` a running clock. */
  draw(move: Move, t: number, beat: number, time: number, still = false) {
    const { c, D, W, GY, S, CX } = this; if (!W) return;
    if (move !== this.move) { this.from = this.shown && !!move.front === !!this.move.front ? this.shown : null; this.since = time; this.move = move; }
    const e = still ? 1 : ramp(time - this.since, 0, 0.4), target = poseAt(move, t), pose = this.from && e < 1 ? mix(this.from, target, e) : target;
    this.shown = pose;
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.back, 0, 0); c.setTransform(D, 0, 0, D, 0, 0); c.lineCap = c.lineJoin = 'round'; c.fillStyle = '#fff';
    for (let i = 0; i < 26; i++) { c.globalAlpha = 0.25 + (0.4 * (i % 3)) / 2; c.beginPath(); c.arc((i * 137.5 + Math.sin(time * 0.6 + i) * 14 + W) % W, (i * 71.3 + time * (9 + (i % 5) * 4)) % GY, 1 + (i % 3) * 0.7, 0, 7); c.fill(); }
    c.globalAlpha = 1; c.translate(CX, GY); c.scale(S, -S);
    const pulse = 1 - beat; c.globalCompositeOperation = 'lighter';
    for (const [r, a] of [[96, 0.1], [74, 0.16], [50, 0.2]]) { c.globalAlpha = a * (0.55 + 0.45 * pulse); c.fillStyle = '#37e6ff'; c.beginPath(); c.ellipse(0, -2, r * (1 + 0.06 * pulse), r * 0.17, 0, 0, 7); c.fill(); }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    if (move.wall) this.p.wall(move.wall);
    this.p.draw(move, t, time, this.look, pose, e >= 1);
  }
}
