/**
 * Hero block diagram: a synthetic city's measured points standing on a 3D block of ground.
 * Height is the displacement since 2016, exaggerated, so the subsidence bowl, the tunnel trough
 * and the landslide sink while the years play. Plain canvas 2D with a perspective camera,
 * painted far to near; drag to turn it.
 */
import { rng, gauss, smooth, rampColor, hillH, land, bowlW, slideW, tunnelW, BOWL, UPLIFT, TUN } from './explorer';

const TAU = Math.PI * 2;
const SPAN = 10.92; // 2016.0 to 2026.92
const XR = 4.6, YR = 3.0; // half extents of the block, km
const EX = 0.0021; // vertical exaggeration, km of height per mm
const DEPTH = 0.95; // block thickness below the surface
const LO = -200, HI = 50; // colour range, mm
const BINS = 32;

const upliftW = (x: number, y: number) => Math.exp(-0.5 * (Math.hypot(x - UPLIFT.x, y - UPLIFT.y) / UPLIFT.s) ** 2);
/** smooth deformation surface (mm) without seasonal terms or noise */
const field = (x: number, y: number, t: number) => {
  const year = 2016 + t;
  const sw = slideW(x, y);
  return (BOWL.amp * bowlW(x, y) + UPLIFT.amp * upliftW(x, y) - 15 * sw) * t +
    TUN.amp * tunnelW(x, y) * smooth((year - 2022.2) / 1.4) - 9.5 * sw * Math.max(0, year - 2024) ** 2;
};
const relief = (x: number, y: number) => 0.3 * hillH(x, y);

export class Terrain3D {
  cv: HTMLCanvasElement;
  W = 0; H = 0; dpr = 1; S = 100; cx = 0; cy = 0;
  n = 0;
  x!: Float32Array; y!: Float32Array; h!: Float32Array;
  v!: Float32Array; sa!: Float32Array; sp!: Float32Array; tun!: Float32Array; acc!: Float32Array;
  t = SPAN;
  yaw = -0.34; elev = 0.58; dragYaw = 0; dragElev = 0;
  clock = 0;
  visible = true;
  reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  onYear?: (year: number) => void;

  constructor(cv: HTMLCanvasElement) {
    this.cv = cv;
  }

  layout() {
    const r = this.cv.getBoundingClientRect();
    this.W = Math.max(1, Math.round(r.width));
    this.H = Math.max(1, Math.round(r.height));
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.cv.width = Math.round(this.W * this.dpr);
    this.cv.height = Math.round(this.H * this.dpr);
    const wide = this.W >= 900;
    this.S = wide ? Math.min(this.W / 12.4, this.H / 7.4) : Math.min(this.W / 7.2, this.H / 7);
    this.cx = this.W / 2;
    this.cy = this.H * (wide ? 0.74 : 0.76);
  }

  generate() {
    const target = Math.round(Math.max(3200, Math.min(10000, (this.W * this.H) / 95)));
    const r = rng(42);
    const prob = [0, 0.82, 0.05, 0.03, 0.05, 0.3, 0.34, 1, 1, 0.75];
    const a = { x: [] as number[], y: [] as number[], h: [] as number[], v: [] as number[], sa: [] as number[], sp: [] as number[], tun: [] as number[], acc: [] as number[] };
    let tries = 0;
    while (a.x.length < target && tries++ < target * 30) {
      const x = (r() * 2 - 1) * XR, y = (r() * 2 - 1) * YR;
      const L = land(x, y, r());
      let p = prob[L.cls];
      if (L.cls === 1) p *= 0.35 + L.a;
      if (L.cls === 6) p *= 0.5 + L.a;
      if (L.cls === 4 && L.a > 0.3) p = 0.3;
      if (r() > p) continue;
      const bw = bowlW(x, y), sw = slideW(x, y), tw = tunnelW(x, y);
      let vel = BOWL.amp * bw + UPLIFT.amp * upliftW(x, y) - 15 * sw + gauss(r) * 0.9;
      if (L.cls === 8 && x > 1.45 && x < 2.75) vel += -9 * Math.sin(((x - 1.45) / 1.3) * Math.PI);
      a.x.push(x); a.y.push(y); a.h.push(relief(x, y)); a.v.push(vel);
      a.sa.push(L.cls === 7 ? 3.5 : 6.5 * bw + 1.2 * r());
      a.sp.push(L.cls === 7 ? 0.55 : 0.28 + 0.05 * gauss(r));
      a.tun.push(TUN.amp * tw);
      a.acc.push(-9.5 * sw);
    }
    this.n = a.x.length;
    this.x = Float32Array.from(a.x); this.y = Float32Array.from(a.y); this.h = Float32Array.from(a.h);
    this.v = Float32Array.from(a.v); this.sa = Float32Array.from(a.sa); this.sp = Float32Array.from(a.sp);
    this.tun = Float32Array.from(a.tun); this.acc = Float32Array.from(a.acc);
  }

  disp(i: number, t: number) {
    const year = 2016 + t;
    const sea = this.sa[i] * (Math.sin(TAU * (year - this.sp[i])) - Math.sin(TAU * (2016 - this.sp[i])));
    return this.v[i] * t + sea + this.tun[i] * smooth((year - 2022.2) / 1.4) + this.acc[i] * Math.max(0, year - 2024) ** 2;
  }

  /** world (x, y, z) to screen [px, py, depth, scale] */
  proj(x: number, y: number, z: number, cy: number, sy: number, ce: number, se: number): [number, number, number, number] {
    const x1 = x * cy - y * sy;
    const y1 = x * sy + y * cy; // toward the viewer
    const scrY = y1 * se - z * ce;
    const dz = -y1 * ce - z * se;
    const f = 10 / (10 + dz);
    return [this.cx + x1 * f * this.S, this.cy + scrY * f * this.S, dz, f];
  }

  draw() {
    const ctx = this.cv.getContext('2d')!;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    const yaw = this.yaw + this.dragYaw, elev = Math.max(0.3, Math.min(1.05, this.elev + this.dragElev));
    const cyw = Math.cos(yaw), syw = Math.sin(yaw), ce = Math.cos(elev), se = Math.sin(elev);
    const P = (x: number, y: number, z: number) => this.proj(x, y, z, cyw, syw, ce, se);
    const t = this.t;
    const top = (x: number, y: number) => relief(x, y) + field(x, y, t) * EX;

    // side faces of the block: the two that face the viewer
    const faces: [number, number, number, number][] = [[-XR, YR, XR, YR], [XR, YR, XR, -YR], [XR, -YR, -XR, -YR], [-XR, -YR, -XR, YR]];
    for (const [ax, ay, bx, by] of faces) {
      const nx = ay === by ? 0 : Math.sign(ax), ny = ay === by ? Math.sign(ay) : 0;
      // outward normal, rotated into view: faces with a normal toward the viewer are visible
      if (nx * syw + ny * cyw <= 0) continue;
      const k = 48, edge: [number, number][] = [];
      for (let i = 0; i <= k; i++) {
        const x = ax + ((bx - ax) * i) / k, y = ay + ((by - ay) * i) / k;
        const p = P(x, y, top(x, y));
        edge.push([p[0], p[1]]);
      }
      const b0 = P(bx, by, -DEPTH), b1 = P(ax, ay, -DEPTH);
      const g = ctx.createLinearGradient(0, Math.min(...edge.map((e) => e[1])), 0, Math.max(b0[1], b1[1]));
      g.addColorStop(0, '#1b2742');
      g.addColorStop(1, '#0c1322');
      ctx.beginPath();
      edge.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.lineTo(b0[0], b0[1]);
      ctx.lineTo(b1[0], b1[1]);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(170,180,200,0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // strata lines on the cut face
      ctx.beginPath();
      for (const d of [0.3, 0.58]) {
        for (let i = 0; i <= k; i++) {
          const x = ax + ((bx - ax) * i) / k, y = ay + ((by - ay) * i) / k;
          const p = P(x, y, -d + 0.05 * Math.sin(x * 1.3 + y * 0.9 + d * 7));
          i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
        }
      }
      ctx.strokeStyle = 'rgba(170,180,200,0.12)';
      ctx.stroke();
    }

    // surface: a fine grid that bends with the ground
    ctx.beginPath();
    const step = 0.4, ds = 0.15;
    for (let y = -YR; y <= YR + 1e-6; y += step) {
      for (let x = -XR, i = 0; x <= XR + 1e-6; x += ds, i++) {
        const p = P(x, y, top(x, y));
        i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
      }
    }
    for (let x = -XR; x <= XR + 1e-6; x += step) {
      for (let y = -YR, i = 0; y <= YR + 1e-6; y += ds, i++) {
        const p = P(x, y, top(x, y));
        i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
      }
    }
    ctx.strokeStyle = 'rgba(200,212,235,0.075)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // points, far to near in depth slabs, one path per colour within a slab
    const n = this.n, SL = 14;
    const px = new Float32Array(n), py = new Float32Array(n), pr = new Float32Array(n);
    const slab = new Uint8Array(n), bin = new Uint8Array(n);
    let dmin = Infinity, dmax = -Infinity;
    const dz = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const d = this.disp(i, t);
      const p = P(this.x[i], this.y[i], this.h[i] + d * EX);
      px[i] = p[0]; py[i] = p[1]; dz[i] = p[2]; pr[i] = p[3];
      if (p[2] < dmin) dmin = p[2];
      if (p[2] > dmax) dmax = p[2];
      bin[i] = Math.max(0, Math.min(BINS - 1, Math.round(((d - LO) / (HI - LO)) * (BINS - 1))));
    }
    const span = dmax - dmin || 1;
    const lists: number[][][] = Array.from({ length: SL }, () => Array.from({ length: BINS }, () => []));
    for (let i = 0; i < n; i++) {
      slab[i] = Math.max(0, Math.min(SL - 1, Math.floor(((dmax - dz[i]) / span) * SL)));
      lists[slab[i]][bin[i]].push(i);
    }
    const base = Math.max(1.2, Math.min(2.3, this.S / 52));
    for (let s = 0; s < SL; s++) {
      ctx.globalAlpha = 0.45 + 0.55 * (s / (SL - 1));
      for (let b = 0; b < BINS; b++) {
        const list = lists[s][b];
        if (!list.length) continue;
        ctx.fillStyle = rampColor(b / (BINS - 1));
        ctx.beginPath();
        for (const i of list) {
          const r = base * pr[i];
          ctx.moveTo(px[i] + r, py[i]);
          ctx.arc(px[i], py[i], r, 0, TAU);
        }
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  /** years played on a loop: flat in 2016, sinking to 2026, a pause, then back */
  tick(dt: number) {
    this.clock += dt;
    const C = 15, c = this.clock % C;
    let k: number;
    if (c < 1.2) k = 0;
    else if (c < 11.2) k = (c - 1.2) / 10;
    else if (c < 13.6) k = 1;
    else k = 1 - smooth((c - 13.6) / 1.4);
    this.t = k * SPAN;
    this.yaw = -0.34 + 0.2 * Math.sin(this.clock * 0.09);
    this.onYear?.(2016 + this.t);
  }

  start() {
    this.layout();
    this.generate();
    if (this.reduce) { this.t = SPAN; this.onYear?.(2016 + SPAN); this.draw(); }
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (this.visible && !document.hidden && !this.reduce) { this.tick(dt); this.draw(); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);

    // drag sideways to turn the block, up and down to tilt it
    let drag: { x: number; y: number; yaw: number; elev: number } | null = null;
    this.cv.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY, yaw: this.dragYaw, elev: this.dragElev };
      this.cv.setPointerCapture(e.pointerId);
    });
    this.cv.addEventListener('pointermove', (e) => {
      if (!drag) return;
      this.dragYaw = Math.max(-1.2, Math.min(1.2, drag.yaw + (e.clientX - drag.x) * 0.006));
      if (e.pointerType === 'mouse') this.dragElev = Math.max(-0.28, Math.min(0.45, drag.elev + (e.clientY - drag.y) * 0.004));
      if (this.reduce) this.draw();
    });
    const end = () => (drag = null);
    this.cv.addEventListener('pointerup', end);
    this.cv.addEventListener('pointercancel', end);

    let rt = 0;
    new ResizeObserver(() => {
      clearTimeout(rt);
      rt = window.setTimeout(() => {
        const r = this.cv.getBoundingClientRect();
        if (Math.round(r.width) !== this.W || Math.round(r.height) !== this.H) { this.layout(); this.generate(); this.draw(); }
      }, 160);
    }).observe(this.cv);
    new IntersectionObserver((es) => (this.visible = es[0].isIntersecting), { threshold: 0.05 }).observe(this.cv);
  }
}
