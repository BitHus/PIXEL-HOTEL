export async function pinch(a,W,H,dir,times=1){const {touch,page}=a;const cx=W/2,cy=H/2;
for(let k=0;k<times;k++){
 const s=dir>0?20:120,e=dir>0?120:20;
 await touch('touchStart',[{x:cx-s,y:cy,id:1},{x:cx+s,y:cy,id:2}]);
 for(let i=1;i<=10;i++){const d=s+(e-s)*i/10;await touch('touchMove',[{x:cx-d,y:cy,id:1},{x:cx+d,y:cy,id:2}]);await page.waitForTimeout(30);}
 await touch('touchEnd',[]);await page.waitForTimeout(500);}}
export async function pan(a,W,H,dx,dy){const {touch,page}=a;const cx=W/2,cy=H/2;
 await touch('touchStart',[{x:cx-30,y:cy,id:1},{x:cx+30,y:cy,id:2}]);
 for(let i=1;i<=12;i++){await touch('touchMove',[{x:cx-30+dx*i/12,y:cy+dy*i/12,id:1},{x:cx+30+dx*i/12,y:cy+dy*i/12,id:2}]);await page.waitForTimeout(30);}
 await touch('touchEnd',[]);await page.waitForTimeout(400);}
