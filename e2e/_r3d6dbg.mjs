import { boot } from './_r3d6lib.mjs';
const t = await boot('d');
const r = await t.page.evaluate(() => { const g = window.__ph3d; return { st: Object.keys(g.stage), cam: !!g.stage.camera, me: Object.keys(g.me).slice(0,15), view: Object.keys(g.view).slice(0,10) }; });
console.log(JSON.stringify(r));
await t.browser.close();
