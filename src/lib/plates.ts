/**
 * Small "map plates" drawn at build time as SVG strings: thumbnails for services and
 * project visuals. Deterministic (seeded), dark ground, kilometre-tick frame.
 */
export const RAMP = ['#7a0e26', '#d3263a', '#f07a2b', '#f2c534', '#4ac48a', '#16b2ac', '#3c78e2', '#2c40b0'];
const STOPS = [0, 0.18, 0.36, 0.5, 0.62, 0.78, 0.9, 1];

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** velocity colour: v in mm/yr, lo..hi */
export function vcol(v: number, lo = -40, hi = 20) {
  const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  for (let i = 1; i < STOPS.length; i++) {
    if (t <= STOPS[i]) {
      const k = (t - STOPS[i - 1]) / (STOPS[i] - STOPS[i - 1]);
      const a = hex(RAMP[i - 1]), b = hex(RAMP[i]);
      return `rgb(${a.map((c, j) => Math.round(c + (b[j] - c) * k)).join(',')})`;
    }
  }
  return RAMP[RAMP.length - 1];
}
/** cyclic interferogram colour for a phase cycle position 0..1 */
const CYC = ['#2c40b0', '#16b2ac', '#4ac48a', '#f2c534', '#f07a2b', '#d3263a', '#8e2a8a'];
export const cyc = (k: number) => CYC[((k % CYC.length) + CYC.length) % CYC.length];

const f = (n: number) => +n.toFixed(1);

function frame(W: number, H: number, step = 40) {
  let t = `<rect x="6.5" y="6.5" width="${W - 13}" height="${H - 13}" fill="none" stroke="rgba(237,241,248,.22)"/>`;
  let d = '';
  for (let x = 6 + step; x < W - 6; x += step) d += `M${x} 7v5M${x} ${H - 7}v-5`;
  for (let y = 6 + step; y < H - 6; y += step) d += `M7 ${y}h5M${W - 7} ${y}h-5`;
  return t + `<path d="${d}" stroke="rgba(237,241,248,.3)"/>`;
}
function wrap(W: number, H: number, body: string, label = '') {
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}"><rect width="${W}" height="${H}" fill="#0a101c"/>${body}${frame(W, H)}</svg>`;
}
/** speckled amplitude background */
function speckle(W: number, H: number, seed: number, n = 260, base = 0.16) {
  const r = rng(seed);
  let s = '';
  for (let i = 0; i < n; i++) {
    const g = Math.round(30 + 60 * r() * base * 4);
    s += `<rect x="${f(r() * W)}" y="${f(r() * H)}" width="${f(3 + r() * 9)}" height="${f(2 + r() * 6)}" fill="rgb(${g},${g + 3},${g + 10})" opacity=".6"/>`;
  }
  return s;
}
function dots(pts: [number, number, number][], r = 2.1) {
  return pts.map(([x, y, v]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${vcol(v)}"/>`).join('');
}
/** smooth closed path through points (Catmull-Rom) */
function closed(p: [number, number][]) {
  const n = p.length;
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + 'Z';
}

/** Wrapped interferogram of a subsidence bowl: filled fringe bands with speckle and decorrelated patches */
export function fringes(W = 320, H = 200, seed = 3, cx = 0.56, cy = 0.55, rings = 13) {
  const r = rng(seed);
  const wob = Array.from({ length: 5 }, () => r() * Math.PI * 2);
  let s = '';
  const R = Math.max(W, H) * 0.95;
  for (let k = rings; k >= 1; k--) {
    const rad = R * Math.pow(k / rings, 1.35);
    const pts: [number, number][] = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const w = 1 + 0.06 * Math.sin(3 * a + wob[0]) + 0.04 * Math.sin(5 * a + wob[1]) + 0.03 * Math.sin(2 * a + wob[2]);
      pts.push([W * cx + Math.cos(a) * rad * w * 1.25, H * cy + Math.sin(a) * rad * w * 0.82]);
    }
    s += `<path d="${closed(pts)}" fill="${cyc(k)}"/>`;
  }
  const id = `nz${seed}w${W}`;
  s += `<filter id="${id}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${seed}"/><feColorMatrix values="0 0 0 0 0.04 0 0 0 0 0.06 0 0 0 0 0.11 1.9 0 0 0 -0.62"/></filter>`;
  s += `<rect width="${W}" height="${H}" filter="url(#${id})" opacity=".55"/>`;
  s += `<rect width="${W}" height="${H}" fill="#0a101c" opacity=".16"/>`;
  for (let p = 0; p < 4; p++) {
    const px = r() * W * 0.9, py = r() * H * 0.9, pw = 16 + r() * 30, ph = 10 + r() * 18;
    for (let k = 0; k < 34; k++) s += `<rect x="${f(px + r() * pw)}" y="${f(py + r() * ph)}" width="2.6" height="2.6" fill="${cyc(Math.floor(r() * 7))}"/>`;
  }
  return wrap(W, H, s, 'Interferogram fringes over a subsidence bowl');
}

/** Regional atlas: an outlined region with subsidence hotspots as point clouds */
export function atlasPlate(W = 400, H = 220, seed = 91) {
  const r = rng(seed);
  let s = speckle(W, H, seed, 200);
  const outline: [number, number][] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const k = 0.82 + r() * 0.22;
    outline.push([W * 0.5 + Math.cos(a) * W * 0.43 * k, H * 0.52 + Math.sin(a) * H * 0.41 * k]);
  }
  s += `<path d="${closed(outline)}" fill="#101a2e" stroke="#4a5674" stroke-width="1.2" stroke-dasharray="5 3"/>`;
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 420; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.78;
    pts.push([W * 0.5 + Math.cos(a) * W * 0.4 * d, H * 0.52 + Math.sin(a) * H * 0.38 * d, (r() - 0.5) * 4]);
  }
  const spots = [[0.33, 0.44, -38, 0.07], [0.6, 0.64, -26, 0.06], [0.7, 0.34, -15, 0.05], [0.44, 0.72, -10, 0.045]];
  for (const [sx, sy, peak, sd] of spots) {
    for (let k = 0; k < 150; k++) {
      const gx = (r() + r() + r() - 1.5) * sd * 2.2, gy = (r() + r() + r() - 1.5) * sd * 2.2 * (W / H) * 0.8;
      const dd = (gx * gx + gy * gy) / (sd * sd);
      pts.push([W * (sx + gx), H * (sy + gy), peak * Math.exp(-dd * 0.6) + (r() - 0.5) * 3]);
    }
  }
  return wrap(W, H, s + dots(pts, 1.7), 'Regional subsidence atlas with hotspots');
}

export function railPlate(W = 320, H = 200, seed = 5) {
  const r = rng(seed);
  let s = speckle(W, H, seed);
  const yAt = (x: number) => H * 0.62 - 40 * Math.sin((x / W) * 2.4) + 0.12 * x * 0.2;
  let d = '';
  for (let x = 0; x <= W; x += 8) d += `${x ? 'L' : 'M'}${x} ${f(yAt(x))}`;
  s += `<path d="${d}" stroke="#8b96ad" stroke-width="5" fill="none" opacity=".35"/><path d="${d}" stroke="#c8d0de" stroke-width="1.2" fill="none"/>`;
  const pts: [number, number, number][] = [];
  for (let x = 4; x < W; x += 3.2) {
    const seg = Math.exp(-0.5 * ((x - W * 0.62) / (W * 0.07)) ** 2);
    pts.push([x, yAt(x) + (r() - 0.5) * 6, -30 * seg + (r() - 0.5) * 3]);
  }
  for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * H; pts.push([x, y, (r() - 0.5) * 4]); }
  return wrap(W, H, s + dots(pts, 1.9), 'Railway corridor with a settling segment');
}

export function monitorPlate(W = 320, H = 200, seed = 9) {
  const r = rng(seed);
  const ml = 30, mr = 14, mt = 26, mb = 26;
  const X = (t: number) => ml + t * (W - ml - mr);
  const Y = (d: number) => mt + ((d + 2) / 34) * (H - mt - mb);
  let s = '';
  for (let k = 0; k <= 3; k++) s += `<line x1="${ml}" x2="${W - mr}" y1="${f(mt + (k * (H - mt - mb)) / 3)}" y2="${f(mt + (k * (H - mt - mb)) / 3)}" stroke="#1f2a42"/>`;
  s += `<line x1="${ml}" x2="${W - mr}" y1="${f(Y(18))}" y2="${f(Y(18))}" stroke="#d3263a" stroke-dasharray="5 4"/>`;
  let c = '';
  let hit = -1;
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    const d = 6 * t + (t > 0.7 ? 140 * (t - 0.7) ** 2 : 0) + 1.4 * Math.sin(t * 25) + (r() - 0.5) * 2.4;
    if (hit < 0 && d > 18) hit = i;
    c += `<circle cx="${f(X(t))}" cy="${f(Y(d))}" r="1.8" fill="${d > 18 ? '#d3263a' : '#16b2ac'}"/>`;
  }
  const hx = X(hit / 80);
  s += c + `<circle cx="${f(hx)}" cy="${f(Y(18))}" r="7" fill="none" stroke="#fff" stroke-width="1.5"/>`;
  s += `<path d="M${f(hx)} ${f(Y(18) - 9)}v-8" stroke="#fff"/>`;
  return wrap(W, H, s, 'Time series crossing an alert threshold');
}

export function stackPlate(W = 320, H = 200) {
  let s = '';
  const years = ['2014', '2016', '2018', '2020', '2022', '2024', '2026'];
  years.forEach((y, i) => {
    const x = 34 + i * 30, top = 22 + i * 8;
    const op = 0.25 + i * 0.11;
    s += `<path d="M${x} ${top + 100}L${x + 60} ${top + 70}L${x + 60} ${top - 10}L${x} ${top + 20}Z" fill="#141e33" stroke="rgba(160,175,205,${op.toFixed(2)})"/>`;
    s += `<text x="${x + 2}" y="${top + 114}" fill="#7f8aa3" font-size="10" font-family="sans-serif">${y}</text>`;
  });
  const r = rng(12);
  const lx = 34 + 6 * 30, lt = 22 + 48;
  let d = '';
  for (let i = 0; i < 60; i++) {
    const u = r(), v = r();
    const x = lx + u * 60, y = lt + 20 - u * 30 + v * 80;
    const bowl = Math.exp(-(((u - 0.5) / 0.3) ** 2 + ((v - 0.5) / 0.35) ** 2));
    d += `<circle cx="${f(x)}" cy="${f(y)}" r="1.7" fill="${vcol(-36 * bowl + (r() - 0.5) * 4)}"/>`;
  }
  return wrap(W, H, s + d, 'A stack of archive radar images from 2014 to 2026');
}

export function pitPlate(W = 320, H = 200, seed = 21) {
  const r = rng(seed);
  let s = speckle(W, H, seed, 160);
  const cx = W * 0.5, cy = H * 0.52;
  const pts: [number, number, number][] = [];
  for (let k = 6; k >= 1; k--) {
    const rx = 18 + k * 20, ry = 12 + k * 13;
    const g = 40 + k * 9;
    s += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="rgb(${g},${g + 4},${g + 12})" stroke="#6b7690" stroke-width=".8"/>`;
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2;
      const wall = Math.exp(-0.5 * ((a - 5.6) / 0.45) ** 2) * (k > 2 ? 1 : 0.4);
      pts.push([cx + Math.cos(a) * rx * (0.92 + r() * 0.1), cy + Math.sin(a) * ry * (0.92 + r() * 0.1), -38 * wall + (r() - 0.5) * 3]);
    }
  }
  return wrap(W, H, s + dots(pts, 1.8), 'Open pit benches with a moving wall sector');
}

export function slopePlate(W = 320, H = 200, seed = 31) {
  const r = rng(seed);
  let s = '';
  for (let i = 0; i < 9; i++) {
    const y0 = 20 + i * 22;
    let d = `M0 ${y0}`;
    for (let x = 0; x <= W; x += 20) d += `L${x} ${f(y0 + 14 * Math.sin(x / 50 + i * 0.6))}`;
    s += `<path d="${d}" fill="none" stroke="#2a3550" stroke-width="1.2"/>`;
  }
  const lobe: [number, number][] = [[150, 34], [196, 50], [214, 102], [204, 156], [166, 176], [126, 158], [116, 104], [124, 56]];
  s += `<path d="${closed(lobe)}" fill="rgba(211,38,58,.12)" stroke="#f07a2b" stroke-width="1.3" stroke-dasharray="4 3"/>`;
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 240; i++) {
    const x = r() * W, y = r() * H;
    const dx = (x - 166) / 46, dy = (y - 106) / 70;
    const w = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy));
    if (r() < 0.55) pts.push([x, y, -34 * w + (r() - 0.5) * 3]);
  }
  s += dots(pts, 1.8);
  s += `<path d="M232 70l26 34M258 104l-1-11M258 104l-10-4" stroke="#fff" stroke-width="1.5" fill="none"/>`;
  return wrap(W, H, s, 'Landslide lobe on a hillside');
}

export function urbanPlate(W = 320, H = 200, seed = 41) {
  const r = rng(seed);
  let s = '';
  const pts: [number, number, number][] = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 5; col++) {
      const x = 26 + col * 56 + (r() - 0.5) * 6, y = 24 + row * 56 + (r() - 0.5) * 6;
      const w = 38 + r() * 10, h = 36 + r() * 8;
      const hot = row === 1 && col === 2;
      s += `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="#1a2440" stroke="${hot ? '#d3263a' : '#3a4664'}" stroke-width="${hot ? 2 : 1}"/>`;
      for (let i = 0; i < 9; i++) pts.push([x + 4 + r() * (w - 8), y + 4 + r() * (h - 8), hot ? -30 - r() * 8 : -Math.abs(r() * 6 - 1)]);
    }
  }
  return wrap(W, H, s + dots(pts, 1.9), 'Building footprints with one settling building');
}

export function reflectorPlate(W = 320, H = 200) {
  let s = '';
  // radar beam from the upper right
  s += `<path d="M300 14L150 128M300 14L176 140M300 14L128 136" stroke="#16b2ac" stroke-width="1" opacity=".55"/>`;
  // trihedral corner reflector (isometric)
  s += `<path d="M150 150L110 128L150 104Z" fill="#9aa6bd"/><path d="M150 150L190 128L150 104Z" fill="#c8d0de"/><path d="M110 128L150 150L190 128L150 166Z" fill="#6b7690"/>`;
  s += `<path d="M150 166v14M110 128v20M190 128v20" stroke="#6b7690" stroke-width="2"/>`;
  // GNSS antenna
  s += `<path d="M246 168v-46" stroke="#c8d0de" stroke-width="3"/><ellipse cx="246" cy="118" rx="16" ry="5" fill="#c8d0de"/><path d="M238 172h16" stroke="#c8d0de" stroke-width="3"/>`;
  s += `<path d="M24 176H296" stroke="#3a4664"/>`;
  s += `<circle cx="150" cy="128" r="22" fill="none" stroke="#f2c534" stroke-width="1.4" stroke-dasharray="3 3"/>`;
  return wrap(W, H, s, 'Corner reflector and GNSS antenna');
}

/** Rail embankment settlement profile along kilometre chainage */
export function profilePlate(W = 400, H = 240, seed = 51) {
  const r = rng(seed);
  const ml = 34, mr = 12, mt = 20, mb = 26;
  const X = (k: number) => ml + (k / 86) * (W - ml - mr);
  const Y = (v: number) => mt + ((4 - v) / 22) * (H - mt - mb);
  let s = '';
  for (const v of [0, -6, -12, -18]) s += `<line x1="${ml}" x2="${W - mr}" y1="${f(Y(v))}" y2="${f(Y(v))}" stroke="${v === 0 ? '#3a4664' : '#1f2a42'}"/><text x="${ml - 6}" y="${f(Y(v) + 3.5)}" fill="#7f8aa3" font-size="10" text-anchor="end" font-family="sans-serif">${v === 0 ? '0' : '−' + Math.abs(v)}</text>`;
  s += `<rect x="${f(X(12))}" y="${mt}" width="${f(X(18) - X(12))}" height="${H - mt - mb}" fill="rgba(211,38,58,.12)"/>`;
  let c = '';
  for (let k = 0; k <= 86; k += 0.45) {
    const v = -15 * Math.exp(-0.5 * ((k - 14.6) / 1.6) ** 2) - 5 * Math.exp(-0.5 * ((k - 52) / 3) ** 2) + (r() - 0.5) * 2.2;
    c += `<circle cx="${f(X(k))}" cy="${f(Y(v))}" r="1.7" fill="${vcol(v * 2.2)}"/>`;
  }
  for (const k of [0, 20, 40, 60, 80]) s += `<text x="${f(X(k))}" y="${H - 8}" fill="#7f8aa3" font-size="10" text-anchor="middle" font-family="sans-serif">km ${k}</text>`;
  return wrap(W, H, s + c, 'Settlement profile along a railway');
}

/** Tailings dam crest seen from above with reflector points */
export function damPlate(W = 400, H = 240, seed = 61) {
  const r = rng(seed);
  let s = speckle(W, H, seed, 180);
  s += `<path d="M30 70Q200 20 370 76L352 200Q200 150 48 196Z" fill="#132037"/>`;
  s += `<path d="M48 196Q200 150 352 200" stroke="#9aa6bd" stroke-width="10" fill="none" opacity=".4"/>`;
  s += `<path d="M48 196Q200 150 352 200" stroke="#c8d0de" stroke-width="1.2" fill="none"/>`;
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const x = (1 - t) * (1 - t) * 48 + 2 * (1 - t) * t * 200 + t * t * 352;
    const y = (1 - t) * (1 - t) * 196 + 2 * (1 - t) * t * 150 + t * t * 200;
    const v = -26 * Math.exp(-0.5 * ((t - 0.66) / 0.08) ** 2) + (r() - 0.5) * 3;
    pts.push([x, y + (r() - 0.5) * 6, v]);
    pts.push([x + (r() - 0.5) * 8, y + 10 + r() * 10, v * 0.6]);
  }
  return wrap(W, H, s + dots(pts, 2), 'Tailings dam crest with a moving section');
}

export function energyPlate(W = 400, H = 240, seed = 71) {
  const r = rng(seed);
  let s = speckle(W, H, seed, 200);
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 900; i++) {
    const x = r() * W, y = r() * H;
    const d = Math.hypot((x - W * 0.5) / 120, (y - H * 0.52) / 70);
    const v = 14 * Math.exp(-d * d * 1.6) - 6 * Math.exp(-(((x - W * 0.78) / 40) ** 2 + ((y - H * 0.3) / 30) ** 2)) + (r() - 0.5) * 2.5;
    if (r() < 0.45) pts.push([x, y, v]);
  }
  for (const [x, y] of [[200, 124], [160, 110], [240, 140]]) s += `<circle cx="${x}" cy="${y}" r="4" fill="none" stroke="#fff" stroke-width="1.4"/>`;
  return wrap(W, H, s + dots(pts, 1.7), 'Uplift above a gas storage field');
}

export const plates = {
  historical: () => stackPlate(),
  monitoring: () => monitorPlate(),
  infrastructure: () => railPlate(),
  subsidence: () => fringes(),
  mining: () => pitPlate(),
  geohazards: () => slopePlate(),
  urban: () => urbanPlate(),
  groundtruth: () => reflectorPlate(),
} as const;

export const projectVisual = {
  fringes: () => fringes(400, 240, 8, 0.52, 0.54, 15),
  profile: () => profilePlate(),
  dam: () => damPlate(),
  urban: () => urbanPlate(400, 240, 44),
  slope: () => slopePlate(400, 240, 33),
  energy: () => energyPlate(),
} as const;
