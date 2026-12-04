import { start } from './_t3e_lib.mjs';
const [,, key, W, H, q] = process.argv;
const t = await start(key,+W,+H,q); const {page,shot,tap,log}=t;
await shot('01-tavern');
console.log(await page.evaluate(()=>{const p=window.__ph3d; return Object.keys(p).join(',')+' | api: '+Object.getOwnPropertyNames(Object.getPrototypeOf(p.api)).slice(0,400).join(',')}));
console.log('LOG',log.join('\n')); await t.b.close();
