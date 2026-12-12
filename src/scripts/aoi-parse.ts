/**
 * Area-of-interest files in the browser: GeoJSON, KML, KMZ and zipped Shapefile, turned into
 * one GeoJSON FeatureCollection in WGS84. Nothing is uploaded until the form is sent.
 */
export type Geo = { type: 'FeatureCollection'; features: { type: 'Feature'; properties: Record<string, unknown>; geometry: { type: string; coordinates: any } }[] };

export const MAX_FEATURES = 500;
export const MAX_VERTICES = 20000;

export class AoiError extends Error {
  constructor(public code: 'type' | 'size' | 'parse') { super(code); }
}

const ext = (name: string) => (name.toLowerCase().match(/\.[a-z0-9]+$/) || [''])[0];

/** validate type and size, then parse */
export async function readAoi(file: File, maxMB: number, types: readonly string[]): Promise<Geo> {
  const e = ext(file.name);
  if (!types.includes(e)) throw new AoiError('type');
  if (file.size > maxMB * 1024 * 1024) throw new AoiError('size');
  let geo: Geo | null = null;
  try {
    if (e === '.geojson' || e === '.json') geo = normalise(JSON.parse(await file.text()));
    else if (e === '.kml') geo = kml(await file.text());
    else if (e === '.kmz') {
      const { unzipSync, strFromU8 } = await import('fflate');
      const files = unzipSync(new Uint8Array(await file.arrayBuffer()));
      const name = Object.keys(files).find((n) => n.toLowerCase().endsWith('.kml'));
      if (!name) throw new AoiError('parse');
      geo = kml(strFromU8(files[name]));
    } else if (e === '.zip') {
      const shp = (await import('shpjs')).default as (b: ArrayBuffer) => Promise<unknown>;
      const out = await shp(await file.arrayBuffer());
      geo = normalise(Array.isArray(out) ? { type: 'FeatureCollection', features: out.flatMap((c: any) => c.features || []) } : out);
    }
  } catch (err) {
    if (err instanceof AoiError) throw err;
    throw new AoiError('parse');
  }
  if (!geo || !geo.features.length || !valid(geo)) throw new AoiError('parse');
  return geo;
}

/** accept a FeatureCollection, a Feature or a bare geometry */
function normalise(j: any): Geo {
  if (!j || typeof j !== 'object') throw new AoiError('parse');
  const feats = j.type === 'FeatureCollection' ? j.features : j.type === 'Feature' ? [j] : j.type && j.coordinates ? [{ type: 'Feature', properties: {}, geometry: j }] : [];
  return {
    type: 'FeatureCollection',
    features: (feats || [])
      .filter((f: any) => f && f.geometry && f.geometry.coordinates)
      .slice(0, MAX_FEATURES)
      .map((f: any) => ({ type: 'Feature', properties: {}, geometry: { type: f.geometry.type, coordinates: f.geometry.coordinates } })),
  };
}

function kml(text: string): Geo {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw new AoiError('parse');
  const coords = (el: Element | null) =>
    (el?.textContent || '').trim().split(/\s+/).map((c) => c.split(',').slice(0, 2).map(Number)).filter((c) => c.length === 2 && c.every(Number.isFinite));
  const features: Geo['features'] = [];
  const byTag = (tag: string) => [...doc.getElementsByTagNameNS('*', tag)];
  for (const pg of byTag('Polygon')) {
    const outer = pg.getElementsByTagNameNS('*', 'outerBoundaryIs')[0];
    const rings = [coords(outer?.getElementsByTagNameNS('*', 'coordinates')[0] ?? null)];
    for (const inner of pg.getElementsByTagNameNS('*', 'innerBoundaryIs')) rings.push(coords(inner.getElementsByTagNameNS('*', 'coordinates')[0]));
    if (rings[0].length >= 3) features.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: rings } });
  }
  for (const ls of byTag('LineString')) {
    const c = coords(ls.getElementsByTagNameNS('*', 'coordinates')[0]);
    if (c.length >= 2) features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c } });
  }
  for (const pt of byTag('Point')) {
    const c = coords(pt.getElementsByTagNameNS('*', 'coordinates')[0]);
    if (c.length) features.push({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c[0] } });
  }
  return { type: 'FeatureCollection', features: features.slice(0, MAX_FEATURES) };
}

/** every position inside WGS84 bounds, and not absurdly many */
function valid(g: Geo) {
  let n = 0, ok = true;
  const walk = (c: any) => {
    if (!ok) return;
    if (typeof c[0] === 'number') {
      n++;
      if (!(Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90)) ok = false;
    } else c.forEach(walk);
  };
  for (const f of g.features) walk(f.geometry.coordinates);
  return ok && n > 0 && n <= MAX_VERTICES;
}

/** spherical area of polygons in km² (lines and points add nothing) */
export function areaKm2(g: Geo) {
  const R = 6371.0088, rad = Math.PI / 180;
  const ring = (r: number[][]) => {
    let s = 0;
    for (let i = 0; i < r.length; i++) {
      const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length];
      s += (x2 - x1) * rad * (2 + Math.sin(y1 * rad) + Math.sin(y2 * rad));
    }
    return Math.abs((s * R * R) / 2);
  };
  const poly = (p: number[][][]) => p.reduce((a, r, i) => a + (i ? -ring(r) : ring(r)), 0);
  let a = 0;
  for (const f of g.features) {
    if (f.geometry.type === 'Polygon') a += poly(f.geometry.coordinates);
    if (f.geometry.type === 'MultiPolygon') for (const p of f.geometry.coordinates) a += poly(p);
  }
  return a;
}
