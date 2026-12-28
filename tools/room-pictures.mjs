// Run from the workspace with the client Vite server on port 5376.
// node tools/room-pictures.mjs bake | node tools/room-pictures.mjs check [output-directory]
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const bake = process.argv[2] !== 'check';
const out = process.argv[3] ?? 'codex-wachtrij/proef';
const browser = await chromium.launch({headless:true,args:['--disable-gpu']});
try {
for (const width of bake ? [640] : [360,1280]) {
 const page = await browser.newPage({viewport:{width,height:width===360?780:bake?400:800},hasTouch:width===360,isMobile:width===360});
 page.on('pageerror', e=>console.error(e.message));
 await page.addInitScript(()=>localStorage.setItem('ph3d:updateLettersOff','1'));
 if (!bake) await page.route(/\/onlineLinks\.ts(\?.*)?$/,async route=>{
   const response=await route.fetch();
   await route.fulfill({response,body:(await response.text())+'\nwindow.mockLinks=setOnlineLinks;'});
 });
 await page.goto('http://localhost:5376/three.html?notitle&e2e&chat&stage=0&hour=15',{waitUntil:'domcontentloaded'});
 const wait = ms=>page.waitForTimeout(ms);
 const hit = async sel=>width===360?page.locator(sel).first().tap():page.locator(sel).first().click();
 page.on('response', r=>{if(r.status()>=400) console.log(r.status(),r.url())});
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))});
 await page.waitForFunction(()=>window.__ph3d || document.querySelector('input[type=text],input:not([type])')?.offsetWidth, null,{timeout:90000});
 const nm=page.locator('input[type=text]:visible,input:not([type]):visible').first();
 if(await nm.count()) await nm.fill('Tess');
 for(const label of ['Next: your room','Open my tavern']){
 const b=page.getByText(label,{exact:true}).first();
 if(await b.isVisible()) await b.click();
 await wait(900);
 }
 console.log((await page.locator('body').innerText()).slice(0,250));
 await page.waitForFunction(()=>window.__ph3d!=null,null,{timeout:60000});
 await wait(1500);
 await page.evaluate(()=>window.__ph3d.panels.show('travel'));
 await wait(500);
 await page.locator('.tm-row:has-text("Grand Hotel")').first().dispatchEvent('click');
 await wait(2700);
 const shot=async label=>page.screenshot({path:out+'/hotel-'+width+'-'+label+'.png'});
 console.log(await page.evaluate(()=>window.__ph3d.view.room.id));
 await page.waitForFunction(()=>!window.__ph3d.places.switching);
 if (bake) {
   const results = {};
   async function capture(id) {
     const data = await page.evaluate(async id=>{
       const {stage,rig,view,me}=window.__ph3d;
       const c=document.createElement('canvas');
       c.width=320; c.height=200;
       const ctx=c.getContext('2d');
       if(id==='player'){
         const {mapArtCanvas}=await import('/src/three/game/mapArt.ts');
         const hotel=mapArtCanvas('hotel');
         ctx.imageSmoothingEnabled=false;
         ctx.drawImage(hotel,(320-hotel.width*5)/2,(200-hotel.height*5)/2,hotel.width*5,hotel.height*5);
       } else {
         const cam=rig.camera.clone(), {w,h}=view.room;
         const x=w/64,z=h/64;
         const span=(x+z)*1.03+1;
         cam.zoom=1;
         Object.assign(cam,{left:-span*.8,right:span*.8,top:span/2,bottom:-span/2});
         cam.position.set(x+36,42,z+36);
         cam.lookAt(x,.7,z);
         cam.updateProjectionMatrix();
         // Crop at the walls so the winter street and forest do not compete with the interiors.
         const night=stage.night, planes=stage.renderer.clippingPlanes;
         const plane=(dx,dz,constant)=>({normal:cam.position.clone().set(dx,0,dz),constant});
         stage.renderer.clippingPlanes=[plane(1,0,.2),plane(-1,0,2*x+.2),plane(0,1,.2),plane(0,-1,2*z+.2),
           {normal:cam.position.clone().set(0,1,0),constant:.12}];
         const hidden=new Set([me.c.root,me.ring]);
         stage.scene.traverse(o=>{
           if(o.geometry?.type==='RingGeometry') hidden.add(o);
         });
         const restore=[...hidden].filter(o=>o?.visible);
         try {
           stage.setNight(false);
           stage.scene.background.set(0x263344);
           restore.forEach(o=>o.visible=false);
           stage.renderer.render(stage.scene,cam);
           ctx.drawImage(stage.canvas,0,0,320,200);
         } finally {
           restore.forEach(o=>o.visible=true);
           stage.renderer.clippingPlanes=planes;
           stage.setNight(night);
         }
       }
       return c.toDataURL('image/webp',.84).split(',')[1];
     },id);
     results[id]=Buffer.from(data,'base64');
     console.log(id,results[id].length);
   }
   await capture('lobby');
   await capture('player');
   const ids=JSON.parse(readFileSync('shared/data/residentRooms.json','utf8')).map(r=>r.resident);
   for(const id of [...ids,'mine']){
     await page.evaluate(()=>window.dispatchEvent(new Event('travel-rooms')));
     const old=await page.evaluate(()=>window.__ph3d.view.room.id);
     await page.locator('[data-room="'+id+'"]').first().dispatchEvent('click');
     await page.waitForFunction(old=>window.__ph3d.view.room.id!==old && !window.__ph3d.places.switching,old);
     await wait(400);
     await capture(id);
   }
   const dir='client/src/assets/hotel/rooms/';
   mkdirSync(dir,{recursive:true});
   for(const [id,data] of Object.entries(results)) writeFileSync(dir+id+'.webp',data);
 } else {
   await wait(2000);
   await shot('lobby');
   await page.evaluate(()=>document.querySelector('.hud3d-gems .hud3d-pill-n').textContent='1000000');
   await wait(450);
   await shot('million');
   console.log(await page.locator('.ch3d-handle').evaluate(e=>[e.className,e.hidden,e.getBoundingClientRect().toJSON()]));
   await hit('.ch3d-handle');
   await page.waitForFunction(()=>window.__ph3d.chatDrawer.isOpen,null,{timeout:4000});
   await wait(350);
   await shot('chat');
   await page.keyboard.press('Escape');
   await wait(400);
   await hit('.hud3d-place');
   await wait(550);
   await shot('rooms');
   await hit('[data-room=jory_nettle]');
   await page.waitForFunction(()=>window.__ph3d.view.room.id < -1 && !window.__ph3d.places.switching);
   await shot('resident');
   await hit('.hud3d-place');
   await hit('[data-room=mine]');
   await page.waitForFunction(()=>window.__ph3d.places.keyNow()==='hotel' && !window.__ph3d.places.switching);
   await hit('.hud3d-place');
   await page.evaluate(()=>{
     const {view,me}=window.__ph3d;
     window.__ph3d.rig.faceYaw(Math.PI*1.25);
     window.suiteFixture=[view.room,view.items,{...me.pos}];
     if(localStorage.getItem('ph3d:hotelPicture:v2')) throw Error('Captured on entry');
   });
   await wait(450);
   await page.evaluate(()=>{
     const renderer=window.__ph3d.stage.renderer;
     const render=renderer.render.bind(renderer);
     renderer.render=(...args)=>{
       if(renderer.getScissorTest()) window.photoStart=performance.now();
       return render(...args);
     };
     const setItem=Storage.prototype.setItem;
     Storage.prototype.setItem=function(key,value){
       if(key==='ph3d:hotelPicture:v2') window.photoMs=performance.now()-window.photoStart;
       return setItem.call(this,key,value);
     };
   });
   const cpu=width===360 ? await page.context().newCDPSession(page) : null;
   await cpu?.send('Emulation.setCPUThrottlingRate',{rate:4});
   await hit('[data-room=lobby]');
   await page.waitForFunction(()=>window.__ph3d.view.room.id===-1 && !window.__ph3d.places.switching);
   await cpu?.send('Emulation.setCPUThrottlingRate',{rate:1});
   assert.ok(await page.evaluate(()=>localStorage.getItem('ph3d:hotelPicture:v2')?.startsWith('data:image/webp')));
   await hit('.hud3d-place');
   console.log(width,'capture ms',await page.evaluate(()=>window.photoMs));
   await page.locator('[data-room=mine] img').evaluate(img=>img.decode());
   await shot('half-turn');
   writeFileSync(out+'/hotel-'+width+'-photo.webp',Buffer.from(await page.evaluate(()=>localStorage.getItem('ph3d:hotelPicture:v2').split(',')[1]),'base64'));
   for(const count of [0,1,20]){
     await page.evaluate(async count=>{
       const setOnlineLinks=window.mockLinks;
       const rows=Array.from({length:count},(_,i)=>({name:i?'Guest '+i:'Mila',inside:i%13}));
       window.calls=[];
       setOnlineLinks({
         roomDoors:()=>({member:true,available:true,rows,stale:false,again:'Mila'}),
         visitDoor:async (name,fail)=>{window.calls.push(name);await new Promise(r=>window.finishVisit=r);fail('Door closed.');return false;}
       });
       window.dispatchEvent(new Event('rooms-refresh'));
     },count);
     await wait(350);
     assert.equal(await page.locator('[data-room=player]').count(),count);
     await shot('players-'+count);
     if(count){
       const preserved=await page.evaluate(()=>{
         const b=document.querySelector('[data-room=player]:enabled');
         b.focus();
         window.dispatchEvent(new Event('rooms-refresh'));
         return document.activeElement===b;
       });
       assert.ok(preserved);
     }
   }
   assert.equal(await page.locator('[data-room=player]:disabled').count(),1);
   const input=page.locator('.hotel-search');
   await input.fill('mila');
   assert.deepEqual(await page.evaluate(()=>window.calls),[]);
   await input.press('Enter');
   await input.press('Enter');
   assert.deepEqual(await page.evaluate(()=>window.calls),['Mila']);
   await page.evaluate(()=>window.finishVisit());
   await page.getByText('Door closed.',{exact:true}).waitFor();
   assert.deepEqual(await page.evaluate(()=>window.calls),['Mila']);
   await input.fill('Jory');
   assert.equal(await page.locator('[data-room=jory_nettle]').count(),1);
   await page.evaluate(()=>window.__ph3d.places.goPlace('realm'));
   await page.waitForFunction(()=>window.__ph3d.realm.active && !window.__ph3d.places.switching);
   await page.evaluate(()=>{
     window.mockLinks({
       roomDoors:()=>({member:true,available:false,rows:[],stale:false,again:null}),
       visitDoor:async name=>{
         const {places}=window.__ph3d;
         return places.showVisit(...window.suiteFixture,()=>{ window.leftLand = name==='Mila' && !places.away(); });
       }
     });
   });
   await hit('.gm3d-btn');
   await hit('.gm3d-tile:has-text("Rooms")');
   await input.fill('Mila');
   await input.press('Enter');
   await page.waitForFunction(()=>window.leftLand && !window.__ph3d.places.switching);
   console.log(width,'passed including land');
 }
 await page.context().close();
}
} finally { await browser.close(); }
