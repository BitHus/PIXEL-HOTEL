import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,tapB,touch}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
await maker(page); await page.waitForTimeout(3500);
await tapB('Worlds'); await page.waitForTimeout(2000);
await page.evaluate(()=>{const e=[...document.querySelectorAll('button')].filter(b=>/^Travel map$/.test(b.innerText.trim()));e[e.length-1].click()}); await page.waitForTimeout(1500);
await page.evaluate(()=>{const e=[...document.querySelectorAll('button')].find(b=>/^The crypt/.test(b.innerText.trim())&&b.getBoundingClientRect().x<60);e.click()});
await page.waitForTimeout(2500); await tapB('Enter for'); await page.waitForTimeout(4000);
const dirs=[[0,-60],[60,0],[0,60],[-60,0]];
let n=0;
for(const [dx,dy] of dirs){
 await touch('touchStart',[{x:100,y:700,id:1}]);
 for(let i=1;i<=8;i++){await touch('touchMove',[{x:100+dx*i/8,y:700+dy*i/8,id:1}]);await page.waitForTimeout(150);}
 await shot('ff-walk'+(n++)); await page.waitForTimeout(1500);
 await touch('touchEnd',[]);
 await page.touchscreen.tap(274+20,745+20); await page.waitForTimeout(160); await shot('ff-hit'+n);
}
console.log(await txt(200)); console.log(log);await b.close();
