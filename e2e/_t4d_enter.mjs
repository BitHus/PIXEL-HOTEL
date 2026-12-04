export async function enter(page,touch,W,H){
 const drag=async(x0,y0,x1,y1,ms)=>{await touch('touchStart',[{x:x0,y:y0,id:1}]);for(let i=1;i<=10;i++){await touch('touchMove',[{x:x0+(x1-x0)*i/10,y:y0+(y1-y0)*i/10,id:1}]);await page.waitForTimeout(ms/10);}await touch('touchEnd',[]);};
 await drag(80,H*0.82,160,H*0.71,2000); await page.waitForTimeout(2500);
 await page.touchscreen.tap(Math.min(396,W-16),338*H/915); await page.waitForTimeout(7000);
}
