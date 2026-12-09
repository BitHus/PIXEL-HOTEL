// RG2 REGULARS: a row of small pixel hearts (inline SVG, crisp, no font glyph needed) for a regular's friendship: full hearts in gold-red,
// empty ones as an outline. Used over a regular's head (three/tavern/regulars3d.ts) and in the Book's Regulars cards (ui/bookPanel.ts).
// Class hooks for the artist: regular-hearts, regular-heart, regular-heart full / empty (look: ui/regularHearts.css).
import './regularHearts.css';

const NS = 'http://www.w3.org/2000/svg';
/** A 7 x 6 pixel heart. */
const HEART = 'M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z';

function heart(full: boolean): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 7 6');
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('class', `regular-heart ${full ? 'full' : 'empty'}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'width:10px;height:9px;margin:0 1px;vertical-align:-1px';
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', HEART);
  p.setAttribute('fill', full ? '#e43b44' : 'rgba(24,20,37,0.55)');
  p.setAttribute('stroke', full ? '#feae34' : '#c0cbdc');
  p.setAttribute('stroke-width', '0.6');
  p.setAttribute('vector-effect', 'non-scaling-stroke');
  svg.append(p);
  return svg;
}

/** `hearts` full hearts out of `max`; the label reads "3 of 5 hearts" for screen readers. */
export function heartRow(hearts: number, max: number): HTMLSpanElement {
  const row = document.createElement('span');
  row.className = 'regular-hearts';
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', `${hearts} of ${max} hearts`);
  row.style.whiteSpace = 'nowrap';
  for (let i = 0; i < max; i++) row.append(heart(i < hearts));
  return row;
}
