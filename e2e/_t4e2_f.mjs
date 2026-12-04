import {chromium,ARGS,open,newGame} from './_t4e2_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
let a=await open(b,W,H); await newGame(a.page,'?e2e');
const raw=await a.page.evaluate(()=>localStorage.getItem('ph3d:pixel-hotel.save.v53')); const j=JSON.parse(raw); await a.ctx.close();
const ids=['root_ale','briar_beer','carrot_cider','ember_stout','frost_cider','glowcap_tonic','moonmilk_porter','root_ale_aged','briar_beer_reserve','ember_stout_vintage','copper_ore','iron_ore','coal','gold_nugget','throne_piece','slime_crown','slime_gel','copper_bar','wood','cloth'];
j.state.player.materials={...(j.state.player.materials||{})}; for(const i of ids) j.state.player.materials[i]=3;
const seed=JSON.stringify(j);
a=await open(b,W,H,seed); const {page,shot,log}=a;
await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(7000);
for(const t of ['Continue','Thanks']){const l=page.locator(`button:visible:has-text("${t}")`).first(); if(await l.count()){await l.tap().catch(()=>{}); await page.waitForTimeout(1500);}}
await page.evaluate(()=>window.__ph3d.invDrawer?.open?.()); await page.waitForTimeout(900);
await shot('f-bag-all');
// scroll to see all
for(const t of ['Food','Drinks']){}
await page.screenshot({path:`r4dec2-shots/${W}-f-bag-zoom.png`,clip:{x:0,y:480,width:W,height:400},scale:'device'});
console.log('cells',await page.evaluate(()=>[...document.querySelectorAll('.inv3d-cell')].map(e=>e.getAttribute('title')||e.getAttribute('aria-label')).join(',')));
await page.evaluate(()=>{const g=document.querySelector('.inv3d-grid, [class*=inv3d-list]'); if(g) g.scrollTop=9999;}); await page.waitForTimeout(400); await shot('f-bag-scrolled');
await page.keyboard.press('Escape');
await page.getByRole('button',{name:'Menu (M)'}).tap(); await page.waitForTimeout(500); await page.getByText('Book',{exact:true}).first().tap(); await page.waitForTimeout(1000);
for(const t of ['Materials','Food and crops','Drinks']){const tb=page.locator(`button:visible:has-text("${t}")`).first(); if(await tb.count()){await tb.tap().catch(()=>{}); await page.waitForTimeout(700); await shot('f-book-'+t.replace(/\W/g,''));}}
console.log('tabnames',await page.evaluate(()=>[...document.querySelectorAll('.panel-tabs button, [class*=tab] button')].filter(e=>e.getBoundingClientRect().width).map(e=>e.innerText.trim()).join('|')));
console.log('log',log); await b.close();
