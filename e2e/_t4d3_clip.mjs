// usage: node _t4d3_clip.mjs src dst x y w h scale  (crops via browser canvas)
import {chromium} from 'playwright';
import fs from 'fs';
const [,,src,dst,x,y,w,h,sc]=process.argv;
const b=await chromium.launch();const p=await b.newPage();
const data=fs.readFileSync(src).toString('base64');
await p.setContent(`<canvas id=c></canvas>`);
const out=await p.evaluate(async([d,x,y,w,h,sc])=>{const im=new Image();im.src='data:image/png;base64,'+d;await im.decode();const c=document.getElementById('c');c.width=w*sc;c.height=h*sc;const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(im,x,y,w,h,0,0,w*sc,h*sc);return c.toDataURL('image/png').split(',')[1];},[data,+x,+y,+w,+h,+sc]);
fs.writeFileSync(dst,Buffer.from(out,'base64'));await b.close();
