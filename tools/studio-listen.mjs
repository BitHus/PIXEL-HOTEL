import { build } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Run locally with node tools/studio-listen.mjs. No game state, server, or external assets.
const root = fileURLToPath(new URL('../', import.meta.url));
const entry = fileURLToPath(new URL('./inn-audio.mjs', import.meta.url));
const result = await build({
  configFile: false, root, logLevel: 'warn',
  build: { write: false, lib: { entry, name: 'listen', formats: ['iife'] } },
});
const script = (Array.isArray(result) ? result[0] : result).output.find(o => o.type === 'chunk' && o.isEntry).code;
const out = new URL('out/Herberg-luisteren.html', import.meta.url);
await mkdir(new URL('./out/', import.meta.url), {recursive:true});
await writeFile(out, `<!doctype html>
<html lang="nl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>PocketBarrel · De herberg</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#15192e;color:#ffe8bd;display:grid;place-items:center;min-height:100svh;font:16px/1.45 system-ui}
main{width:min(100%,36rem);padding:clamp(16px,5vw,36px)}h1{font-size:clamp(26px,6vw,36px);line-height:1.15;margin:8px 0}
p{margin:12px 0 18px}strong{color:#ffb84c}section{display:grid;grid-template-columns:1fr 1fr;gap:8px}
button,select{background:#282f4c;color:inherit;border:1px solid #525b7b;border-radius:10px;font:inherit;min-height:48px;padding:8px}
button{font-weight:bold;cursor:pointer}button:disabled{opacity:.5;cursor:default}button[aria-pressed=true]{background:#ffb84c;color:#271c23;border-color:#ffe8bd}
label{display:grid;grid-template-columns:36% 1fr;align-items:center;margin:10px 0}input{min-width:0;accent-color:#ffb84c;height:36px}
#status{border-left:3px solid #ffb84c;padding-left:12px;min-height:3em}footer{margin-top:16px;font-size:14px;color:#c5c6cf}
</style>
<main><strong>PocketBarrel · Luisterproef</strong>
<h1>Hoe klinkt de herberg?</h1>
<p>Begin met een lege zaal en voeg gasten toe. Luister bij vijf gasten ook naar het antwoord van de viool na de eerste vier maten.</p>
<section>
<button data-guests="0" data-description="De basismelodie en het haardvuur.">Lege zaal</button>
<button data-guests="1" data-description="De luit speelt mee. Het geroezemoes begint.">1 gast</button>
<button data-guests="3" data-description="De tamboerijn valt na de openingsmaten in.">3 gasten</button>
<button data-guests="5" data-description="De tweede viool antwoordt om de vier maten.">5 gasten</button>
</section>
<p id="status" role="status"></p>
<label>Luisterplek<select id="zone"><option value="hall">Gelagkamer</option><option value="kitchen">Keuken</option><option value="brewhouse">Brouwerij</option></select></label>
<label>Muziek<input id="music" type="range" min="0" max="100"></label>
<label>Omgeving<input id="room" type="range" min="0" max="100"></label>
<section><button id="cheer">Gejuich</button><button id="stop">Stop</button></section>
<footer>De proef gebruikt de muziek, omgevingslus en het gejuich uit het spel. Gejuich is een los effect. De proef stopt na een minuut of zodra je het tabblad verlaat.</footer>
</main><script>${script.replaceAll('</script', '<\\/script')}</script></html>`);
console.log(fileURLToPath(out));
