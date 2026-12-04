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
const seq=[[60,0],[0,60],[60,0],[0,-60],[-60,0],[0,60],[60,0],[0,60]];
let k=0;
for(const [dx,dy] of seq){
 await touch('touchStart',[{x:100,y:700,id:1}]);
 for(let i=1;i<=8;i++){await touch('touchMove',[{x:100+dx*i/8,y:700+dy*i/8,id:1}]);await page.waitForTimeout(250);}
 await touch('touchEnd',[]);
 const t=await txt(200); 
 await page.touchscreen.tap(294,765); await page.waitForTimeout(120); await shot('gg'+(k++)); 
 const st=await page.evaluate(()=>document.body.innerText.match(/(\d+) \/ 30/)?.[0]);console.log(k,st,/No enemy/.test(t)?'noenemy':'ENEMY?');
}
await tapB('Abandon'); await page.waitForTimeout(1000); await shot('gg-ab1'); console.log(await txt(400)); await page.evaluate(()=>{const e=[...document.querySelectorAll('button')].filter(b=>/Give up|Abandon|Yes|Leave/i.test(b.innerText)&&b.getBoundingClientRect().width>0);e.length&&e[e.length-1].click()}); await page.waitForTimeout(2500); await shot('gg-ab2'); console.log(await txt(500)); console.log(log);await b.close();
