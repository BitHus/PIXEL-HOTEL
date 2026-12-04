import {chromium,ARGS,open,maker} from './_t4d3_lib.mjs';
export async function toTavern(a,W){
  const {page,tapB}=a;
  await page.goto('https://pocketbarrel.com/?e2e'); await page.waitForTimeout(4000);
  await maker(page); await page.waitForTimeout(3000);
  await tapB('Worlds'); await page.waitForTimeout(3000);
  const pos=await page.evaluate(()=>{const e=[...document.querySelectorAll('[aria-label]')].find(x=>/Your tavern/i.test(x.getAttribute('aria-label'))&&x.getBoundingClientRect().width>0);const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]});
  await page.touchscreen.tap(...pos); await page.waitForTimeout(16000);
}
export {chromium,ARGS,open,maker};
export async function walkTavern(a){
  const {page,tapB}=a;
  await tapB('Worlds'); await page.waitForTimeout(3000);
  const pos=await page.evaluate(()=>{const e=[...document.querySelectorAll('[aria-label]')].find(x=>/Your tavern/i.test(x.getAttribute('aria-label'))&&x.getBoundingClientRect().width>0);const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]});
  await page.touchscreen.tap(...pos); await page.waitForTimeout(16000);
}
