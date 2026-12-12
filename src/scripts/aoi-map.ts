/**
 * The contact page's area-of-interest map: draw a polygon or show an uploaded file.
 * Loaded on demand, so pages without the map never download Leaflet.
 */
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Geo } from './aoi-parse';

export type AoiMap = {
  startDraw(): void;
  finish(): void;
  undo(): void;
  clear(): void;
  show(g: Geo): void;
  drawing(): boolean;
  vertices(): number;
};

export function createMap(el: HTMLElement, tiles: string, attribution: string, onChange: (g: Geo | null) => void, onFail: () => void, onDraw: () => void): AoiMap {
  const map = L.map(el, { worldCopyJump: true, zoomControl: true, attributionControl: true }).setView([30, 20], 2);
  let loaded = 0, failed = 0;
  const layer = L.tileLayer(tiles, { attribution, maxZoom: 18, crossOrigin: true });
  layer.on('tileload', () => loaded++);
  layer.on('tileerror', () => { failed++; if (failed >= 4 && loaded === 0) onFail(); });
  layer.addTo(map);

  const style = { color: '#0fa3a0', weight: 2, fillColor: '#0fa3a0', fillOpacity: 0.15 };
  const shape = L.featureGroup().addTo(map);
  let pts: L.LatLng[] = [];
  let draft: L.Polyline | null = null;
  let corners: L.CircleMarker[] = [];
  let isDrawing = false;

  const redraw = () => {
    draft?.remove();
    corners.forEach((c) => c.remove());
    corners = [];
    if (!pts.length) return;
    draft = L.polyline(pts, { ...style, dashArray: '5 5' }).addTo(map);
    pts.forEach((p, i) => {
      const c = L.circleMarker(p, { radius: i === 0 ? 7 : 5, color: '#fff', weight: 2, fillColor: i === 0 ? '#1f3c98' : '#0fa3a0', fillOpacity: 1 }).addTo(map);
      if (i === 0) c.on('click', (e) => { L.DomEvent.stop(e); api.finish(); });
      corners.push(c);
    });
  };
  const emit = () => {
    const layers = shape.toGeoJSON() as unknown as Geo;
    onChange(layers.features.length ? layers : null);
  };

  map.on('click', (e: L.LeafletMouseEvent) => {
    if (!isDrawing) return;
    pts.push(e.latlng);
    redraw();
    onDraw();
  });

  const api: AoiMap = {
    startDraw() {
      shape.clearLayers();
      pts = [];
      isDrawing = true;
      el.classList.add('is-drawing');
      redraw();
      emit();
      onDraw();
    },
    finish() {
      if (pts.length >= 3) {
        L.polygon(pts, style).addTo(shape);
        emit();
      }
      pts = [];
      isDrawing = false;
      el.classList.remove('is-drawing');
      redraw();
      onDraw();
    },
    undo() { pts.pop(); redraw(); onDraw(); },
    clear() {
      pts = []; isDrawing = false; el.classList.remove('is-drawing');
      shape.clearLayers(); redraw(); emit(); onDraw();
    },
    show(g: Geo) {
      pts = []; isDrawing = false; el.classList.remove('is-drawing'); redraw();
      shape.clearLayers();
      L.geoJSON(g as any, { style: () => style, pointToLayer: (_f, ll) => L.circleMarker(ll, { radius: 6, ...style, fillOpacity: 0.8 }) }).eachLayer((l) => shape.addLayer(l));
      const b = shape.getBounds();
      if (b.isValid()) map.fitBounds(b, { padding: [24, 24], maxZoom: 14 });
      onDraw();
    },
    drawing: () => isDrawing,
    vertices: () => pts.length,
  };
  // the map sits in a form that may change size
  new ResizeObserver(() => map.invalidateSize()).observe(el);
  return api;
}
