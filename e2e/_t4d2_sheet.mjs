import {chromium} from 'playwright'; import fs from 'fs';
const D='C:/Users/ajren/PIXEL-HOTEL/docs/tester-4dec-day2/';
const rows=['laugh','dance1','dance2','kiss','jump'];
let h='<body style="margin:0;background:#000">';
for(const r of rows){const fs_=fs.readdirSync(D).filter(f=>f.startsWith('412-i-'+r+'-')).map(f=>[f,fs.statSync(D+f).mtimeMs]).sort((a,b)=>a[1]-b[1]);
 h+='<div style="display:flex">'+fs_.map(f=>`<img src="file:///${D}${f[0]}" width=220 height=300>`).join('')+'</div>';}
fs.writeFileSync(D+'sheet.html',h);
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:880,height:1500}}); await p.goto('file:///'+D+'sheet.html'); await p.waitForTimeout(500); await p.screenshot({path:D+'412-i-sheet.png'}); await b.close();
