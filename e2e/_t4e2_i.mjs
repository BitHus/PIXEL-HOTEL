import {chromium,ARGS,open,newGame} from './_t4e2_lib.mjs';
const b=await chromium.launch(ARGS);
for(const [W,H] of [[360,780]]){
 let a=await open(b,W,H); await newGame(a.page,'?e2e&controls=thumbs');
 const raw=await a.page.evaluate(()=>localStorage.getItem('ph3d:pixel-hotel.save.v53')); const j=JSON.parse(raw); j.state.player.level=12; j.state.player.xp=99999; await a.ctx.close();
 const seed=JSON.stringify(j);
 for(const mode of ['mine','skills','workshop']){
 a=await open(b,W,H,seed); const {page,shot,log}=a;
 await page.goto('https://pocketbarrel.com/?e2e&controls=thumbs'); await page.waitForTimeout(7000);
 for(const t of ['Continue','Thanks']){const l=page.locator(`button:visible:has-text("${t}")`).first(); if(await l.count()){await l.tap().catch(()=>{}); await page.waitForTimeout(1200);}}
 if(mode==='mine'){
  console.log('mine hooks',await page.evaluate(()=>Object.keys(window.__ph3d.mine||{})));
  await page.evaluate(()=>{void window.__ph3d.mine.askEnter?.();}); await page.waitForTimeout(1500); await shot('i-mine-ask');
  console.log('buttons',await page.evaluate(()=>[...document.querySelectorAll('button')].filter(e=>e.getBoundingClientRect().width).map(e=>e.innerText.trim()).filter(Boolean).join('|')));
  await page.getByRole('button',{name:/Enter|Go down|Mine/}).first().click().catch(()=>console.log('no enter')); await page.waitForTimeout(4000); await shot('i-mine');
 } else {
  await page.getByRole('button',{name:'Menu (M)'}).tap(); await page.waitForTimeout(600); await shot('i-menu');
  console.log('menu btns',await page.evaluate(()=>[...document.querySelectorAll('button')].filter(e=>e.getBoundingClientRect().width&&e.getBoundingClientRect().y>40).map(e=>e.innerText.trim()).filter(Boolean).join('|')));
  const n=mode==='skills'?'Skills':'Workshop'; const sk=page.getByText(n,{exact:true}).first(); console.log(n,await sk.count());
  if(await sk.count()){await sk.tap(); await page.waitForTimeout(1200); await shot('i-'+mode);
   if(mode==='skills'){ const tabs=page.locator('.panel-tabs button, [class*=tab-btn]'); console.log('tabs',await tabs.count()); }
   if(mode==='workshop'){ const p=page.getByText('Potions',{exact:true}).first(); if(await p.count()){await p.tap(); await page.waitForTimeout(800); await shot('i-potions');} }
  }
 }
 console.log(mode,'log',log); await a.ctx.close();
 }
}
await b.close();
