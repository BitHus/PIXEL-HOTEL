import {chromium,ARGS,open,newGame} from './_tm4_lib.mjs';
const b=await chromium.launch(ARGS); const a=await open(b,320,640); const {page,tapB}=a;
await newGame(page); await tapB('^Worlds'); await page.waitForTimeout(1500);
await page.evaluate(()=>[...document.querySelectorAll('.tw-travel')].find(b=>b.getBoundingClientRect().width>0)?.click());
await page.waitForTimeout(1500);
console.log(await page.evaluate(()=>[...document.querySelectorAll('.travel-map .tm-label')].map(e=>e.textContent+' ow'+e.offsetWidth+' sw'+e.scrollWidth+' mw'+e.style.maxWidth+' L'+e.style.left+' cs'+getComputedStyle(e).maxWidth).join('\n')));
await b.close();
