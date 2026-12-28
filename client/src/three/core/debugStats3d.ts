// MEASURE OVERLAY (code-health slice 3, 1.7): Settings -> Debug stats. Shows renderer.info (draw calls, triangles, programs,
// geometries, textures), frame time p50 / p99 over the last 300 frames and the JS heap (Chromium only), with a Copy button for a
// phone run. Off by default; the choice is a device setting. No game rules here.
import type * as THREE from 'three';
import type { GameMenu } from './gameMenu3d.ts';
import { pageSearch } from '../../api/pageQuery.ts';

const KEY = 'ph3d:debugStats';
const WINDOW = 300;

export function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]!;
}

export interface StatsNumbers {
  calls: number;
  triangles: number;
  programs: number;
  geometries: number;
  textures: number;
  p50: number;
  p99: number;
  heapMB: number | null;
}

export function formatStats(n: StatsNumbers): string {
  return [
    `draw calls ${n.calls}`,
    `triangles ${n.triangles}`,
    `programs ${n.programs}`,
    `geometries ${n.geometries}`,
    `textures ${n.textures}`,
    `frame p50 ${n.p50.toFixed(1)} ms, p99 ${n.p99.toFixed(1)} ms`,
    `heap ${n.heapMB === null ? 'n/a' : n.heapMB.toFixed(0) + ' MB'}`,
  ].join('\n');
}

function readOn(): boolean {
  try {
    return localStorage.getItem(KEY) === '1' || new URLSearchParams(pageSearch()).has('stats');
  } catch {
    return false;
  }
}

export interface DebugStats3d {
  /** Call once per animation frame with the frame time stamp. */
  frame(now: number): void;
  readonly on: boolean;
}

export function setupDebugStats3d(renderer: THREE.WebGLRenderer, menu: GameMenu): DebugStats3d {
  let on = readOn();
  const box = document.createElement('div');
  box.id = 'debug-stats3d';
  box.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:900;display:flex;flex-direction:column;gap:4px;padding:6px 8px;background:rgba(24,20,37,.85);color:#ead4aa;font:12px/1.35 monospace;border-radius:6px;pointer-events:none';
  const text = document.createElement('pre');
  text.style.cssText = 'margin:0;font:inherit;white-space:pre';
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.textContent = 'Copy';
  copy.style.cssText = 'pointer-events:auto;min-height:44px;padding:4px 12px;border:2px solid #b86f50;border-radius:8px;background:#3e2731;color:#ead4aa;font:inherit;font-size:14px;cursor:pointer';
  box.append(text, copy);
  box.hidden = !on;
  document.body.append(box);

  const times: number[] = [];
  let last = 0;
  let shownAt = 0;
  let current = '';
  const numbers = (): StatsNumbers => {
    const sorted = [...times].sort((a, b) => a - b);
    const mem = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
    const i = renderer.info;
    return {
      calls: i.render.calls,
      triangles: i.render.triangles,
      programs: i.programs?.length ?? 0,
      geometries: i.memory.geometries,
      textures: i.memory.textures,
      p50: percentile(sorted, 50),
      p99: percentile(sorted, 99),
      heapMB: mem ? mem.usedJSHeapSize / 1048576 : null,
    };
  };
  copy.addEventListener('click', () => {
    const t = current || formatStats(numbers());
    void navigator.clipboard?.writeText(t).then(
      () => (copy.textContent = 'Copied'),
      () => (copy.textContent = 'Copy failed'),
    );
    window.setTimeout(() => (copy.textContent = 'Copy'), 1500);
  });

  menu.addSetting(() => (on ? 'Performance stats: on' : 'Performance stats: off'), () => {
    on = !on;
    box.hidden = !on;
    try {
      localStorage.setItem(KEY, on ? '1' : '0');
    } catch {
      // Not saved: the toggle still works for this visit.
    }
  });

  return {
    get on() {
      return on;
    },
    frame(now: number) {
      if (last > 0) {
        times.push(now - last);
        if (times.length > WINDOW) times.shift();
      }
      last = now;
      if (!on || now - shownAt < 500) return;
      shownAt = now;
      current = formatStats(numbers());
      text.textContent = current;
    },
  };
}
