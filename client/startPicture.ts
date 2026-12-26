// THE START PICTURE of three.html (build + dev server, used by vite.config.ts; tested in src/three/boot3d.test.ts): puts the title's pictures
// inside the page as data and moves the style sheets behind them. Made by tools/title-poster.mjs from the live title scene.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** A picture's place in units of the title's world: from the anchor (portrait: 50% / 45% of the screen, wide: the middle). */
interface Place { x: number; y: number; w: number; h: number }
export interface PosterPlaces { stage: Place; wide: Place; wideLogo: { x: number; y: number } }

const data = (file: string): string => `url(data:image/webp;base64,${readFileSync(file).toString('base64')})`;
const box = (p: Place, top: string): string => `left:calc(50% + ${p.x} * var(--u));top:calc(${top} + ${p.y} * var(--u));width:calc(${p.w} * var(--u));height:calc(${p.h} * var(--u))`;

/** The same framing as title3d.ts fit(): px per world unit, for the tall and the wide picture. */
const unit = (vh: string): string => `#boot-splash{--u:min(100vw / 4.8, 78${vh} / 6.3)}@media (min-aspect-ratio:5/4){#boot-splash{--u:min(100${vh} / 5.6, 100vw / 9.6)}}`;

/** Fills the two marks in three.html: the phone's picture before the splash, the wide ones after it (a phone paints before they are in). */
export function posterHtml(html: string, assets: string): string {
  const at = JSON.parse(readFileSync(resolve(assets, 'title/poster.json'), 'utf8')) as PosterPlaces;
  const pic = (name: string): string => data(resolve(assets, 'title', name));
  const places = `@media (min-aspect-ratio:5/4){#boot-splash{--title-x:calc(50% + ${at.wideLogo.x} * var(--u));--title-y:calc(50vh + ${at.wideLogo.y} * var(--u))}.start-pic{${box(at.wide, '50%')}}}`;
  const tall = `<style>:root{--title-night:${data(resolve(assets, 'ui/painted/title_night.webp'))}}${unit('vh')}@supports (height:1dvh){${unit('dvh')}}.start-pic{${box(at.stage, '45%')};--stage:${pic('poster_stage.webp')}}${places}</style>`;
  const wide = `<script>{const m=new Date().getMonth();document.documentElement.classList.toggle('snow-month',m===11||m<2)}</script><style>@media (min-aspect-ratio:5/4){.start-pic{--wide-small:${pic('poster_wide_small.webp')}}.snow-month .start-pic{--wide-small:${pic('poster_wide_snow_small.webp')}}}</style>`;
  return html.replace('<!--start-picture-->', () => tall).replace('<!--start-picture-wide-->', () => wide);
}

/** Style sheets in the head hold back the FIRST paint; at the end of the body they only hold back the scripts, which is what the title needs. */
export function stylesAfterPicture(html: string): string {
  const sheets = html.match(/[ \t]*<link rel="stylesheet"[^>]*>\r?\n?/g) ?? [];
  let out = html;
  for (const s of sheets) out = out.replace(s, '');
  return out.replace('</body>', () => `${sheets.join('')}</body>`);
}
