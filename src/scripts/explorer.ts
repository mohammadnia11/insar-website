/**
 * The synthetic city shared by the hero's 3D view and the Data Explorer: land cover, a river,
 * a railway, a road, hills, and the deformation sources (subsidence bowl, tunnel, landslide,
 * uplift). Everything comes from fixed seeds, so every visitor sees the same fictional city.
 * None of it is a measurement.
 */

const TAU = Math.PI * 2;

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
