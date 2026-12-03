// DEV-ONLY (client/three-thumbs.html; never built): old Catalog / Bag furniture picture next to the THUMBS 3D picture (64 and 96 px),
// plus timing numbers in #stats and window.__thumbs. ?ids=a,b,c picks the pieces.
import { installFamilyIcons } from '../core/familyIcons.ts';
import { furnitureIconUrl } from '../../ui/itemIcon.ts';
import { hasRealModel, renderFurnitureThumb } from './thumbRender3d.ts';

const DEFAULT_IDS = ['chair', 'table', 'sofa', 'bed', 'bookshelf', 'stove', 'brewing_barrel', 'candelabra', 'lantern_post', 'feast_long_table', 'banner', 'tap_stand'];
const ids = new URLSearchParams(location.search).get('ids')?.split(',').filter(Boolean) ?? DEFAULT_IDS;

installFamilyIcons();
const grid = document.getElementById('grid')!;
const times: number[] = [];
let first = 0;
for (const id of ids) {
  const old = furnitureIconUrl(id); // flag off on this page: the current picture
  const t0 = performance.now();
  const n64 = hasRealModel(id) ? renderFurnitureThumb(id, 64) : null;
  const t1 = performance.now();
  const n96 = hasRealModel(id) ? renderFurnitureThumb(id, 96) : null;
  const t2 = performance.now();
  if (first === 0) first = t1 - t0; // includes the context and shader compile
  else times.push(t1 - t0);
  times.push(t2 - t1);
  const cell = document.createElement('div');
  cell.className = 'cell';
  const slot = (url: string | null, cls: string): HTMLElement => {
    const s = document.createElement('div');
    s.className = `slot ${cls}`;
    if (url) {
      const img = document.createElement('img');
      img.src = url;
      s.append(img);
    } else s.textContent = 'none';
    return s;
  };
  const row = document.createElement('div');
  row.className = 'row';
  row.append(slot(old, 'old'), slot(n64, 'new'), slot(n96, 'new big'));
  const label = document.createElement('div');
  label.textContent = `${id}  old | 64 | 96`;
  cell.append(label, row);
  grid.append(cell);
}
const sorted = [...times].sort((a, b) => a - b);
const p50 = sorted[Math.floor(sorted.length / 2)] ?? 0;
const max = sorted[sorted.length - 1] ?? 0;
const stats = { first: Math.round(first), p50: +p50.toFixed(1), max: +max.toFixed(1), n: times.length + 1 };
document.getElementById('stats')!.textContent = `first render ${stats.first} ms (context + shaders), then p50 ${stats.p50} ms, max ${stats.max} ms over ${stats.n} renders`;
(globalThis as unknown as { __thumbs: typeof stats }).__thumbs = stats;
