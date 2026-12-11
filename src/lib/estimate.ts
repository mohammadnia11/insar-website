/**
 * Feasibility rules behind the online estimator. Indicative only: every number is confirmed
 * in a written feasibility note. Shared by the server render and the browser script.
 */
export type Inputs = { app: string; area: number; cover: string; need: string; detail: string };

/** Expected measurement points per km² with Sentinel-1 (C-band), by land cover */
export const DENSITY: Record<string, [number, number]> = {
  urban: [1000, 5000],
  suburban: [400, 1500],
  agri: [50, 300],
  arid: [300, 1500],
  veg: [10, 100],
};
/** High-resolution X-band gives roughly this many times more points */
export const X_FACTOR = 8;

export const DEFAULTS: Inputs = { app: 'infra', area: 50, cover: 'urban', need: 'monitor', detail: 'regional' };

export function estimate(i: Inputs) {
  const assetsGiveEchoes = i.app === 'infra' || i.app === 'urban';
  const verdict = i.cover === 'agri' ? 'ok' : i.cover === 'veg' ? (assetsGiveEchoes ? 'ok' : 'hard') : 'good';
  const reason = i.cover === 'agri' ? 'agri' : i.cover === 'veg' ? (assetsGiveEchoes ? 'vegC' : 'vegHard') : 'good';
  const x = i.detail === 'asset';
  const data = [x ? 'x' : 's1', ...(i.cover === 'veg' ? ['l'] : [])];
  const method =
    i.app === 'subsidence' ? 'sbas' : assetsGiveEchoes && (i.cover === 'urban' || i.cover === 'suburban') ? 'ps' : 'mixed';
  const [d0, d1] = DENSITY[i.cover] ?? DENSITY.urban;
  const k = x ? X_FACTOR : 1;
  const area = Math.max(0.1, Number.isFinite(i.area) ? i.area : 0.1);
  const dens: [number, number] = [d0 * k, d1 * k];
  const total: [number, number] = [dens[0] * area, dens[1] * area];
  const first: [number, number] = x ? [4, 6] : area <= 500 ? [2, 3] : area <= 5000 ? [3, 5] : [5, 8];
  const updates = i.need === 'history' ? 'none' : x ? 'x' : 's1';
  return { verdict, reason, data, method, dens, total, first, updates, xNote: x, area };
}
export type Result = ReturnType<typeof estimate>;

export function numberFormat(lang: string) {
  const loc = lang === 'fa' ? 'fa-IR' : 'en-GB';
  const std = new Intl.NumberFormat(loc, { maximumSignificantDigits: 2 });
  const cmp = new Intl.NumberFormat(loc, { maximumSignificantDigits: 2, notation: 'compact' });
  const int = new Intl.NumberFormat(loc, { maximumFractionDigits: 0 });
  return { big: (v: number) => (v >= 1e6 ? cmp.format(v) : std.format(v)), int: (v: number) => int.format(v) };
}

export type EstText = {
  verdicts: Record<string, string>;
  reasons: Record<string, string>;
  data: Record<string, string>;
  methods: Record<string, string>;
  updates: Record<string, string>;
  imagery: Record<string, string>;
  perKm: string;
  weeks: string;
  total: string;
};

/** The text shown for a result, in the page language */
export function describe(res: Result, tx: EstText, lang: string) {
  const n = numberFormat(lang);
  const dash = '–';
  const data = res.data.map((k) => tx.data[k]).join(lang === 'fa' ? '، ' : ', ');
  return {
    verdict: tx.verdicts[res.verdict],
    reason: tx.reasons[res.reason],
    data,
    method: tx.methods[res.method],
    density: `${n.big(res.dens[0])}${dash}${n.big(res.dens[1])} ${tx.perKm}`,
    total: `${tx.total} ${n.big(res.total[0])}${dash}${n.big(res.total[1])}`,
    first: `${n.int(res.first[0])}${dash}${n.int(res.first[1])} ${tx.weeks}`,
    updates: tx.updates[res.updates],
    imagery: tx.imagery[res.data.includes('x') ? 'paid' : 'free'],
  };
}
