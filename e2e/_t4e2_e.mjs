import {chromium,ARGS,open,newGame} from './_t4e2_lib.mjs';
const W=+process.argv[2]||412,H=+process.argv[3]||915;
const b=await chromium.launch(ARGS);
const a=await open(b,W,H); const {page,touch,shot,log}=a;
await newGame(page,'?e2e');
console.log('favicon links',await page.evaluate(()=>[...document.querySelectorAll('link[rel*=icon]')].map(l=>l.rel+' '+l.sizes?.value+' '+l.href)));
// give items: via save patch not possible live; use inventory drawer
await page.evaluate(()=>window.__ph3d.invDrawer?.open?.()); await page.waitForTimeout(800);
await shot('e-bag0');
const bag=page.locator('.hotbar .bag-btn, [aria-label*=ag i]').first();
console.log('bag dom',await page.evaluate(()=>document.querySelectorAll('.inv3d, .inv-drawer, [class*=drawer]').length));
const fine=await page.evaluate(()=>[...document.querySelectorAll('[class*=drawer] button, [class*=drawer] img')].slice(0,40).map(e=>e.tagName+'.'+String(e.className).slice(0,30)+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)).join('\n'));
console.log(fine);
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
// Book
await page.getByRole('button',{name:'Menu (M)'}).tap(); await page.waitForTimeout(600);
await shot('e-menu');
const bk=page.getByText('Book',{exact:true}).first(); console.log('book count',await bk.count());
await bk.tap(); await page.waitForTimeout(1200); await shot('e-book1');
console.log('tabs',await page.evaluate(()=>[...document.querySelectorAll('.tab-bar button, [class*=tab] button')].map(e=>e.innerText.trim()+':'+Math.round(e.getBoundingClientRect().x)+'/'+Math.round(e.getBoundingClientRect().width)).join(' ')));
const cards=await page.evaluate(()=>[...document.querySelectorAll('[class*=book] [class*=card]')].slice(0,6).map(e=>e.className+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)+' '+e.innerText.replace(/\n/g,'|').slice(0,50)));
console.log(cards);
const card=page.locator('[class*=book] [class*=card]').first(); if(await card.count()){await card.tap(); await page.waitForTimeout(700); await shot('e-book-detail');}
// tabs scroll
for(const t of ['Drinks','Materials','Furniture','Dishes','Plants']){const tb=page.locator(`button:visible:has-text("${t}")`).first(); if(await tb.count()){await tb.tap().catch(()=>{}); await page.waitForTimeout(600); await shot('e-book-'+t);}}
console.log('log',log); await b.close();
