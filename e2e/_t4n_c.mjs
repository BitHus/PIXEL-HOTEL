import {chromium,ARGS,open,maker} from './_t4n_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(8000);
await shot('c01');
const info=()=>page.evaluate(()=>{const r=e=>{const b=e.getBoundingClientRect();return [Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]};return {ring:[...document.querySelectorAll('.guide-ring,.pk-hl')].map(e=>[e.className,r(e),e.parentElement?.className]),hand:[...document.querySelectorAll('.guide-hand')].map(e=>r(e)),chip:[...document.querySelectorAll('[class*=guide]')].map(e=>e.className+' '+r(e)+' '+e.innerText.replace(/\n/g,' ').slice(0,100)).slice(0,8)}});
console.log(JSON.stringify(await info(),null,0));
await touch('touchStart',[{x:W*0.5,y:H*0.55,id:1}]);await page.waitForTimeout(80);await touch('touchEnd',[]);await page.waitForTimeout(3000);
console.log(JSON.stringify(await info()));
await shot('c02');
// open guide card
const gc=page.locator('.guide-chip, [class*=guide-chip], [class*=guideChip]').first(); console.log('gc',await gc.count());
console.log('log',log); await b.close();
