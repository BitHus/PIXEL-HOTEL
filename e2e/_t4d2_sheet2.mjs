import {chromium} from 'playwright'; import fs from 'fs';
const D='C:/Users/ajren/PIXEL-HOTEL/docs/tester-4dec-day2/';
const names=process.argv.slice(3); const w=+process.argv[2];
const h=`<body style="margin:0;background:#000;display:flex">`+names.map(n=>`<img src="file:///${D}${n}" width=${w}>`).join('');
fs.writeFileSync(D+'sheet2.html',h);
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:w*names.length,height:Math.round(w*2.2)}}); await p.goto('file:///'+D+'sheet2.html'); await p.waitForTimeout(500); await p.screenshot({path:D+'sheet2.png'}); await b.close();
