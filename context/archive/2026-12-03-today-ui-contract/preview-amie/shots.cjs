const { chromium } = require('playwright'); const fs=require('fs'); const P=process.argv[2];
(async()=>{const b=await chromium.launch();
 const shot=async(f,out,w,h)=>{const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:2});await p.goto(`file://${P}/${f}`);await p.screenshot({path:`${P}/${out}`,fullPage:true});await p.close();};
 for (const f of ['A-light','A-dark','B-light','B-dark','empty-light','empty-dark']) await shot(`${f}.html`,`${f}-mobile.png`,390,844);
 for (const f of ['A-light','A-dark']) await shot(`${f}.html`,`${f}-desktop.png`,1280,800);
 const comp=(name,cols,w)=>{fs.writeFileSync(`${P}/${name}.html`,`<body style="margin:0;font:600 18px Inter,sans-serif;background:#9a9a9a;display:flex;gap:10px;padding:10px">${cols.map(([k,l])=>`<figure style="margin:0;flex:1"><figcaption style="padding:4px 0">${l}</figcaption><img style="width:100%" src="${k}.png"></figure>`).join('')}</body>`);return w;};
 const sets={'compare-amie-mobile':[[['../ui-before/before-full-mobile','PRZED (kosmos)'],['A-light-mobile','A · jasny'],['A-dark-mobile','A · ciemny']],1230],
  'compare-variants-mobile':[[['A-light-mobile','A: kolory ze stanów'],['B-light-mobile','B: trzy kolory slotów'],['B-dark-mobile','B · ciemny']],1230],
  'compare-empty-mobile':[[['empty-light-mobile','Pusto · jasny'],['empty-dark-mobile','Pusto · ciemny']],830],
  'compare-amie-desktop':[[['A-light-desktop','A · jasny'],['A-dark-desktop','A · ciemny']],1500]};
 for (const [n,[c,w]] of Object.entries(sets)){comp(n,c,w);const p=await b.newPage({viewport:{width:w,height:400},deviceScaleFactor:1});await p.goto(`file://${P}/${n}.html`);await p.waitForLoadState('load');await p.screenshot({path:`${P}/${n}.png`,fullPage:true});await p.close();}
 await b.close();})();
