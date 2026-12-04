import {chromium,ARGS,open,toTavern} from './_t4d3_lib2.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,shot,log,txt,tapB,touch}=a;
await toTavern(a,W);
const cx=W/2,cy=H/2;
for(let k=0;k<2;k++){
await touch('touchStart',[{x:cx-120,y:cy,id:1},{x:cx+120,y:cy,id:2}]);
for(let i=1;i<=10;i++){await touch('touchMove',[{x:cx-120+i*10,y:cy,id:1},{x:cx+120-i*10,y:cy,id:2}]);await page.waitForTimeout(30);}
await touch('touchEnd',[]);await page.waitForTimeout(600);}
await shot('i01-zoomout');
console.log(log);await b.close();
