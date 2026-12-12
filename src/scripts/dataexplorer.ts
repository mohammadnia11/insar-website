/**
 * SARV Data Explorer: a synthetic InSAR delivery for a fictional city.
 *
 * A 3D motion field (east, north, up) is projected into the line of sight of four acquisition
 * set-ups: Sentinel-1 or NISAR, ascending or descending. Each set-up has its own coherence,
 * geometric masks (layover, shadow), archive length, noise and velocity uncertainty, so the
 * map changes the way a real delivery would. Nothing here is a measurement.
 */
import { rng, gauss, smooth, rampColor, hillH, land, bowlW, slideW, tunnelW, BOWL, UPLIFT, TUN, SLIDE, riverY, railY, BRIDGE_X } from './explorer';

const TAU = Math.PI * 2;
const D2R = Math.PI / 180;
const T0 = 2016.0, T1 = 2026.92;
const XR = 4.6, YR = 3.0; // world half extents, km; +x east, +y south
const RELIEF = 1.1; // km of relief per unit of hillH

export type Sensor = 's1' | 'nisar';
export type Geom = 'asc' | 'desc';
export type Layer = 'vel' | 'cum' | 'coh' | 'unc' | 'geo';
type Setup = { sensor: Sensor; geom: Geom };

const SENSORS = {
  s1: { lambda: 5.55, start: 2016.0, label: 'C' },
  nisar: { lambda: 24.0, start: 2025.85, label: 'L' },
} as const;
const HEADING = { asc: 348, desc: 192 } as const; // degrees from north

/** acquisition dates (decimal years) of a set-up: Sentinel-1 at 6 days with two satellites, 12 with one */
function dates(s: Setup): number[] {
  const out: number[] = [];
  let t = SENSORS[s.sensor].start;
  while (t <= T1) {
    out.push(t);
    let step = 12;
    if (s.sensor === 's1' && ((t >= 2016.8 && t < 2021.98) || t >= 2025.4)) step = 6;
    t += step / 365.25;
  }
  return out;
}

const upliftW = (x: number, y: number) => Math.exp(-0.5 * (Math.hypot(x - UPLIFT.x, y - UPLIFT.y) / UPLIFT.s) ** 2);
const relief = (x: number, y: number) => RELIEF * hillH(x, y);

/** a simple diverging-free sequential ramp for coherence, uncertainty and incidence */
const SEQ: [number, [number, number, number]][] = [
  [0, [32, 26, 74]], [0.25, [52, 72, 150]], [0.5, [26, 140, 160]], [0.75, [96, 200, 150]], [1, [236, 236, 140]],
];
function seqColor(t: number) {
  t = Math.max(0, Math.min(1, t));
  for (let i = 1; i < SEQ.length; i++) {
    if (t <= SEQ[i][0]) {
      const [a, ca] = SEQ[i - 1], [b, cb] = SEQ[i], k = (t - a) / (b - a);
      return `rgb(${ca.map((c, j) => Math.round(c + (cb[j] - c) * k)).join(',')})`;
    }
  }
  return `rgb(${SEQ[SEQ.length - 1][1].join(',')})`;
}
export const seqCss = () => `linear-gradient(90deg, ${SEQ.map(([t, c]) => `rgb(${c.join(',')}) ${t * 100}%`).join(', ')})`;

type PointSet = {
  valid: Uint8Array; coh: Float32Array; vel: Float32Array; sig: Float32Array;
  inc: Float32Array; linc: Float32Array; mask: Uint8Array; // 0 ok, 1 layover, 2 shadow, 3 low coherence
  e: [number, number, number][];
};

export class DataExplorer {
  root: HTMLElement;
  cv: HTMLCanvasElement;
  base: HTMLCanvasElement;
  W = 0; H = 0; dpr = 1; s = 80; ox = 0; oy = 0;
  n = 0;
  x!: Float32Array; y!: Float32Array; cls!: Uint8Array; seed!: Float32Array;
  sets = new Map<string, PointSet>();
  layer: Layer = 'vel';
  setup: Setup = { sensor: 's1', geom: 'asc' };
  date = T1;
  sel = -1;
  compare = true;
  samples: Record<string, number> = {};
  px!: Float32Array; py!: Float32Array;
  onSelect?: (i: number) => void;
  onChange?: () => void;

  constructor(root: HTMLElement) {
    this.root = root;
    this.cv = root.querySelector('[data-dx-points]')!;
    this.base = root.querySelector('[data-dx-base]')!;
  }

  /* model ------------------------------------------------------------------ */
  /** displacement (east, north, up) in mm at decimal year `year`, relative to 2016.0 */
  motion(i: number, year: number): [number, number, number] {
    const x = this.x[i], y = this.y[i], t = year - T0;
    const bw = bowlW(x, y), sw = slideW(x, y), tw = tunnelW(x, y);
    let up = (BOWL.amp * bw + UPLIFT.amp * upliftW(x, y)) * t + TUN.amp * tw * smooth((year - 2022.2) / 1.4);
    if (this.cls[i] === 8 && x > 1.45 && x < 2.75) up += -9 * Math.sin(((x - 1.45) / 1.3) * Math.PI) * t;
    // seasonal: aquifer cycle in the bowl, thermal cycle on the bridge
    const amp = this.cls[i] === 7 ? 3.5 : 6.5 * bw + 0.8 * this.seed[i];
    up += amp * (Math.sin(TAU * (year - 0.28)) - Math.sin(TAU * (T0 - 0.28)));
    // horizontal: the bowl pulls inward, the landslide moves downslope (south-west)
    const pull = 0.09 * -BOWL.amp * bw * t; // mm of inward motion per km from the centre
    let e = pull * (BOWL.x - x), nn = pull * (y - BOWL.y); // y points south, so north = y - centre
    const S = (15 * t + 9.5 * Math.max(0, year - 2024) ** 2) * sw;
    e += -0.72 * S; nn += -0.3 * S; up += -0.5 * S;
    if (this.cls[i] === 7) e += 2.4 * (Math.sin(TAU * (year - 0.55)) - Math.sin(TAU * (T0 - 0.55))); // deck expansion
    return [e, nn, up];
  }

  /** line-of-sight unit vector (east, north, up), ground to satellite, and incidence angle */
  losVector(x: number, g: Geom): { e: [number, number, number]; inc: number } {
    const inc = (39.2 + (g === 'asc' ? 0.07 : -0.07) * x) * D2R;
    const phi = (HEADING[g] - 90) * D2R;
    return { e: [Math.sin(inc) * Math.sin(phi), Math.sin(inc) * Math.cos(phi), Math.cos(inc)], inc };
  }

  los(i: number, year: number, e: [number, number, number]) {
    const [a, b, c] = this.motion(i, year);
    return a * e[0] + b * e[1] + c * e[2];
  }

  build(s: Setup): PointSet {
    const n = this.n, r = rng(s.sensor === 's1' ? (s.geom === 'asc' ? 11 : 12) : s.geom === 'asc' ? 13 : 14);
    const ps: PointSet = {
      valid: new Uint8Array(n), coh: new Float32Array(n), vel: new Float32Array(n), sig: new Float32Array(n),
      inc: new Float32Array(n), linc: new Float32Array(n), mask: new Uint8Array(n), e: new Array(n),
    };
    const L = s.sensor === 'nisar';
    const ds = dates(s);
    const span = ds[ds.length - 1] - ds[0];
    const Neff = Math.min(ds.length, 8 * span);
    for (let i = 0; i < n; i++) {
      const x = this.x[i], y = this.y[i];
      const { e, inc } = this.losVector(x, s.geom);
      ps.e[i] = e; ps.inc[i] = inc / D2R;
      // terrain slope towards the satellite: local incidence, layover and shadow
      const d = 0.03;
      const gE = (relief(x + d, y) - relief(x - d, y)) / (2 * d);
      const gN = -(relief(x, y + d) - relief(x, y - d)) / (2 * d);
      const hx = Math.sin((HEADING[s.geom] - 90) * D2R), hy = Math.cos((HEADING[s.geom] - 90) * D2R);
      const alpha = Math.atan(-(gE * hx + gN * hy)); // positive: slope faces the satellite
      const linc = inc - alpha;
      ps.linc[i] = linc / D2R;
      // coherence by surface type and band
      const c = this.cls[i];
      let coh: number;
      if (c === 1 || c === 7 || c === 8) coh = 0.9;
      else if (c === 9 || c === 2) coh = L ? 0.86 : 0.8;
      else if (c === 5) coh = L ? 0.82 : 0.72;
      else if (c === 6) coh = L ? 0.78 : 0.52;
      else if (c === 4) coh = L ? 0.72 : 0.44;
      else coh = L ? 0.7 : 0.42; // parks and vegetation
      coh += 0.07 * gauss(r);
      if (linc < 14 * D2R) coh -= 0.25 * (1 - linc / (14 * D2R)); // foreshortening blurs the echo
      coh = Math.max(0.05, Math.min(0.99, coh));
      ps.coh[i] = coh;
      let mask = 0;
      if (linc <= 0) mask = 1;
      else if (linc >= 88 * D2R) mask = 2;
      else if (coh < 0.5) mask = 3;
      ps.mask[i] = mask;
      ps.valid[i] = mask === 0 ? 1 : 0;
      // per-epoch noise (mm): phase noise scaled by wavelength, residual troposphere, ionosphere at L-band
      const phase = (SENSORS[s.sensor].lambda / (4 * Math.PI)) * Math.sqrt((1 - coh * coh) / (2 * coh * coh)) * (L ? 1.6 : 2.2);
      const sigE = Math.hypot(phase, 4, L ? 3 : 0);
      const sigV = Math.hypot(0.3, (sigE * Math.sqrt(12)) / (Math.sqrt(Neff) * span));
      ps.sig[i] = sigV;
      // velocity: least-squares slope of the noiseless LOS series, plus a draw of its uncertainty
      let sx = 0, sy = 0, sxx = 0, sxy = 0, m = 0;
      for (let t = ds[0]; t <= ds[ds.length - 1] + 1e-6; t += 0.05) {
        const v = this.los(i, t, e);
        sx += t; sy += v; sxx += t * t; sxy += t * v; m++;
      }
      ps.vel[i] = (m * sxy - sx * sy) / (m * sxx - sx * sx) + gauss(r) * sigV;
    }
    return ps;
  }

  get ps() {
    const key = `${this.setup.sensor}-${this.setup.geom}`;
    let ps = this.sets.get(key);
    if (!ps) { ps = this.build(this.setup); this.sets.set(key, ps); }
    return ps;
  }
  other(): Setup { return { sensor: this.setup.sensor, geom: this.setup.geom === 'asc' ? 'desc' : 'asc' }; }
  psOf(s: Setup) {
    const key = `${s.sensor}-${s.geom}`;
    let ps = this.sets.get(key);
    if (!ps) { ps = this.build(s); this.sets.set(key, ps); }
    return ps;
  }

  /** noisy synthetic series at the acquisition dates, relative to the first acquisition */
  series(i: number, s: Setup): { t: number; v: number }[] {
    const ps = this.psOf(s);
    if (!ps.valid[i]) return [];
    const ds = dates(s), e = ps.e[i];
    const r = rng(7 + i * 131 + (s.sensor === 's1' ? 0 : 50000) + (s.geom === 'asc' ? 0 : 99991));
    const L = s.sensor === 'nisar';
    const coh = ps.coh[i];
    const phase = (SENSORS[s.sensor].lambda / (4 * Math.PI)) * Math.sqrt((1 - coh * coh) / (2 * coh * coh)) * (L ? 1.6 : 2.2);
    const ref = this.los(i, ds[0], e);
    return ds.map((t) => ({ t, v: this.los(i, t, e) - ref + gauss(r) * Math.hypot(phase, 2.4, L ? 2 : 0) }));
  }

  cum(i: number, ps: PointSet) {
    const start = SENSORS[this.setup.sensor].start;
    if (this.date < start) return NaN;
    return this.los(i, this.date, ps.e[i]) - this.los(i, start, ps.e[i]);
  }

  /** value and colour of point i in the current layer */
  colour(i: number, ps: PointSet): string | null {
    switch (this.layer) {
      case 'vel': return rampColor((ps.vel[i] + 40) / 60);
      case 'cum': { const v = this.cum(i, ps); return isNaN(v) ? null : rampColor((v + 200) / 250); }
      case 'coh': return seqColor((ps.coh[i] - 0.5) / 0.5);
      case 'unc': return seqColor(1 - Math.log10(Math.max(0.3, ps.sig[i]) / 0.3) / Math.log10(20 / 0.3));
      case 'geo': return seqColor(ps.linc[i] / 70);
    }
  }

  /* drawing ---------------------------------------------------------------- */
  layout() {
    const r = this.cv.getBoundingClientRect();
    this.W = Math.max(1, Math.round(r.width));
    this.H = Math.max(1, Math.round(r.height));
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    for (const c of [this.cv, this.base]) { c.width = Math.round(this.W * this.dpr); c.height = Math.round(this.H * this.dpr); }
    this.s = Math.min(this.W / (2 * XR), this.H / (2 * YR));
    this.ox = this.W / 2; this.oy = this.H / 2;
  }
  toWorld(px: number, py: number): [number, number] { return [(px - this.ox) / this.s, (py - this.oy) / this.s]; }

  generate() {
    const r = rng(42);
    const target = 6500;
    const prob = [0, 0.82, 0.12, 0.2, 0.32, 0.4, 0.5, 1, 1, 0.75];
    const X: number[] = [], Y: number[] = [], C: number[] = [], S: number[] = [];
    let tries = 0;
    while (X.length < target && tries++ < target * 40) {
      const x = (r() * 2 - 1) * XR, y = (r() * 2 - 1) * YR;
      const L = land(x, y, r());
      let p = prob[L.cls];
      if (L.cls === 1) p *= 0.35 + L.a;
      if (r() > p) continue;
      X.push(x); Y.push(y); C.push(L.cls); S.push(r());
    }
    this.n = X.length;
    this.x = Float32Array.from(X); this.y = Float32Array.from(Y); this.cls = Uint8Array.from(C); this.seed = Float32Array.from(S);
    const near = (cx: number, cy: number, ok: (i: number) => boolean = () => true) => {
      let bi = -1, bd = Infinity;
      for (let i = 0; i < this.n; i++) {
        if (!ok(i)) continue;
        const d = Math.hypot(this.x[i] - cx, this.y[i] - cy);
        if (d < bd) { bd = d; bi = i; }
      }
      return bi;
    };
    const s1a = this.psOf({ sensor: 's1', geom: 'asc' }), s1d = this.psOf({ sensor: 's1', geom: 'desc' });
    const both = (i: number) => !!(s1a.valid[i] && s1d.valid[i]);
    this.samples = {
      bowl: near(BOWL.x, BOWL.y, both),
      tunnel: near((TUN.ax + TUN.bx) / 2 + 0.4, (TUN.ay + TUN.by) / 2 + 0.1, both),
      slide: near(SLIDE.x, SLIDE.y, both),
      bridge: near(BRIDGE_X, riverY(BRIDGE_X), (i) => this.cls[i] === 7 && both(i)),
      rail: near(2.1, railY(2.1), (i) => this.cls[i] === 8 && both(i)),
      field: near(-3.3, 2.6, (i) => this.cls[i] === 4),
      stable: near(-2.1, -1.3, both),
    };
  }

  drawBase() {
    const q = 0.5;
    const w = Math.max(1, Math.round(this.W * q)), h = Math.max(1, Math.round(this.H * q));
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const ctx = off.getContext('2d')!;
    const img = ctx.createImageData(w, h), d = img.data;
    const r = rng(7);
    const geo = this.layer === 'geo';
    const hx = Math.sin((HEADING[this.setup.geom] - 90) * D2R), hy = Math.cos((HEADING[this.setup.geom] - 90) * D2R);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const [x, y] = this.toWorld(i / q, j / q);
      const k = (j * w + i) * 4;
      if (Math.abs(x) > XR || Math.abs(y) > YR) { d[k] = 10; d[k + 1] = 16; d[k + 2] = 28; d[k + 3] = 255; continue; }
      const L = land(x, y, r());
      const a = Math.max(0, Math.min(1, L.a * (0.8 + 0.4 * r())));
      const g = 14 + 150 * Math.pow(a, 0.82);
      let R = g * 0.9, G = g * 0.95, B = g * 1.04 + 8;
      // hillshade from the relief, lit from the satellite side
      const dd = 0.04;
      const gE = (relief(x + dd, y) - relief(x - dd, y)) / (2 * dd);
      const gN = -(relief(x, y + dd) - relief(x, y - dd)) / (2 * dd);
      const face = -(gE * hx + gN * hy);
      if (geo) {
        const alpha = Math.atan(face), linc = 39.2 * D2R - alpha;
        if (linc <= 0) { R = 214; G = 70; B = 96; }
        else if (linc >= 88 * D2R) { R = 6; G = 8; B = 14; }
        else { const sh = 1 + 0.9 * face; R *= sh; G *= sh; B *= sh; }
      } else {
        const sh = 1 + 0.5 * face; R *= sh; G *= sh; B *= sh;
      }
      d[k] = R; d[k + 1] = G; d[k + 2] = B; d[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const b = this.base.getContext('2d')!;
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.imageSmoothingEnabled = true;
    b.drawImage(off, 0, 0, this.base.width, this.base.height);
    b.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // dim the base so the data reads first
    b.fillStyle = 'rgba(10,16,28,0.35)';
    b.fillRect(0, 0, this.W, this.H);
    // kilometre ticks and a north arrow
    b.strokeStyle = 'rgba(237,241,248,0.25)';
    b.lineWidth = 1;
    const x0 = this.ox - XR * this.s, y0 = this.oy - YR * this.s;
    b.strokeRect(x0 + 0.5, y0 + 0.5, 2 * XR * this.s - 1, 2 * YR * this.s - 1);
    b.beginPath();
    for (let k = -4; k <= 4; k++) { const X = Math.round(this.ox + k * this.s) + 0.5; b.moveTo(X, y0); b.lineTo(X, y0 + 6); }
    for (let k = -2; k <= 2; k++) { const Y = Math.round(this.oy + k * this.s) + 0.5; b.moveTo(x0, Y); b.lineTo(x0 + 6, Y); }
    b.stroke();
    // scale bar: 1 km
    b.fillStyle = 'rgba(237,241,248,0.85)';
    b.fillRect(x0 + 16, y0 + 2 * YR * this.s - 22, this.s, 3);
    b.font = '500 11px "Martian Mono", monospace';
    b.fillText('1 km', x0 + 16, y0 + 2 * YR * this.s - 28);
  }

  draw() {
    const ctx = this.cv.getContext('2d')!;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    const ps = this.ps;
    const rad = Math.max(1.4, Math.min(2.4, this.s / 46));
    const buckets = new Map<string, number[]>();
    this.px = new Float32Array(this.n); this.py = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) {
      this.px[i] = this.ox + this.x[i] * this.s;
      this.py[i] = this.oy + this.y[i] * this.s;
      if (!ps.valid[i]) continue;
      const c = this.colour(i, ps) ?? 'rgba(160,170,190,0.35)';
      const l = buckets.get(c);
      if (l) l.push(i); else buckets.set(c, [i]);
    }
    for (const [c, list] of buckets) {
      ctx.fillStyle = c;
      ctx.beginPath();
      for (const i of list) { ctx.moveTo(this.px[i] + rad, this.py[i]); ctx.arc(this.px[i], this.py[i], rad, 0, TAU); }
      ctx.fill();
    }
    // look direction arrow
    const g = this.setup.geom;
    const ax = this.ox + XR * this.s - 54, ay = this.oy - YR * this.s + 54;
    const hd = HEADING[g] * D2R, look = (HEADING[g] + 90) * D2R;
    const arrow = (ang: number, len: number, col: string, w: number) => {
      const ex = ax + Math.sin(ang) * len, ey = ay - Math.cos(ang) * len;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - Math.sin(ang - 0.45) * 8, ey + Math.cos(ang - 0.45) * 8);
      ctx.lineTo(ex - Math.sin(ang + 0.45) * 8, ey + Math.cos(ang + 0.45) * 8);
      ctx.fill();
    };
    ctx.fillStyle = 'rgba(10,16,28,0.72)';
    ctx.beginPath(); ctx.arc(ax, ay, 44, 0, TAU); ctx.fill();
    arrow(hd, 30, 'rgba(237,241,248,0.9)', 1.5);
    arrow(look, 24, '#46d3c9', 2.5);
    ctx.font = '600 10px "Martian Mono", monospace';
    ctx.fillStyle = 'rgba(237,241,248,0.9)';
    ctx.textAlign = 'center';
    ctx.fillText('N', ax, ay - 34);
    ctx.textAlign = 'start';
    // selection
    const i = this.sel;
    if (i >= 0) {
      ctx.lineWidth = 2; ctx.strokeStyle = '#fff';
      ctx.beginPath(); ctx.arc(this.px[i], this.py[i], 7, 0, TAU); ctx.stroke();
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(10,16,28,0.9)';
      ctx.beginPath(); ctx.arc(this.px[i], this.py[i], 9, 0, TAU); ctx.stroke();
    }
  }

  nearest(x: number, y: number, maxD = 14) {
    let bi = -1, bd = maxD * maxD;
    for (let i = 0; i < this.n; i++) {
      const d = (this.px[i] - x) ** 2 + (this.py[i] - y) ** 2;
      if (d < bd) { bd = d; bi = i; }
    }
    return bi;
  }

  /* state ------------------------------------------------------------------ */
  set(p: Partial<{ layer: Layer; sensor: Sensor; geom: Geom; date: number; compare: boolean }>) {
    const rebase = (p.layer !== undefined && (p.layer === 'geo') !== (this.layer === 'geo')) || (p.geom !== undefined && p.geom !== this.setup.geom && (p.layer ?? this.layer) === 'geo');
    if (p.layer) this.layer = p.layer;
    if (p.sensor) this.setup = { ...this.setup, sensor: p.sensor };
    if (p.geom) this.setup = { ...this.setup, geom: p.geom };
    if (p.date !== undefined) this.date = Math.max(T0, Math.min(T1, p.date));
    if (p.compare !== undefined) this.compare = p.compare;
    if (rebase) this.drawBase();
    this.draw();
    this.onChange?.();
  }
  select(i: number) { this.sel = i; this.draw(); this.onSelect?.(i); }

  start() {
    this.layout();
    this.generate();
    this.drawBase();
    this.draw();
    this.cv.addEventListener('click', (e) => {
      const r = this.cv.getBoundingClientRect();
      const i = this.nearest(e.clientX - r.left, e.clientY - r.top, 16);
      if (i >= 0) this.select(i);
    });
    let rt = 0;
    new ResizeObserver(() => {
      clearTimeout(rt);
      rt = window.setTimeout(() => {
        const r = this.cv.getBoundingClientRect();
        if (Math.round(r.width) !== this.W || Math.round(r.height) !== this.H) { this.layout(); this.drawBase(); this.draw(); }
      }, 160);
    }).observe(this.cv);
  }

  static readonly T0 = T0;
  static readonly T1 = T1;
  static dates = dates;
  static sensors = SENSORS;
  static heading = HEADING;
}
