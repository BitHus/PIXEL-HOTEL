// ACTION ICONS in the quiet painted style (ui 24 Dec). Our own drawings, one SVG each on a 128 x 128 grid: warm outline, soft top-left
// light, two-tone body. Only buttons: items and shop goods keep their pixel icons, the gem keeps its own bake.
const K = '#3b1c14';
const G = (id, a, b, c = null) => `<linearGradient id="${id}" x1="0" y1="0" x2=".55" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="${c ? 0.5 : 1}" stop-color="${b}"/>${c ? `<stop offset="1" stop-color="${c}"/>` : ''}</linearGradient>`;
const S = (w = 6) => `stroke="${K}" stroke-width="${(w * 0.65).toFixed(1)}" stroke-linejoin="round" stroke-linecap="round"`;
const p = (d, fill, w = 6) => `<path d="${d}" fill="${fill}" ${S(w)}/>`;
const shine = (d, w = 5, o = 0.5) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const line = (d, c, w = 5) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128"><defs>${G('wood', '#c98a4e', '#9a5a33', '#6f3c24')}${G('gold', '#ffe07a', '#f5ad33', '#c97a1c')}${G('steel', '#eef3f7', '#a9b5c3', '#6d7889')}${G('paper', '#fff3d2', '#f0d39c', '#d9ad70')}${G('red', '#f0645a', '#c93a3a', '#8d2230')}${G('leather', '#b4683c', '#85452a', '#5b2c1f')}${G('green', '#a6d95a', '#5da03a', '#33702f')}</defs>${body}</svg>`;
const gear = (cx, cy, r, n = 8) => {
  let d = '';
  const at = (rr, ang) => `${(cx + rr * Math.cos(ang)).toFixed(1)} ${(cy + rr * Math.sin(ang)).toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const t = Math.PI / n;
    d += `${i ? 'L' : 'M'}${at(r * 0.76, a - t * 0.62)}L${at(r, a - t * 0.42)}L${at(r, a + t * 0.42)}L${at(r * 0.76, a + t * 0.62)}`;
  }
  return `${d}Z`;
};
export const ICONS = {
  bag: wrap(`${p('M44 34q0-22 20-22t20 22', 'none', 8)}${p('M30 44q4-18 34-18t34 18l6 58q0 12-12 12H36q-12 0-12-12Z', 'url(#leather)')}${p('M18 70q0-8 8-8h4v36h-4q-8 0-8-8ZM110 70q0-8-8-8h-4v36h4q8 0 8-8Z', 'url(#leather)', 5)}${p('M28 42q6-16 36-16t36 16l2 22q-14 12-38 12T26 64Z', '#a85d35')}${shine('M38 40q8-7 24-7', 5, 0.4)}${p('M57 60h14v28H57Z', 'url(#gold)', 5)}${line('M64 70v9', K, 4)}`),
  settings: wrap(`<path d="${gear(64, 64, 55)}" fill="url(#steel)" ${S()}/><circle cx="64" cy="64" r="19" fill="#4b2a22" ${S()}/>${shine('M35 48q8-14 22-18', 6, 0.8)}`),
  chat: wrap(`${p('M24 16h80q14 0 14 14v46q0 14-14 14H62l-26 24 2-24H24Q10 90 10 76V30q0-14 14-14Z', 'url(#paper)')}${shine('M26 25h60', 5, 0.8)}<g fill="${K}"><circle cx="40" cy="54" r="7"/><circle cx="64" cy="54" r="7"/><circle cx="88" cy="54" r="7"/></g>`),
  map: wrap(`${p('M12 28 42 16l44 12 30-12v84l-30 12-44-12-30 12Z', 'url(#paper)')}${line('M42 18v80M86 30v80', '#c9955c', 4)}${line('M24 86q14-22 28-14t24-10', '#9a5a33', 5)}${line('M86 40l16 16M102 40 86 56', '#c93a3a', 8)}`),
  help: wrap(`<circle cx="64" cy="64" r="52" fill="url(#gold)" ${S()}/><circle cx="64" cy="64" r="39" fill="url(#leather)" ${S(4)}/><path d="M50 52q0-14 14-14t14 13q0 8-8 12-6 3-6 10" fill="none" stroke="#fff3d2" stroke-width="10" stroke-linecap="round"/><circle cx="64" cy="89" r="6.500" fill="#fff3d2"/>`),
  hat: wrap(`<ellipse cx="64" cy="88" rx="56" ry="20" fill="url(#leather)" ${S()}/>${p('M32 86q2-50 16-58 8 8 16 8t16-8q14 8 16 58-32 14-64 0Z', 'url(#leather)')}${p('M31 74q32 14 66 0l1 14q-34 14-68 0Z', 'url(#red)', 4)}${shine('M44 42q4-8 8-8', 5, 0.4)}`),
  sort: wrap(`${p('M38 112V52H20L46 16l26 36H54v60Z', 'url(#green)')}${p('M74 16v60H56l26 36 26-36H90V16Z', 'url(#gold)')}`),
  catalog: wrap(`${p('M14 48h100v58q0 8-8 8H22q-8 0-8-8Z', 'url(#wood)')}${p('M26 66h34v26H26Z', '#ffd45c', 5)}${p('M74 66h28v48H74Z', '#6f3c24', 5)}${p('M18 14h92l10 32q-2 14-12 14t-11-11q-1 11-11 11T75 49q-1 11-11 11T53 49Q52 60 42 60T31 49Q30 60 20 60 10 60 8 46Z', 'url(#red)')}<path d="M37 17h16v32q-1 9-11 9T31 49ZM75 17h16l6 32q-1 9-11 9T75 49Z" fill="#fff0cf"/>${line('M53 18v30M75 18v30M37 18l-6 30M91 18l6 30', K, 4)}`),
};
export const CLOSE = wrap(`<circle cx="64" cy="64" r="55" fill="url(#gold)" ${S(5)}/><circle cx="64" cy="64" r="44" fill="url(#red)" ${S(4)}/><path d="M48 48l32 32M80 48 48 80" stroke="${K}" stroke-width="20" stroke-linecap="round"/><path d="M48 48l32 32M80 48 48 80" stroke="#fff3d2" stroke-width="11" stroke-linecap="round"/>`);
