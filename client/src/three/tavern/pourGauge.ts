// THE POUR GAUGE (26 Dec, the owner's sheet Bladen/tapmeter.png, proposal A): a little mug that fills with the drink you pour. Dark line, cream rim,
// clear glass, one green band = let go now. Look only: the level and the band come from pour3d.ts. Drawn as one small SVG, so it is sharp at any size.
import { Color } from 'three';

const NS = 'http://www.w3.org/2000/svg';
/** Its size on screen (CSS px); the drawing is 124 x 132. */
export const GAUGE = { w: 92, h: 98 } as const;
/** The glass inside the rim (drawing units). */
const IN = { x: 54, y: 18, w: 50, h: 96 } as const;

/** The y of a level 0..1 in the drawing. */
export const gaugeY = (level: number): number => IN.y + IN.h * (1 - Math.max(0, Math.min(1, level)));

/** The drink as light falls through the glass: the item's own hue, never the dull brown of its average. */
export function lit(color: string): string {
  const hsl = new Color(color).getHSL({ h: 0, s: 0, l: 0 });
  // Browns are ales: amber in the glass, as on their icon.
  if (hsl.h > 0.02 && hsl.h < 0.1) hsl.h = 0.1;
  return hsl.s < 0.12 ? color : `#${new Color().setHSL(hsl.h, Math.max(0.88, hsl.s), Math.max(0.46, Math.min(0.56, hsl.l))).getHexString()}`;
}

export interface PourGauge {
  readonly el: SVGSVGElement;
  drink(color: string): void;
  /** Bottom and height of the green, in % of the glass. */
  band(b: { bottom: number; height: number }): void;
  level(v: number): void;
}

export function createPourGauge(): PourGauge {
  const el = document.createElementNS(NS, 'svg');
  el.setAttribute('viewBox', '0 0 124 132');
  el.setAttribute('class', 'pour3d-gauge');
  const puffs = [2, 11, 20, 29, 38, 47].map((x, i) => `<circle cx="${IN.x + x}" cy="${i % 2 ? -1.5 : 0.5}" r="${i % 2 ? 6.6 : 7.4}"/>`).join('');
  const beads = [[9, 16], [22, 30], [38, 20], [14, 46], [31, 58], [43, 44], [20, 74], [37, 80]].map(([x, y], i) => `<circle cx="${IN.x + x!}" cy="${y}" r="${i % 3 ? 1.6 : 2.3}"/>`).join('');
  el.innerHTML = `
    <defs>
      <clipPath id="pg-in"><rect x="${IN.x}" y="${IN.y}" width="${IN.w}" height="${IN.h}" rx="7"/></clipPath>
      <linearGradient id="pg-glass" x1="0" x2="1"><stop offset="0" stop-color="#cfd3d8"/><stop offset=".25" stop-color="#f1f3f5"/><stop offset=".75" stop-color="#e3e6ea"/><stop offset="1" stop-color="#bfc4ca"/></linearGradient>
      <linearGradient id="pg-shade" x1="0" x2="1"><stop offset="0" stop-color="#3a2316" stop-opacity=".22"/><stop offset=".3" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#3a2316" stop-opacity=".2"/></linearGradient>
    </defs>
    <g class="pg-rays" stroke="#2f1d14" stroke-width="5" stroke-linecap="round"><path d="M9 26 -4 16M4 44H-12M118 26 131 16M122 44H138"/></g>
    <path d="M50 42H34a12 12 0 0 0-12 12v26a12 12 0 0 0 12 12h16" fill="none" stroke="#2f1d14" stroke-width="22"/>
    <rect x="39" y="3" width="80" height="126" rx="17" fill="#2f1d14"/>
    <path d="M50 42H34a12 12 0 0 0-12 12v26a12 12 0 0 0 12 12h16" fill="none" stroke="#fdf3dd" stroke-width="11"/>
    <rect x="44.500" y="8.500" width="69" height="115" rx="12" fill="#fdf3dd"/>
    <rect x="${IN.x - 3}" y="${IN.y - 3}" width="${IN.w + 6}" height="${IN.h + 6}" rx="9" fill="#2f1d14"/>
    <rect x="${IN.x}" y="${IN.y}" width="${IN.w}" height="${IN.h}" rx="7" fill="url(#pg-glass)"/>
    <g clip-path="url(#pg-in)">
      <rect class="pg-band" x="${IN.x}" width="${IN.w}" fill="#63c74d"/>
      <g class="pg-beer"><rect class="pg-fill" x="${IN.x}" y="0" width="${IN.w}" height="120"/><rect x="${IN.x}" y="0" width="${IN.w}" height="120" fill="url(#pg-shade)"/><g fill="#fff3c4" opacity=".75">${beads}</g></g>
      <rect class="pg-band pg-over" x="${IN.x}" width="${IN.w}" fill="#63c74d"/>
      <g class="pg-foam" stroke="#d9cdb8" stroke-width="1.200" fill="#fffdf6">${puffs}</g>
      <rect x="${IN.x + 5}" y="${IN.y + 6}" width="5" height="${IN.h - 14}" rx="2.500" fill="#fff" opacity=".45"/>
    </g>`;
  const one = (q: string): SVGElement => el.querySelector<SVGElement>(q)!;
  const [beer, foam, fill] = [one('.pg-beer'), one('.pg-foam'), one('.pg-fill')];
  return {
    el,
    drink: (color) => fill.setAttribute('fill', lit(color)),
    band(b) {
      for (const r of el.querySelectorAll('.pg-band')) {
        r.setAttribute('y', String(gaugeY((b.bottom + b.height) / 100)));
        r.setAttribute('height', String((IN.h * b.height) / 100));
      }
    },
    level(v) {
      const y = gaugeY(v).toFixed(1);
      beer.setAttribute('transform', `translate(0 ${y})`);
      foam.setAttribute('transform', `translate(0 ${y})`);
      foam.style.opacity = v > 0.02 ? '1' : '0';
    },
  };
}
