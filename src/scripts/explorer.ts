/**
 * Ground motion explorer: a synthetic InSAR result drawn in the browser.
 *  - base canvas: a SAR mean-amplitude image of an invented city (river, rail, fields, hills)
 *  - points canvas: ~10k persistent scatterers coloured by velocity or displacement
 *  - card: ten-year time series of the selected point
 * Everything is generated from a fixed seed, so every visitor sees the same city.
 */

type Story = 'subsidence' | 'tunnel' | 'landslide' | 'uplift' | 'bridge' | 'rail' | 'stable';
interface I18n {
  stories: Record<Story, string>;
  point: string; coherence: string; mmyr: string; mm: string; trend: string;
  velocity: string; displacement: string; legendVel: string; legendDisp: string; play: string; pause: string;
}

const TAU = Math.PI * 2;
const T0 = 2016.0;
const T1 = 2026.92;
const SPAN = T1 - T0;
const EPOCH = 12 / 365.25;
const STORY_KIND: Record<number, Story> = { 1: 'subsidence', 2: 'tunnel', 3: 'landslide', 4: 'uplift', 5: 'bridge', 6: 'rail', 7: 'stable' };

/* ------------------------------------------------------------------ helpers */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash2 = (x: number, y: number) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, oct = 4) {
  let s = 0, amp = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += amp * vnoise(x * f, y * f); n += amp; amp *= 0.5; f *= 2.03; }
  return s / n;
}
export function gauss(r: () => number) {
  let u = 0, v = 0;
  while (u === 0) u = r();
  while (v === 0) v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
}

/* Diverging ramp in the brand glazes: pomegranate → saffron → jade → turquoise → lapis */
export const RAMP: [number, [number, number, number]][] = [
  [0.0, [122, 14, 38]],
  [0.18, [211, 38, 58]],
  [0.36, [240, 122, 43]],
  [0.5, [242, 197, 52]],
  [0.62, [74, 196, 138]],
  [0.78, [22, 178, 172]],
  [0.9, [60, 120, 226]],
  [1.0, [44, 64, 176]],
];
export function rampColor(t: number) {
  t = Math.max(0, Math.min(1, t));
  for (let i = 1; i < RAMP.length; i++) {
    if (t <= RAMP[i][0]) {
      const [t0, c0] = RAMP[i - 1], [t1, c1] = RAMP[i];
      const k = (t - t0) / (t1 - t0);
      return `rgb(${Math.round(c0[0] + (c1[0] - c0[0]) * k)},${Math.round(c0[1] + (c1[1] - c0[1]) * k)},${Math.round(c0[2] + (c1[2] - c0[2]) * k)})`;
    }
  }
  return 'rgb(44,64,176)';
}
export const rampCss = () => `linear-gradient(90deg, ${RAMP.map(([t, c]) => `rgb(${c.join(',')}) ${t * 100}%`).join(', ')})`;

/* ------------------------------------------------------------------ the invented city (km) */
export const riverY = (x: number) => 2.15 + 0.45 * Math.sin(0.55 * x + 0.8) + 0.18 * Math.sin(1.7 * x + 0.3);
export const railY = (x: number) => -2.75 + 0.12 * x + 0.05 * Math.sin(1.3 * x);
export const roadY = (x: number) => 0.42 + 0.06 * x;
export const BRIDGE_X = 0.9;
export const cityD = (x: number, y: number) => {
  const dx = (x + 0.6) / 3.4, dy = (y + 0.2) / 2.5;
  return Math.sqrt(dx * dx + dy * dy) + 0.24 * (fbm(x * 0.9 + 11, y * 0.9 + 3, 3) - 0.5);
};
export const hillH = (x: number, y: number) => smooth((x - 1.5) / 1.6) * smooth((-y - 0.9) / 1.3) * (0.55 + 0.9 * fbm(x * 0.8 + 5, y * 0.8 + 9, 4));

// deformation sources
export const BOWL = { x: 1.25, y: 0.62, sx: 1.55, sy: 1.0, rot: 0.42, amp: -42 };
export const UPLIFT = { x: -2.95, y: 1.35, s: 0.62, amp: 7.5 };
export const SLIDE = { x: 3.25, y: -2.05, sx: 0.42, sy: 0.62, rot: -0.5 };
export const TUN = { ax: -3.3, ay: -0.95, bx: 0.55, by: 0.12, w: 0.11, amp: -28 };

export function bowlW(x: number, y: number) {
  const c = Math.cos(BOWL.rot), s = Math.sin(BOWL.rot);
  const dx = x - BOWL.x, dy = y - BOWL.y;
  const u = (dx * c + dy * s) / BOWL.sx, v = (-dx * s + dy * c) / BOWL.sy;
  return Math.exp(-0.5 * (u * u + v * v));
}
export function slideW(x: number, y: number) {
  const c = Math.cos(SLIDE.rot), s = Math.sin(SLIDE.rot);
  const dx = x - SLIDE.x, dy = y - SLIDE.y;
  const u = (dx * c + dy * s) / SLIDE.sx, v = (-dx * s + dy * c) / SLIDE.sy;
  const r = Math.sqrt(u * u + v * v);
  return r < 1 ? smooth(1 - r) : 0;
}
export function tunnelW(x: number, y: number) {
  const vx = TUN.bx - TUN.ax, vy = TUN.by - TUN.ay;
  const L2 = vx * vx + vy * vy;
  let k = ((x - TUN.ax) * vx + (y - TUN.ay) * vy) / L2;
  const inside = k >= 0 && k <= 1;
  k = Math.max(0, Math.min(1, k));
  const px = TUN.ax + k * vx, py = TUN.ay + k * vy;
  const d = Math.hypot(x - px, y - py);
  return inside ? Math.exp(-0.5 * (d / TUN.w) ** 2) : 0;
}

/** Land class and radar brightness at a point. cls: 0 water 1 urban 2 street 3 park 4 field 5 bare 6 hill 7 bridge 8 rail 9 road */
export function land(x: number, y: number, noise: number) {
  const ry = riverY(x);
  const dRiver = Math.abs(y - ry);
  if (Math.abs(x - BRIDGE_X) < 0.035 && dRiver < 0.15) return { cls: 7, a: 0.95 };
  if (dRiver < 0.055 + 0.015 * Math.sin(x * 9)) return { cls: 0, a: 0.035 + 0.03 * noise };
  if (Math.abs(y - railY(x)) < 0.014) return { cls: 8, a: 0.82 };
  const cd = cityD(x, y);
  const h = hillH(x, y);
  if (h > 0.2 && cd > 0.92) {
    const e = 0.02;
    const gx = (hillH(x + e, y) - hillH(x - e, y)) / (2 * e);
    const shade = 0.3 - gx * 0.9 + 0.12 * (fbm(x * 6, y * 6, 2) - 0.5);
    return { cls: 6, a: Math.max(0.05, Math.min(0.85, shade)) * (0.55 + 0.35 * Math.min(1, h)) };
  }
  if (cd < 1) {
    const old = Math.hypot(x + 1.05, y - 0.05) < 0.85;
    const th = old ? 0.5 : -0.21;
    const c = Math.cos(th), s = Math.sin(th);
    const u = x * c - y * s, v = x * s + y * c;
    const bs = old ? 0.085 : 0.16;
    const fu = u / bs - Math.floor(u / bs), fv = v / bs - Math.floor(v / bs);
    const avenue = !old && (Math.abs(((u / bs) % 4) + 4) % 4 < 0.3 || Math.abs(((v / bs) % 4) + 4) % 4 < 0.3);
    if (fu < 0.14 || fv < 0.14 || avenue) return { cls: 2, a: 0.13 + 0.05 * noise };
    if (fbm(x * 1.6 + 40, y * 1.6 + 7, 3) > 0.69) return { cls: 3, a: 0.12 + 0.06 * noise };
    const bid = hash2(Math.floor(u / bs) + 999, Math.floor(v / bs) - 333);
    const edge = smooth((1 - cd) / 0.25);
    let a = (0.3 + 0.42 * bid) * (0.6 + 0.4 * edge);
    if (noise > 0.985) a = 1;
    return { cls: 1, a };
  }
  if (Math.abs(y - roadY(x)) < 0.012 && x > 1.4) return { cls: 9, a: 0.6 };
  if (x < -2.4 && y > 2.55) return { cls: 5, a: 0.2 + 0.14 * fbm(x * 2, y * 2, 3) };
  // fields: rotated parcels
  const c = Math.cos(0.14), s = Math.sin(0.14);
  const u = x * c - y * s, v = x * s + y * c;
  const pu = Math.floor(u / 0.34), pv = Math.floor(v / 0.19);
  const tone = hash2(pu + 77, pv - 41);
  const fu = u / 0.34 - pu, fv = v / 0.19 - pv;
  if (fu < 0.03 || fv < 0.05) return { cls: 4, a: 0.32 };
  return { cls: 4, a: 0.09 + 0.26 * tone + 0.025 * Math.sin(v * 260) };
}

/* ------------------------------------------------------------------ explorer */
export class Explorer {
  root: HTMLElement;
  base: HTMLCanvasElement;
  pts: HTMLCanvasElement;
  ring: HTMLElement;
  card: HTMLElement;
  t: I18n;
  lang: string;
  rtl: boolean;
  W = 0; H = 0; dpr = 1; s = 80; fx = 0; fy = 0;
  n = 0;
  wx!: Float32Array; wy!: Float32Array; px!: Float32Array; py!: Float32Array;
  v!: Float32Array; sa!: Float32Array; sp!: Float32Array; tun!: Float32Array; acc!: Float32Array;
  coh!: Float32Array; kind!: Uint8Array; vmean!: Float32Array;
  grid = new Map<number, number[]>();
  cell = 14;
  mode: 'vel' | 'disp' = 'vel';
  time = SPAN;
  sel = -1;
  tour: number[] = [];
  tourIx = 0;
  tourTimer = 0;
  idleUntil = 0;
  playing = false;
  visible = true;
  reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  fmt: Intl.NumberFormat;
  fmt1: Intl.NumberFormat;
  fmt2: Intl.NumberFormat;
  fmtU: Intl.NumberFormat;
  onTime?: (t: number) => void;
  onMode?: (m: 'vel' | 'disp') => void;
  onPlay?: (p: boolean) => void;

  constructor(root: HTMLElement) {
    this.root = root;
    this.base = root.querySelector('[data-base]')!;
    this.pts = root.querySelector('[data-pts]')!;
    this.ring = root.querySelector('[data-ring]')!;
    this.card = root.querySelector('[data-card]')!;
    this.t = JSON.parse(root.dataset.i18n || '{}');
    this.lang = root.dataset.lang || 'en';
    this.rtl = document.documentElement.dir === 'rtl';
    const loc = this.lang === 'fa' ? 'fa-IR' : 'en-GB';
    this.fmt = new Intl.NumberFormat(loc, { maximumFractionDigits: 0 });
    this.fmt1 = new Intl.NumberFormat(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });
    this.fmt2 = new Intl.NumberFormat(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    this.fmtU = new Intl.NumberFormat(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }
  /** typographic minus for Latin output */
  m(s: string) { return s.replace(/-/g, '\u2212'); }

  /* layout and generation ------------------------------------------------ */
  layout() {
    const r = this.pts.getBoundingClientRect();
    this.W = Math.max(1, Math.round(r.width));
    this.H = Math.max(1, Math.round(r.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const wide = this.W >= 900;
    this.fx = wide ? (this.rtl ? this.W * 0.3 : this.W * 0.7) : this.W * 0.5;
    this.fy = this.H * (wide ? 0.47 : 0.5);
    this.s = wide ? Math.min(this.W * 0.56, this.H * 1.05) / 9 : Math.min(this.W, this.H * 1.1) / 7.2;
    for (const c of [this.base, this.pts]) {
      c.width = Math.round(this.W * this.dpr);
      c.height = Math.round(this.H * this.dpr);
    }
  }
  toWorld(px: number, py: number): [number, number] { return [(px - this.fx) / this.s, (py - this.fy) / this.s]; }

  drawBase() {
    const q = this.W > 1100 ? 0.5 : 0.65;
    const w = Math.max(1, Math.round(this.W * q)), h = Math.max(1, Math.round(this.H * q));
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const ctx = off.getContext('2d')!;
    const img = ctx.createImageData(w, h);
    const d = img.data;
    const r = rng(7);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const [x, y] = this.toWorld(i / q, j / q);
        const nz = r();
        const L = land(x, y, nz);
        let a = L.a * (0.8 + 0.4 * r());
        a = Math.max(0, Math.min(1, a));
        const g = 14 + 190 * Math.pow(a, 0.82);
        const k = (j * w + i) * 4;
        d[k] = g * 0.9; d[k + 1] = g * 0.95; d[k + 2] = g * 1.04 + 8; d[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const b = this.base.getContext('2d')!;
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.imageSmoothingEnabled = true;
    b.drawImage(off, 0, 0, this.base.width, this.base.height);
    b.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // map frame with kilometre ticks
    const m = 12;
    b.strokeStyle = 'rgba(237,241,248,0.22)';
    b.lineWidth = 1;
    b.strokeRect(m + 0.5, m + 0.5, this.W - 2 * m - 1, this.H - 2 * m - 1);
    b.beginPath();
    const x0 = this.fx - Math.floor((this.fx - m) / this.s) * this.s;
    for (let x = x0; x < this.W - m; x += this.s) { b.moveTo(Math.round(x) + 0.5, m); b.lineTo(Math.round(x) + 0.5, m + 7); b.moveTo(Math.round(x) + 0.5, this.H - m); b.lineTo(Math.round(x) + 0.5, this.H - m - 7); }
    const y0 = this.fy - Math.floor((this.fy - m) / this.s) * this.s;
    for (let y = y0; y < this.H - m; y += this.s) { b.moveTo(m, Math.round(y) + 0.5); b.lineTo(m + 7, Math.round(y) + 0.5); b.moveTo(this.W - m, Math.round(y) + 0.5); b.lineTo(this.W - m - 7, Math.round(y) + 0.5); }
    b.stroke();
  }

  generate() {
    const area = this.W * this.H;
    const target = Math.round(Math.max(2600, Math.min(13000, area / 78)));
    const r = rng(42);
    const cap = target + 2000;
    const wx = new Float32Array(cap), wy = new Float32Array(cap), v = new Float32Array(cap), sa = new Float32Array(cap);
    const sp = new Float32Array(cap), tun = new Float32Array(cap), acc = new Float32Array(cap), coh = new Float32Array(cap);
    const kind = new Uint8Array(cap);
    const [ax, ay] = this.toWorld(-10, -10);
    const [bx, by] = this.toWorld(this.W + 10, this.H + 10);
    let n = 0, tries = 0;
    const prob = [0, 0.82, 0.05, 0.03, 0.05, 0.3, 0.34, 1, 1, 0.75];
    while (n < target && tries < target * 30) {
      tries++;
      const x = ax + (bx - ax) * r(), y = ay + (by - ay) * r();
      const L = land(x, y, r());
      let p = prob[L.cls];
      if (L.cls === 1) p *= 0.35 + L.a;
      if (L.cls === 6) p *= 0.5 + L.a;
      if (L.cls === 4 && L.a > 0.3) p = 0.3;
      if (r() > p) continue;
      const k = n++;
      wx[k] = x; wy[k] = y;
      const bw = bowlW(x, y), sw = slideW(x, y), tw = tunnelW(x, y);
      const uw = Math.exp(-0.5 * (Math.hypot(x - UPLIFT.x, y - UPLIFT.y) / UPLIFT.s) ** 2);
      let vel = BOWL.amp * bw + UPLIFT.amp * uw - 15 * sw + gauss(r) * 0.9;
      let kd = 0;
      if (bw > 0.6) kd = 1; else if (tw > 0.55) kd = 2; else if (sw > 0.45) kd = 3; else if (uw > 0.6) kd = 4;
      if (L.cls === 7) kd = 5;
      if (L.cls === 8 && x > 1.45 && x < 2.75) { vel += -9 * Math.sin(((x - 1.45) / 1.3) * Math.PI); kd = 6; }
      v[k] = vel;
      sa[k] = L.cls === 7 ? 3.5 : 6.5 * bw + 1.2 * r();
      sp[k] = L.cls === 7 ? 0.55 : 0.28 + 0.05 * gauss(r);
      tun[k] = TUN.amp * tw;
      acc[k] = -9.5 * sw;
      coh[k] = Math.max(0.42, Math.min(0.99, (L.cls === 1 || L.cls >= 7 ? 0.88 : L.cls === 6 ? 0.76 : 0.62) + 0.08 * gauss(r)));
      kind[k] = kd;
    }
    this.n = n;
    this.wx = wx; this.wy = wy; this.v = v; this.sa = sa; this.sp = sp; this.tun = tun; this.acc = acc; this.coh = coh; this.kind = kind;
    this.px = new Float32Array(n); this.py = new Float32Array(n); this.vmean = new Float32Array(n);
    this.grid.clear();
    for (let i = 0; i < n; i++) {
      this.px[i] = this.fx + wx[i] * this.s;
      this.py[i] = this.fy + wy[i] * this.s;
      this.vmean[i] = this.disp(i, SPAN) / SPAN;
      const key = Math.floor(this.px[i] / this.cell) * 10007 + Math.floor(this.py[i] / this.cell);
      const list = this.grid.get(key);
      if (list) list.push(i); else this.grid.set(key, [i]);
    }
    // stable reference: quiet urban point far from all sources
    let stable = -1, best = 1e9;
    for (let i = 0; i < n; i++) {
      if (kind[i] !== 0 || coh[i] < 0.85) continue;
      const d = Math.hypot(wx[i] + 2.1, wy[i] + 1.3);
      if (d < best && Math.abs(this.vmean[i]) < 1.2) { best = d; stable = i; }
    }
    if (stable >= 0) this.kind[stable] = 7;
    const pick = (k: number, cx: number, cy: number) => {
      let bi = -1, bd = 1e9;
      for (let i = 0; i < n; i++) {
        if (this.kind[i] !== k) continue;
        if (this.px[i] < 30 || this.px[i] > this.W - 30 || this.py[i] < 30 || this.py[i] > this.H - 30) continue;
        const d = Math.hypot(wx[i] - cx, wy[i] - cy);
        if (d < bd) { bd = d; bi = i; }
      }
      return bi;
    };
    this.tour = [
      pick(1, BOWL.x, BOWL.y),
      pick(2, (TUN.ax + TUN.bx) / 2 + 0.4, (TUN.ay + TUN.by) / 2 + 0.1),
      pick(3, SLIDE.x, SLIDE.y),
      pick(6, 2.1, railY(2.1)),
      pick(5, BRIDGE_X, riverY(BRIDGE_X)),
      pick(4, UPLIFT.x, UPLIFT.y),
      stable,
    ].filter((i) => i >= 0);
  }

  /** Model displacement (mm) of point i at t years after 2016.0, without noise */
  disp(i: number, t: number) {
    const year = T0 + t;
    const sea = this.sa[i] * (Math.sin(TAU * (year - this.sp[i])) - Math.sin(TAU * (T0 - this.sp[i])));
    const tn = this.tun[i] * smooth((year - 2022.2) / 1.4);
    const ac = this.acc[i] * Math.max(0, year - 2024) ** 2;
    return this.v[i] * t + sea + tn + ac;
  }

  /* drawing -------------------------------------------------------------- */
  range() { return this.mode === 'vel' ? [-40, 20] : [-200, 50]; }
  value(i: number) { return this.mode === 'vel' ? this.vmean[i] : this.disp(i, this.time); }

  drawPoints(reveal = Infinity) {
    const ctx = this.pts.getContext('2d')!;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    const [lo, hi] = this.range();
    const BINS = 40;
    const bins: number[][] = Array.from({ length: BINS }, () => []);
    const zeroBin = Math.round(((0 - lo) / (hi - lo)) * (BINS - 1));
    const tilt = 0.18;
    for (let i = 0; i < this.n; i++) {
      if (this.py[i] + this.px[i] * tilt > reveal) continue;
      const b = Math.round(((this.value(i) - lo) / (hi - lo)) * (BINS - 1));
      bins[Math.max(0, Math.min(BINS - 1, b))].push(i);
    }
    const order = [...bins.keys()].sort((a, b) => Math.abs(a - zeroBin) - Math.abs(b - zeroBin));
    const rad = Math.max(1.35, Math.min(2.3, this.s / 44));
    for (const b of order) {
      const list = bins[b];
      if (!list.length) continue;
      ctx.fillStyle = rampColor(b / (BINS - 1));
      ctx.beginPath();
      for (const i of list) { ctx.moveTo(this.px[i] + rad, this.py[i]); ctx.arc(this.px[i], this.py[i], rad, 0, TAU); }
      ctx.fill();
    }
    if (reveal !== Infinity) {
      // leading edge of the acquisition sweep
      ctx.save();
      ctx.strokeStyle = 'rgba(237,241,248,0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, reveal);
      ctx.lineTo(this.W, reveal - this.W * tilt);
      ctx.stroke();
      ctx.restore();
    }
  }

  sweep() {
    if (this.reduce) { this.drawPoints(); return; }
    const total = this.H + this.W * 0.18 + 20;
    const dur = 1700;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      if (k < 1) { this.drawPoints(e * total); requestAnimationFrame(step); }
      else this.drawPoints();
    };
    requestAnimationFrame(step);
  }

  /* selection and card --------------------------------------------------- */
  nearest(x: number, y: number, maxD = 16) {
    const cx = Math.floor(x / this.cell), cy = Math.floor(y / this.cell);
    let bi = -1, bd = maxD * maxD;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const list = this.grid.get((cx + i) * 10007 + (cy + j));
      if (!list) continue;
      for (const k of list) {
        const d = (this.px[k] - x) ** 2 + (this.py[k] - y) ** 2;
        if (d < bd) { bd = d; bi = k; }
      }
    }
    return bi;
  }

  select(i: number) {
    if (i < 0 || i >= this.n) return;
    this.sel = i;
    this.ring.hidden = false;
    this.ring.style.transform = `translate(${this.px[i]}px, ${this.py[i]}px)`;
    this.renderCard();
  }

  series(i: number) {
    const r = rng(1000 + i * 7919);
    const sig = 1.3 + (1 - this.coh[i]) * 6;
    const out: [number, number][] = [];
    for (let t = 0; t <= SPAN + 1e-6; t += EPOCH) out.push([t, this.disp(i, t) + gauss(r) * sig]);
    return out;
  }

  renderCard() {
    const i = this.sel;
    if (i < 0) return;
    const t = this.t;
    const story = STORY_KIND[this.kind[i]];
    const q = (sel: string) => this.card.querySelector<HTMLElement>(sel)!;
    q('[data-c-story]').textContent = story ? t.stories[story] : '';
    q('[data-c-story]').hidden = !story;
    q('[data-c-id]').textContent = `PS-${String(104000 + ((i * 7349) % 895000)).padStart(6, '0')}`;
    const vm = this.vmean[i];
    const sv = 0.4 + (1 - this.coh[i]) * 2.4;
    q('[data-c-vel]').textContent = `${this.m(this.fmt1.format(vm))} ± ${this.fmtU.format(sv)}`;
    q('[data-c-coh]').textContent = this.fmt2.format(this.coh[i]);
    q('[data-c-swatch]').style.background = rampColor((vm + 40) / 60);
    this.drawChart();
  }

  drawChart() {
    const i = this.sel;
    const svg = this.card.querySelector<SVGSVGElement>('[data-c-chart]');
    if (!svg || i < 0) return;
    const W = svg.clientWidth || 300, H = svg.clientHeight || 128;
    const data = this.series(i);
    let lo = Infinity, hi = -Infinity;
    for (const [, d] of data) { lo = Math.min(lo, d); hi = Math.max(hi, d); }
    const span = Math.max(12, hi - lo);
    const stepY = [5, 10, 20, 25, 50, 100, 200].find((s) => span / s <= 4) || 200;
    lo = Math.floor(lo / stepY) * stepY; hi = Math.ceil(hi / stepY) * stepY;
    if (hi === lo) hi = lo + stepY;
    const ml = 36, mr = 8, mt = 8, mb = 20;
    const X = (t: number) => ml + (t / SPAN) * (W - ml - mr);
    const Y = (d: number) => mt + ((hi - d) / (hi - lo)) * (H - mt - mb);
    let g = '';
    for (let v = lo; v <= hi + 1e-6; v += stepY) {
      g += `<line x1="${ml}" x2="${W - mr}" y1="${Y(v)}" y2="${Y(v)}" class="gl${v === 0 ? ' z' : ''}"/>`;
      g += `<text x="${ml - 6}" y="${Y(v) + 4}" text-anchor="end">${this.m(this.fmt.format(v))}</text>`;
    }
    for (let y = 2016; y <= 2026; y += W < 280 ? 4 : 2) {
      g += `<text x="${X(y - T0)}" y="${H - 4}" text-anchor="middle">${this.fmt.format(y).replace(/[,٬]/g, '')}</text>`;
    }
    // trend line (least squares)
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const [t, d] of data) { sx += t; sy += d; sxx += t * t; sxy += t * d; }
    const nn = data.length, b = (nn * sxy - sx * sy) / (nn * sxx - sx * sx), a = (sy - b * sx) / nn;
    const col = rampColor((this.vmean[i] + 40) / 60);
    let dots = '';
    for (const [t, d] of data) {
      const past = this.mode === 'vel' || t <= this.time;
      dots += `<circle cx="${X(t).toFixed(1)}" cy="${Y(d).toFixed(1)}" r="1.6" ${past ? `fill="${col}"` : 'class="fut"'}/>`;
    }
    const cur = this.mode === 'disp' ? `<line class="cur" x1="${X(this.time)}" x2="${X(this.time)}" y1="${mt}" y2="${H - mb}"/>` : '';
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = `${g}<line class="tr" x1="${X(0)}" y1="${Y(a)}" x2="${X(SPAN)}" y2="${Y(a + b * SPAN)}"/>${dots}${cur}`;
  }

  /* modes ---------------------------------------------------------------- */
  setMode(m: 'vel' | 'disp') {
    this.mode = m;
    this.drawPoints();
    this.drawChart();
    this.onMode?.(m);
  }
  setTime(t: number) {
    this.time = Math.max(0, Math.min(SPAN, t));
    if (this.mode !== 'disp') { this.mode = 'disp'; this.onMode?.('disp'); }
    this.drawPoints();
    this.drawChart();
    this.onTime?.(this.time);
  }
  play() {
    if (this.playing) { this.playing = false; this.onPlay?.(false); return; }
    this.playing = true;
    this.onPlay?.(true);
    if (this.time >= SPAN - 0.01) this.time = 0;
    if (this.mode !== 'disp') { this.mode = 'disp'; this.onMode?.('disp'); }
    let last = performance.now();
    const step = (now: number) => {
      if (!this.playing) return;
      const dt = (now - last) / 1000;
      last = now;
      this.time = Math.min(SPAN, this.time + dt * (SPAN / 7));
      this.drawPoints();
      this.drawChart();
      this.onTime?.(this.time);
      if (this.time >= SPAN) { this.playing = false; this.onPlay?.(false); return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* lifecycle ------------------------------------------------------------ */
  build(animate: boolean) {
    this.layout();
    this.drawBase();
    this.generate();
    if (animate) this.sweep(); else this.drawPoints();
    const first = this.tour[0] ?? 0;
    this.select(this.sel >= 0 && this.sel < this.n ? this.sel : first);
  }

  start() {
    this.build(true);
    this.root.classList.add('ready');
    const onMove = (e: PointerEvent) => {
      const r = this.pts.getBoundingClientRect();
      const i = this.nearest(e.clientX - r.left, e.clientY - r.top, e.pointerType === 'touch' ? 26 : 16);
      this.idleUntil = performance.now() + 9000;
      if (i >= 0 && i !== this.sel) this.select(i);
    };
    this.pts.addEventListener('pointermove', onMove);
    this.pts.addEventListener('pointerdown', onMove);
    let rt = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(rt);
      rt = window.setTimeout(() => {
        const r = this.pts.getBoundingClientRect();
        if (Math.round(r.width) !== this.W || Math.round(r.height) !== this.H) { this.sel = -1; this.build(false); }
      }, 180);
    });
    ro.observe(this.pts);
    const io = new IntersectionObserver((es) => { this.visible = es[0].isIntersecting; }, { threshold: 0.1 });
    io.observe(this.root);
    if (!this.reduce) {
      this.tourTimer = window.setInterval(() => {
        if (!this.visible || document.hidden || this.playing || performance.now() < this.idleUntil || !this.tour.length) return;
        this.tourIx = (this.tourIx + 1) % this.tour.length;
        this.select(this.tour[this.tourIx]);
      }, 4200);
    }
  }
}
