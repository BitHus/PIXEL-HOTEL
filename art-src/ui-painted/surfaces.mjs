// WOOD, BRASS AND LEATHER (ui 24 Dec): the one panel frame (9-slice), the plank header, the leather inside, and the phone title's night sky.
const K = '#2a120c';
/** The frame, 96 x 96 css px, corners 28: oak rim 12, a brass inner line, a riveted iron plate on each corner (neutral sheet). The middle stays clear. */
const OAK = { wood: '#7c4430', lit: '#c08259', deep: '#3d1a10', line: '#b97d34', metal: ['#c9cfd5', '#8b939c', '#585f69'], shine: '#f4f7f9', rivet: ['#3f454e', '#e9edf0'] };
const BRASS = { metal: ['#f6d884', '#c9973a', '#8a5a1c'], shine: '#fff2c4', rivet: ['#6b4212', '#ffeeb4'] };
const frame = ({ wood, lit, deep, line, metal, shine, rivet }) => {
  const plate = `<path d="M2.500 9Q2.500 2.500 9 2.500H25.500V13.500H17Q13.500 13.500 13.500 17V25.500H2.500Z" fill="url(#b)" stroke="${K}" stroke-width="1.600" stroke-linejoin="round"/>
    <path d="M4.800 23V9.500Q4.800 4.800 9.500 4.800H23" fill="none" stroke="${shine}" stroke-opacity=".75" stroke-width="1.100"/>
    <circle cx="8.600" cy="8.600" r="2.300" fill="${rivet[0]}"/><circle cx="8.100" cy="8.100" r="1.300" fill="${rivet[1]}"/><circle cx="21" cy="8" r="1.500" fill="${rivet[0]}"/><circle cx="8" cy="21" r="1.500" fill="${rivet[0]}"/>`;
  const at = ['translate(0 0)', 'translate(96 0) scale(-1 1)', 'translate(0 96) scale(1 -1)', 'translate(96 96) scale(-1 -1)'];
  const grain = (id, f, seed) => `<filter id="${id}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="${f}" numOctaves="3" seed="${seed}"/><feColorMatrix values="0 0 0 0 .12  0 0 0 0 .04  0 0 0 0 .02  2.200 0 0 0 -.850"/></filter>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="288" height="288"><defs>
  <linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${metal[0]}"/><stop offset=".5" stop-color="${metal[1]}"/><stop offset="1" stop-color="${metal[2]}"/></linearGradient>${grain('h', '.006 .55', 4)}${grain('v', '.55 .006', 7)}
  <clipPath id="ring"><path clip-rule="evenodd" d="M9 1.500H87Q94.500 1.500 94.500 9V87Q94.500 94.500 87 94.500H9Q1.500 94.500 1.500 87V9Q1.500 1.500 9 1.500ZM15 12Q12 12 12 15V81Q12 84 15 84H81Q84 84 84 81V15Q84 12 81 12Z"/></clipPath></defs>
  <g clip-path="url(#ring)"><rect width="96" height="96" fill="${wood}"/>
    <rect width="96" height="13" filter="url(#h)" opacity=".7"/><rect y="83" width="96" height="13" filter="url(#h)" opacity=".7"/><rect width="13" height="96" filter="url(#v)" opacity=".7"/><rect x="83" width="13" height="96" filter="url(#v)" opacity=".7"/>
    <path d="M0 3.400H96M3.400 0V96" stroke="${lit}" stroke-width="1.800" opacity=".75"/><path d="M0 92H96M92 0V96" stroke="${deep}" stroke-width="3" opacity=".55"/><path d="M0 9.500H96M9.500 0V96" stroke="${deep}" stroke-width="2" opacity=".45"/></g>
  <rect x="1.500" y="1.500" width="93" height="93" rx="8" fill="none" stroke="${K}" stroke-width="1.800"/>
  <rect x="12.200" y="12.200" width="71.600" height="71.600" rx="3.500" fill="none" stroke="${K}" stroke-width="2.200"/><rect x="11.800" y="11.800" width="72.400" height="72.400" rx="4" fill="none" stroke="${line}" stroke-width="1"/>
  ${at.map((t) => `<g transform="${t}">${plate}</g>`).join('')}</svg>`;
};
export const FRAME = frame(OAK);
/** The same frame in the material of its activity (sheet ui-screens / activity-ui): the grey jetty with brass, black stove iron, the red
 *  quest board, and the gilded chest of a legendary find. */
export const FRAME_JETTY = frame({ ...BRASS, wood: '#7d7f80', lit: '#c3c6c4', deep: '#35383c', line: '#b97d34' });
/** The fishing panel (25 Dec, sheet vissen-spel-a3): dark oak with brass corners. */
export const FRAME_FISH = frame({ ...BRASS, wood: '#5d3526', lit: '#a56f4c', deep: '#2c120b', line: '#b9934a', metal: ['#e6d3a0', '#b59a5c', '#75602f'] });
export const FRAME_IRON = frame({ ...BRASS, wood: '#4a4a50', lit: '#8d8f98', deep: '#17171b', line: '#8a5a1c' });
export const FRAME_BOARD = frame({ ...BRASS, wood: '#8a3228', lit: '#cf7a5c', deep: '#3a0f0c', line: '#d9a24a' });
export const FRAME_GILT = frame({ ...BRASS, wood: '#d39a35', lit: '#ffe39a', deep: '#7a4a10', line: '#fff0b8' });

/** Oak planks, seamless: 192 x 96 css px, three boards. */
export const PLANKS = (() => {
  const board = (y, c, seed, cut) => `<filter id="g${seed}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".010417 .220" numOctaves="4" seed="${seed}" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .03  0 0 0 0 .02  2.600 0 0 0 -1"/></filter>
    <rect y="${y}" width="192" height="32" fill="${c}"/><rect y="${y}" width="192" height="32" filter="url(#g${seed})" opacity=".7"/>
    <rect y="${y}" width="192" height="1.500" fill="#e0a26a" opacity=".3"/><rect y="${y + 30}" width="192" height="2" fill="#1d0b07" opacity=".7"/>
    <rect x="${cut}" y="${y}" width="1.600" height="31" fill="#1d0b07" opacity=".6"/><circle cx="${cut - 5}" cy="${y + 7}" r="1.500" fill="#1d0b07" opacity=".6"/><circle cx="${cut + 7}" cy="${y + 24}" r="1.500" fill="#1d0b07" opacity=".6"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 96" width="384" height="192">${board(0, '#653623', 3, 52)}${board(32, '#5d301e', 11, 140)}${board(64, '#6a3a26', 19, 92)}</svg>`;
})();

/** Leather: a dark quiet grain, seamless 128 x 128 css px (text sits on it). */
export const LEATHER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="256" height="256"><filter id="l" x="0" y="0" width="1" height="1"><feTurbulence type="turbulence" baseFrequency=".09375" numOctaves="4" seed="8" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .05  0 0 0 0 .01  0 0 0 0 .01  1.200 0 0 0 -.120"/></filter><rect width="128" height="128" fill="#432a28"/><rect width="128" height="128" filter="url(#l)" opacity=".45"/></svg>`;

/** The phone title's backdrop behind the 3D stage: the same night, with a warm horizon and quiet hill and castle shapes. */
export const NIGHT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 780" width="720" height="1560"><defs>
  <linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141a33"/><stop offset=".300" stop-color="#1e2650"/><stop offset=".480" stop-color="#40376a"/><stop offset=".600" stop-color="#7a4b66"/><stop offset=".680" stop-color="#a8644f"/></linearGradient>
  <radialGradient id="m"><stop offset="0" stop-color="#ffeec0" stop-opacity=".450"/><stop offset="1" stop-color="#ffeec0" stop-opacity="0"/></radialGradient>
  <linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1a35"/><stop offset="1" stop-color="#10122a"/></linearGradient></defs>
  <rect width="360" height="780" fill="url(#s)"/><circle cx="304" cy="66" r="58" fill="url(#m)"/><circle cx="304" cy="66" r="15" fill="#ffeec0"/>
  <path d="M0 500 44 440l34 30 50-74 40 62 34-26 44 52 40-68 48 62 26-28v200H0Z" fill="#37305f"/>
  <path d="M0 530q70-44 150-18t210-24v200H0Z" fill="#2a2650"/><path d="M34 512v-42h8v-7l6-10 6 10v7h6v-13h7v-9l8-13 8 13v9h7v13h7v-5l6-10 6 10v48Z" fill="#2a2650"/>
  <g fill="#feae34"><rect x="46" y="478" width="3" height="6"/><rect x="73" y="464" width="3" height="6"/><rect x="101" y="482" width="3" height="6"/></g>
  <path d="M0 570q90-40 190-16t170-12v240H0Z" fill="url(#f)"/></svg>`;

/** A small iron lantern on a bracket (22 x 44 css px): it hangs on the top corners of a buying card. Its light stays inside the glass. */
export const LANTERN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 44" width="66" height="132"><defs>
  <linearGradient id="i" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a828c"/><stop offset=".5" stop-color="#4b525c"/><stop offset="1" stop-color="#2d323a"/></linearGradient>
  <linearGradient id="l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7e3a6"/><stop offset=".6" stop-color="#f2bf55"/><stop offset="1" stop-color="#c9812c"/></linearGradient></defs>
  <g stroke="${K}" stroke-width="1.400" stroke-linejoin="round">
    <path d="M9.500 1.500h3v7.500h-3Z" fill="url(#i)"/><circle cx="11" cy="11" r="2.600" fill="none"/><circle cx="11" cy="11" r="2.600" fill="none" stroke="#7a828c" stroke-width="1"/>
    <path d="M7 16.500 9 13.500h4l2 3 3.500 4h-15Z" fill="url(#i)"/><path d="M4.500 20.500h13l-1.500 15H6Z" fill="url(#l)"/>
    <path d="M4 35.500h14v3.500H4Z" fill="url(#i)"/><path d="M8.500 39h5v2.500h-5Z" fill="url(#i)"/></g>
  <path d="M8.400 21v14M13.600 21v14" stroke="#363c45" stroke-width="1.300"/><path d="M11 24q2.600 3.600 0 7-2.600-3.400 0-7Z" fill="#fff6da"/><path d="M8 17.500l1.600-2.500" stroke="#c9cfd5" stroke-width="1"/></svg>`;
