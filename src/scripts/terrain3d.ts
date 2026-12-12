/**
 * Hero block diagram: a synthetic city's measured points standing on a 3D block of ground.
 * Height is the displacement since 2016, exaggerated, so the subsidence bowl, the tunnel trough
 * and the landslide sink while the years play. Plain canvas 2D with a perspective camera,
 * painted far to near; drag to turn it.
 */
import { rng, gauss, smooth, rampColor, hillH, land, bowlW, slideW, tunnelW, BOWL, UPLIFT, TUN, SLIDE, riverY, railY, roadY, BRIDGE_X, cityD } from './explorer';

/** a building: rotated footprint (centre, half sizes, angle) and height, km */
type Bld = { x: number; y: number; hw: number; hd: number; c: number; s: number; h: number; k: [number, number][] };

const TAU = Math.PI * 2;
export const SPAN = 10.92; // 2016.0 to 2026.92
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
  roof!: Float32Array; owner!: Int16Array;
  blds: Bld[] = [];
  t = SPAN;
  yaw = -0.34; elev = 0.58; dragYaw = 0; dragElev = 0;
  clock = 0;
  hold = 0;
  visible = true;
  reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  playing = !this.reduce;
  dirty = true;
  sel = -1;
  /** screen positions from the last frame, for picking */
  sx = new Float32Array(0); sy = new Float32Array(0);
  onYear?: (year: number) => void;
  onPick?: (i: number) => void;
  onPlay?: (playing: boolean) => void;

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
    // the page may place the city: --city-x / --city-y (fractions of the frame), --city-w (fraction of width it may fill)
    const cs = getComputedStyle(this.cv);
    const num = (k: string) => { const v = parseFloat(cs.getPropertyValue(k)); return Number.isFinite(v) ? v : NaN; };
    const fx = num('--city-x'), fy = num('--city-y'), fw = num('--city-w');
    this.S = wide ? Math.min(this.W / 12.4, this.H / 7.4) : Math.min(this.W / 7.2, this.H / 7);
    if (fw > 0) this.S = Math.min(this.S, (this.W * fw) / 8.6);
    this.cx = this.W * (fx > 0 ? fx : 0.5);
    this.cy = this.H * (fy > 0 ? fy : wide ? 0.74 : 0.76);
  }

  generate() {
    this.sx = new Float32Array(0); this.sy = new Float32Array(0);
    const target = Math.round(Math.max(3200, Math.min(10000, (this.W * this.H) / 120)));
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
    this.makeBuildings();
  }

  /** City blocks get buildings, taller towards the centre; points that fall on a roof sit on it. */
  makeBuildings() {
    const r = rng(7);
    const blds: Bld[] = [];
    for (const old of [false, true]) {
      const th = old ? 0.5 : -0.21, c = Math.cos(th), s = Math.sin(th);
      const bs = old ? 0.17 : 0.24;
      for (let iu = -24; iu <= 24; iu++) for (let iv = -24; iv <= 24; iv++) {
        const u = (iu + 0.5) * bs, v = (iv + 0.5) * bs;
        const x = u * c + v * s, y = -u * s + v * c; // inverse of the grid rotation
        if (Math.abs(x) > XR - 0.25 || Math.abs(y) > YR - 0.25) continue;
        const inOld = Math.hypot(x + 1.05, y - 0.05) < 0.85;
        if (inOld !== old) continue;
        const cd = cityD(x, y);
        if (cd > 0.9 || Math.abs(y - riverY(x)) < 0.22 || Math.abs(y - railY(x)) < 0.12 || hillH(x, y) > 0.2) continue;
        if (Math.abs(y - roadY(x)) < 0.1 && x > 1.2) continue;
        if (r() > (old ? 0.5 : 0.42) * (1.15 - cd * 0.5)) continue;
        const core = Math.max(0, 1 - cd / 0.75);
        const tall = r() < 0.12 * core;
        const h = old ? 0.05 + 0.05 * r() : tall ? 0.22 + 0.24 * r() : 0.05 + 0.1 * r() + 0.08 * core;
        const hw = bs * (0.26 + 0.12 * r()), hd = bs * (tall ? 0.26 + 0.06 * r() : 0.24 + 0.14 * r());
        const k: [number, number][] = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([a, b]) => [x + a * c + b * s, y - a * s + b * c]);
        blds.push({ x, y, hw, hd, c, s, h, k });
      }
    }
    this.blds = blds;
    const n = this.n;
    this.roof = new Float32Array(n);
    this.owner = new Int16Array(n).fill(-1);
    for (let i = 0; i < n; i++) {
      const px = this.x[i], py = this.y[i];
      for (let b = 0; b < blds.length; b++) {
        const B = blds[b], dx = px - B.x, dy = py - B.y;
        if (Math.abs(dx) > 0.3 || Math.abs(dy) > 0.3) continue;
        const u = dx * B.c - dy * B.s, v = dx * B.s + dy * B.c;
        if (Math.abs(u) < B.hw && Math.abs(v) < B.hd) { this.roof[i] = B.h; this.owner[i] = b; break; }
      }
    }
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

    // ground: a faint fill over the whole top so the surface reads as solid
    ctx.beginPath();
    const ring: [number, number][] = [];
    for (let i = 0; i <= 40; i++) ring.push([-XR + (2 * XR * i) / 40, -YR]);
    for (let i = 1; i <= 28; i++) ring.push([XR, -YR + (2 * YR * i) / 28]);
    for (let i = 1; i <= 40; i++) ring.push([XR - (2 * XR * i) / 40, YR]);
    for (let i = 1; i < 28; i++) ring.push([-XR, YR - (2 * YR * i) / 28]);
    ring.forEach(([x, y], i) => { const p = P(x, y, top(x, y)); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
    ctx.closePath();
    ctx.fillStyle = 'rgba(28,40,64,0.42)';
    ctx.fill();

    // a line that lies on the ground, sampled along x
    const along = (f: (x: number) => number, x0: number, x1: number, off = 0) => {
      const k = Math.ceil((x1 - x0) / 0.08), out: [number, number][] = [];
      for (let i = 0; i <= k; i++) {
        const x = x0 + ((x1 - x0) * i) / k, y = f(x) + off;
        if (Math.abs(y) > YR) continue;
        const p = P(x, y, top(x, y));
        out.push([p[0], p[1]]);
      }
      return out;
    };
    const stroke = (pts: [number, number][], style: string, w: number, dash: number[] = []) => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.setLineDash(dash);
      ctx.strokeStyle = style;
      ctx.lineWidth = w;
      ctx.stroke();
      ctx.setLineDash([]);
    };
    const lw = Math.max(1, this.S / 90);
    // river
    const bankA = along(riverY, -XR, XR, -0.07), bankB = along(riverY, -XR, XR, 0.07).reverse();
    ctx.beginPath();
    [...bankA, ...bankB].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = 'rgba(56,104,170,0.38)';
    ctx.fill();
    stroke(bankA, 'rgba(140,180,230,0.3)', 1);
    stroke(bankB, 'rgba(140,180,230,0.3)', 1);
    // bridge, highway through the bowl, railway
    const by = riverY(BRIDGE_X);
    stroke([P(BRIDGE_X, by - 0.16, top(BRIDGE_X, by - 0.16) + 0.012), P(BRIDGE_X, by + 0.16, top(BRIDGE_X, by + 0.16) + 0.012)].map((p) => [p[0], p[1]] as [number, number]), 'rgba(225,232,245,0.7)', lw * 2.2);
    stroke(along(roadY, -0.3, XR), 'rgba(225,232,245,0.42)', lw * 2.4);
    stroke(along(railY, -XR, XR), 'rgba(225,232,245,0.36)', lw * 1.6, [lw * 5, lw * 3]);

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
      const p = P(this.x[i], this.y[i], this.h[i] + d * EX + this.roof[i]);
      px[i] = p[0]; py[i] = p[1]; dz[i] = p[2]; pr[i] = p[3];
      if (p[2] < dmin) dmin = p[2];
      if (p[2] > dmax) dmax = p[2];
      bin[i] = Math.max(0, Math.min(BINS - 1, Math.round(((d - LO) / (HI - LO)) * (BINS - 1))));
    }
    const span = dmax - dmin || 1;
    const slabOf = (d: number) => Math.max(0, Math.min(SL - 1, Math.floor(((dmax - d) / span) * SL)));
    // buildings: each corner stands on the ground, so a building in the bowl sinks and tilts with it
    const B = this.blds;
    const bSlab = new Uint8Array(B.length);
    const bByS: number[][] = Array.from({ length: SL }, () => []);
    const bGeo: { base: [number, number, number, number][]; roof: [number, number, number, number][] }[] = [];
    for (let b = 0; b < B.length; b++) {
      const k = B[b].k;
      const base = k.map(([x, y]) => P(x, y, top(x, y)));
      const roof = k.map(([x, y]) => P(x, y, top(x, y) + B[b].h));
      bGeo.push({ base, roof });
      const c = P(B[b].x, B[b].y, top(B[b].x, B[b].y) + B[b].h * 0.5);
      bSlab[b] = slabOf(c[2]);
      bByS[bSlab[b]].push(b);
    }
    const lists: number[][][] = Array.from({ length: SL }, () => Array.from({ length: BINS }, () => []));
    const roofs: number[][][] = Array.from({ length: SL }, () => Array.from({ length: BINS }, () => []));
    for (let i = 0; i < n; i++) {
      const o = this.owner[i];
      if (o >= 0) { roofs[bSlab[o]][bin[i]].push(i); continue; }
      slab[i] = slabOf(dz[i]);
      lists[slab[i]][bin[i]].push(i);
    }
    const base = Math.max(1.2, Math.min(2.3, this.S / 52));
    const dots = (L: number[][]) => {
      for (let b = 0; b < BINS; b++) {
        const list = L[b];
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
    };
    const quad = (q: [number, number, number, number][], fill: string) => {
      ctx.beginPath();
      q.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.stroke();
    };
    ctx.lineJoin = 'round';
    for (let s = 0; s < SL; s++) {
      const a = 0.45 + 0.55 * (s / (SL - 1));
      ctx.globalAlpha = a;
      dots(lists[s]);
      ctx.globalAlpha = 0.8 + 0.2 * (s / (SL - 1));
      ctx.strokeStyle = 'rgba(214,224,244,0.55)';
      ctx.lineWidth = 0.8;
      for (const b of bByS[s]) {
        const { base: bs, roof: rf } = bGeo[b], k = B[b].k;
        for (let e = 0; e < 4; e++) {
          const f = (e + 1) % 4;
          const ex = k[f][0] - k[e][0], ey = k[f][1] - k[e][1];
          const nx = ey, ny = -ex; // outward for this corner order
          if (nx * syw + ny * cyw <= 0) continue;
          const lit = (nx * -0.55 + ny * 0.84) / Math.hypot(nx, ny);
          quad([bs[e], bs[f], rf[f], rf[e]], lit > 0 ? '#56678e' : '#323e5e');
        }
        quad(rf, '#8494b8');
      }
      ctx.globalAlpha = a;
      dots(roofs[s]);
    }
    ctx.globalAlpha = 1;
    this.sx = px; this.sy = py;
    const i = this.sel;
    if (i >= 0 && i < n) {
      const g = P(this.x[i], this.y[i], this.h[i] + this.disp(i, t) * EX + this.roof[i] + 0.42);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(px[i], py[i]); ctx.lineTo(g[0], g[1]); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(g[0], g[1], 3, 0, TAU); ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fff';
      ctx.beginPath(); ctx.arc(px[i], py[i], 6.5, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(10,16,28,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(px[i], py[i], 8.5, 0, TAU); ctx.stroke();
    }
  }

  /** nearest drawn point to a screen position, or -1 */
  pick(x: number, y: number, maxD = 16) {
    let bi = -1, bd = maxD * maxD;
    for (let i = 0; i < this.sx.length; i++) {
      const d = (this.sx[i] - x) ** 2 + (this.sy[i] - y) ** 2;
      if (d < bd) { bd = d; bi = i; }
    }
    return bi;
  }

  /** representative points of each synthetic story, by world position */
  samples() {
    const at: Record<string, [number, number]> = {
      bowl: [BOWL.x, BOWL.y],
      tunnel: [(TUN.ax + TUN.bx) / 2 + 0.4, (TUN.ay + TUN.by) / 2 + 0.1],
      slide: [SLIDE.x, SLIDE.y],
      bridge: [BRIDGE_X, riverY(BRIDGE_X)],
      rail: [2.1, railY(2.1)],
      stable: [-2.1, -1.3],
    };
    const out: Record<string, number> = {};
    for (const [k, [cx, cy]] of Object.entries(at)) {
      let bi = -1, bd = Infinity;
      for (let i = 0; i < this.n; i++) {
        const d = Math.hypot(this.x[i] - cx, this.y[i] - cy);
        if (d < bd) { bd = d; bi = i; }
      }
      out[k] = bi;
    }
    return out;
  }

  /** synthetic time series of point i, one sample per 12 days, with small deterministic noise */
  series(i: number): [number, number][] {
    const r = rng(1000 + i * 7919), out: [number, number][] = [];
    for (let t = 0; t <= SPAN + 1e-6; t += 12 / 365.25) out.push([2016 + t, this.disp(i, t) + gauss(r) * 1.6]);
    return out;
  }

  select(i: number) { this.sel = i; this.dirty = true; this.onPick?.(i); }
  setT(t: number) { this.t = Math.max(0, Math.min(SPAN, t)); this.hold = 0; this.dirty = true; this.onYear?.(2016 + this.t); }
  play() {
    if (this.t >= SPAN - 0.01) this.t = 0;
    this.playing = true; this.onPlay?.(true);
  }
  pause() { this.playing = false; this.dirty = true; this.onPlay?.(false); }

  /** years play forward from 2016 to 2026, pause on the last year, then start again */
  tick(dt: number) {
    this.clock += dt;
    if (this.t >= SPAN) {
      this.hold += dt;
      if (this.hold > 2.2) { this.hold = 0; this.t = 0; }
    } else this.t = Math.min(SPAN, this.t + dt * (SPAN / 11));
    this.yaw = -0.34 + 0.2 * Math.sin(this.clock * 0.09);
    this.onYear?.(2016 + this.t);
  }

  start() {
    this.layout();
    this.generate();
    this.onYear?.(2016 + this.t);
    this.onPlay?.(this.playing);
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (this.visible && !document.hidden) {
        if (this.playing) { this.tick(dt); this.dirty = true; }
        if (this.dirty) { this.dirty = false; this.draw(); }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);

    // drag sideways to turn the block, up and down to tilt it
    let drag: { x: number; y: number; yaw: number; elev: number; moved: boolean } | null = null;
    this.cv.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY, yaw: this.dragYaw, elev: this.dragElev, moved: false };
      this.cv.setPointerCapture(e.pointerId);
    });
    this.cv.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) drag.moved = true;
      this.dirty = true;
      this.dragYaw = Math.max(-1.2, Math.min(1.2, drag.yaw + (e.clientX - drag.x) * 0.006));
      if (e.pointerType === 'mouse') this.dragElev = Math.max(-0.28, Math.min(0.45, drag.elev + (e.clientY - drag.y) * 0.004));
    });
    const end = () => (drag = null);
    this.cv.addEventListener('pointerup', (e) => {
      if (drag && !drag.moved) {
        const r = this.cv.getBoundingClientRect();
        const i = this.pick(e.clientX - r.left, e.clientY - r.top, e.pointerType === 'touch' ? 24 : 14);
        if (i >= 0) this.select(i);
      }
      end();
    });
    this.cv.addEventListener('pointercancel', end);

    let rt = 0;
    new ResizeObserver(() => {
      clearTimeout(rt);
      rt = window.setTimeout(() => {
        const r = this.cv.getBoundingClientRect();
        if (Math.round(r.width) !== this.W || Math.round(r.height) !== this.H) { this.layout(); this.generate(); this.sel = -1; this.onPick?.(-1); this.dirty = true; }
      }, 160);
    }).observe(this.cv);
    new IntersectionObserver((es) => (this.visible = es[0].isIntersecting), { threshold: 0.05 }).observe(this.cv);
  }
}
