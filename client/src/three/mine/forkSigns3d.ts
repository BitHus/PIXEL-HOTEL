// M3 WALL VEINS: the two signs at a fork (HTML over the canvas): the ore's icon, how many rocks, and what the roof does. They hang over the two
// ores while you stand near and are gone at the first blow; a tap goes through them to the ore. Draws only (words: wallVeins.ts).
import { el } from '../../ui/dom.ts';
import { materialIconUrl } from '../../ui/itemIcon.ts';
import type { ForkSign } from './wallVeins.ts';

export interface ForkSigns3d {
  show(signs: readonly ForkSign[] | null, at: (cell: number) => { x: number; y: number }): void;
}

/** The least space (px) between the middles of two signs, so they never lie over each other. */
const APART = 8;

export function createForkSigns3d(ui: HTMLElement): ForkSigns3d {
  const tags = [0, 1].map(() => {
    const box = el('div', 'mine-fork');
    const icon = el('img');
    icon.alt = '';
    const title = el('strong');
    const line = el('span');
    const words = el('div');
    words.append(title, line);
    box.append(icon, words);
    box.hidden = true;
    ui.append(box);
    return { box, icon, title, line, w: 0, h: 0 };
  });
  let key = '';
  return {
    show(signs, at) {
      const k = signs ? signs.map((s) => `${s.cell}${s.title}${s.line}`).join('|') : '';
      if (k !== key) {
        key = k;
        tags.forEach((t, i) => {
          const s = signs?.[i];
          t.box.hidden = !s;
          if (!s) return;
          t.icon.src = materialIconUrl(s.item);
          t.title.textContent = s.title;
          t.line.textContent = s.line;
          t.box.classList.toggle('risky', s.risky);
          t.w = t.box.offsetWidth;
          t.h = t.box.offsetHeight;
        });
      }
      if (!signs) return;
      const p = signs.map((s) => at(s.cell));
      if (signs.length === 1) {
        const t = tags[0]!; // VEIN HEARTS: one sign, over the heart
        const x = Math.max(t.w / 2 + 6, Math.min(innerWidth - t.w / 2 - 6, p[0]!.x));
        t.box.style.transform = `translate(${Math.round(x - t.w / 2)}px, ${Math.round(Math.max(64, p[0]!.y - t.h - 10))}px)`;
        return;
      }
      const [a, b] = [p[0]!, p[1]!];
      const left = a.x <= b.x ? 0 : 1;
      const [l, r] = [tags[left]!, tags[1 - left]!];
      // Side by side: each sign hangs over its own ore, pushed outward until they clear each other, inside the screen.
      const mid = (a.x + b.x) / 2;
      const lx = Math.max(l.w / 2 + 6, Math.min(p[left]!.x, mid - (l.w + APART) / 2));
      const rx = Math.min(innerWidth - r.w / 2 - 6, Math.max(p[1 - left]!.x, lx + (l.w + r.w) / 2 + APART));
      for (const [t, x, y] of [[l, Math.min(lx, rx - (l.w + r.w) / 2 - APART), p[left]!.y], [r, rx, p[1 - left]!.y]] as const) {
        t.box.style.transform = `translate(${Math.round(x - t.w / 2)}px, ${Math.round(Math.max(64, y - t.h - 10))}px)`;
      }
    },
  };
}
