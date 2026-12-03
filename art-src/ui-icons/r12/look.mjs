// ICONS R12 working look: shipped icon | model bake (128 -> 96) per id, labelled. Usage: node art-src/ui-icons/r12/look.mjs out.png id,id,...
import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process';
const [dest, ids] = process.argv.slice(2);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'r12l-'));
const S = 96;
const cell = (src) => (src && fs.existsSync(src) ? ['(', src, '-background', 'none', '-gravity', 'center', '-filter', 'point', '-resize', `${S}x${S}`, '-extent', `${S}x${S}`, ')'] : ['(', '-size', `${S}x${S}`, 'xc:none', ')']);
const args = [];
ids.split(',').forEach((id, i) => {
  const out = path.join(tmp, `p${i}.png`);
  execFileSync('magick', [...cell(`client/src/assets/sprites/icons/${id}.png`), ...cell(`art-src/ui-icons/charms-r1/review__${id}-32.png`), ...cell(`art-src/ui-icons/charms-r1/review__${id}-128.png`), '+append', '-background', '#3e2731', '-alpha', 'remove', '-alpha', 'off', out]);
  args.push('-label', id, out);
});
execFileSync('magick', ['montage', ...args, '-tile', '4x', '-geometry', '+3+3', '-background', '#262b44', '-fill', 'white', '-pointsize', '12', dest]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(dest);
