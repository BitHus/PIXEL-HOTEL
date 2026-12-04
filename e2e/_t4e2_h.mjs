import {chromium,ARGS,open,newGame} from './_t4e2_lib.mjs';
const b=await chromium.launch(ARGS);
for(const [W,H] of [[360,780],[412,915]]){
 let a=await open(b,W,H); await newGame(a.page,'?e2e&controls=thumbs');
 const raw=await a.page.evaluate(()=>localStorage.getItem('ph3d:pixel-hotel.save.v53')); const j=JSON.parse(raw); j.state.player.level=12; j.state.player.xp=99999; await a.ctx.close();
 a=await open(b,W,H,JSON.stringify(j)); const {page,shot,log}=a;
 await page.goto('https://pocketbarrel.com/?e2e&controls=thumbs'); await page.waitForTimeout(7000);
 for(const t of ['Continue','Thanks']){const l=page.locator(`button:visible:has-text("${t}")`).first(); if(await l.count()){await l.tap().catch(()=>{}); await page.waitForTimeout(1200);}}
 await page.evaluate(()=>{void window.__ph3d.crypt.askEnter();}); await page.waitForTimeout(1200);
 await page.getByRole('button',{name:'Enter'}).click().catch(()=>console.log('no Enter')); await page.waitForTimeout(3500);
 await shot('h-crypt');
 console.log(W,'crypt hud',await page.evaluate(()=>[...document.querySelectorAll('[class*=run],[class*=toast],.hud3d-title')].filter(e=>e.getBoundingClientRect().width).slice(0,10).map(e=>e.className+' '+Math.round(e.getBoundingClientRect().x)+','+Math.round(e.getBoundingClientRect().y)+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)+' '+e.innerText.slice(0,30).replace(/\n/g,'|')).join('\n')));
 // leave the run: leave button
 await page.evaluate(()=>{try{window.__ph3d.crypt.leave?.()}catch(e){}});
 await page.reload(); await page.waitForTimeout(7000);
 for(const t of ['Continue','Thanks']){const l=page.locator(`button:visible:has-text("${t}")`).first(); if(await l.count()){await l.tap().catch(()=>{}); await page.waitForTimeout(1200);}}
 await page.evaluate(()=>{void window.__ph3d.mine.askEnter();}); await page.waitForTimeout(1200); await shot('h-mine-ask');
 await page.getByRole('button',{name:/Enter|Go/}).first().click().catch(()=>console.log('no mine Enter')); await page.waitForTimeout(3500); await shot('h-mine');
 await page.reload(); await page.waitForTimeout(7000);
 for(const t of ['Continue','Thanks']){const l=page.locator(`button:visible:has-text("${t}")`).first(); if(await l.count()){await l.tap().catch(()=>{}); await page.waitForTimeout(1200);}}
 await page.getByRole('button',{name:'Menu (M)'}).tap(); await page.waitForTimeout(600); await shot('h-menu');
 console.log(W,'menu',await page.evaluate(()=>[...document.querySelectorAll('button')].filter(e=>e.getBoundingClientRect().width&&e.getBoundingClientRect().y>40).map(e=>e.innerText.trim()||e.getAttribute('aria-label')).filter(Boolean).slice(0,30).join('|')));
 const sk=page.getByText('Skills',{exact:true}).first(); if(await sk.count()){await sk.tap(); await page.waitForTimeout(1200); await shot('h-skills');
   const tabs=await page.evaluate(()=>[...document.querySelectorAll('button')].filter(e=>e.getBoundingClientRect().width).map(e=>(e.getAttribute('aria-label')||e.title||e.innerText).trim()).filter(Boolean).join('|')); console.log(W,'skills btns',tabs.slice(0,400));
 }
 console.log(W,'log',log); await a.ctx.close();
}
await b.close();
