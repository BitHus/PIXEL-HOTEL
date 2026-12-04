import {chromium,ARGS,open,maker} from './_t4n_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(5000);
await maker(page); await page.waitForTimeout(8000);
await touch('touchStart',[{x:W*0.5,y:H*0.55,id:1}]);await page.waitForTimeout(80);await touch('touchEnd',[]);await page.waitForTimeout(2500);
await page.locator('button[aria-label="Worlds: travel"]').tap(); await page.waitForTimeout(800);
await page.getByText('Your tavern',{exact:true}).last().tap(); await page.waitForTimeout(5000); await shot('f01-tavern');
console.log('cur',await page.evaluate(()=>JSON.stringify(window.__ph3d.places.current)));
const gp=()=>page.evaluate(()=>{const r=document.querySelector('.guide-ring').getBoundingClientRect();return [getComputedStyle(document.querySelector('.guide-pointer')).opacity,Math.round(r.x),Math.round(r.y)]});
console.log('ptr in tavern',await gp());
// save + reload: existing save opens where it was
const save=await page.evaluate(()=>localStorage.getItem('ph3d:pixel-hotel.save.v53'));
console.log('save',!!save, save && JSON.parse(save).state.currentRoomId);
await page.reload(); await page.waitForTimeout(8000); await shot('f02-reload');
console.log('cur2',await page.evaluate(()=>JSON.stringify(window.__ph3d.places.current)));
console.log('log',log); await b.close();
