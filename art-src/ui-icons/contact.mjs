// node contact.mjs out.png k cols file1 file2 ...  (labels none; order printed)
import fs from 'fs'; import { PNG } from 'pngjs';
const [out, kS, colsS, ...files] = process.argv.slice(2); const k=+kS, cols=+colsS;
const cell=32*k+8, rows=Math.ceil(files.length/cols);
const img=new PNG({width:cell*cols,height:cell*rows});
for(let i=0;i<img.data.length;i+=4){img.data[i]=0x5a;img.data[i+1]=0x40;img.data[i+2]=0x38;img.data[i+3]=255;}
files.forEach((f,n)=>{ if(!fs.existsSync(f))return; const p=PNG.sync.read(fs.readFileSync(f)); const ox=(n%cols)*cell+4, oy=Math.floor(n/cols)*cell+4;
 const sk=k*32/Math.max(p.width,p.height);
 for(let y=0;y<p.height*sk;y++)for(let x=0;x<p.width*sk;x++){const sx=Math.floor(x/sk),sy=Math.floor(y/sk);const o=(sy*p.width+sx)*4;const a=p.data[o+3]/255;if(!a)continue;const d=((oy+y)*img.width+ox+x)*4;for(let c=0;c<3;c++)img.data[d+c]=Math.round(img.data[d+c]*(1-a)+p.data[o+c]*a);}});
fs.writeFileSync(out,PNG.sync.write(img)); files.forEach((f,i)=>process.stdout.write(i+':'+f.split('/').pop().replace('.png','')+' ')); console.log();
