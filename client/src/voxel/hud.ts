// VOXEL PROTOTYPE HUD (HTML over the canvas): the hotbar (fist, dirt, stone with their bag counts), one toast line, the first hint,
// the hot flash and the ?debug readout (fps, draw calls, triangles, chunk meshes).
import { R_DIRT as DIRT, R_STONE as STONE } from '@pixel-hotel/shared';

export type Tool = 'fist' | typeof DIRT | typeof STONE;
export const TOOLS: readonly { tool: Tool; label: string; cls: string }[] = [
  { tool: 'fist', label: 'Punch', cls: 'vx-fist' },
  { tool: DIRT, label: 'Dirt', cls: 'vx-dirt' },
  { tool: STONE, label: 'Stone', cls: 'vx-stone' },
];

export interface VoxelHud {
  tool: Tool;
  setCounts(bag: Readonly<Record<number, number>>): void;
  toast(text: string): void;
  hot(): void;
  hideHint(): void;
  /** The first hint's text (it follows the way you move). */
  hint(text: string): void;
  debug(text: string): void;
  onTool(f: (t: Tool) => void): void;
  select(t: Tool): void;
}

export function createHud(root: HTMLElement, showDebug: boolean): VoxelHud {
  const bar = document.createElement('div');
  bar.className = 'vx-hotbar';
  const slots = new Map<Tool, { btn: HTMLButtonElement; n: HTMLSpanElement }>();
  const hooks: ((t: Tool) => void)[] = [];
  const hud: VoxelHud = {
    tool: 'fist',
    setCounts(bag) {
      for (const [t, s] of slots) if (t !== 'fist') s.n.textContent = String(bag[t] ?? 0);
    },
    toast(text) {
      toastEl.textContent = text;
      toastEl.classList.remove('vx-show');
      void toastEl.offsetWidth;
      toastEl.classList.add('vx-show');
    },
    hot() {
      flash.classList.remove('vx-hot');
      void flash.offsetWidth;
      flash.classList.add('vx-hot');
    },
    hideHint() {
      hint.classList.add('vx-gone');
    },
    hint(text) {
      hint.textContent = text;
    },
    debug(text) {
      dbg.textContent = text;
    },
    onTool(f) {
      hooks.push(f);
    },
    select(t) {
      hud.tool = t;
      for (const [k, s] of slots) s.btn.classList.toggle('vx-on', k === t);
      for (const f of hooks) f(t);
    },
  };
  for (const d of TOOLS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `vx-slot ${d.cls}`;
    btn.setAttribute('aria-label', d.label);
    const icon = document.createElement('i');
    const n = document.createElement('span');
    n.className = 'vx-n';
    btn.append(icon, n);
    // pointerdown: a second finger (while the stick is held) never fires 'click'. detail 0 = a click from the keyboard.
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      hud.select(d.tool);
    });
    btn.addEventListener('click', (e) => e.detail === 0 && hud.select(d.tool));
    slots.set(d.tool, { btn, n });
    bar.append(btn);
  }
  const toastEl = document.createElement('div');
  toastEl.className = 'vx-toast';
  const hint = document.createElement('div');
  hint.className = 'vx-hint';
  const flash = document.createElement('div');
  flash.className = 'vx-flash';
  const dbg = document.createElement('div');
  dbg.className = 'vx-debug';
  dbg.hidden = !showDebug;
  root.append(flash, hint, toastEl, bar, dbg);
  hud.select('fist');
  return hud;
}
