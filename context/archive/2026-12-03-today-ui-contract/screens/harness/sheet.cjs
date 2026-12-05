const { chromium } = require('playwright'); const fs=require('fs'); const H=process.argv[2];
const sets={'real-core':[['signin','Logowanie'],['dump','Nowy zrzut'],['today','Dzisiaj']],'real-rest':[['check-email','Sprawdź skrzynkę'],['today-empty','Dzisiaj · pusto'],['historia','Historia'],['zgoda','Zgoda']]};
(async()=>{const b=await chromium.launch();
 for(const [name,list] of Object.entries(sets)){const cols=list.flatMap(([n,l])=>['light','dark'].map(t=>[`real-${n}-${t}.png`,`${l} · ${t==='light'?'jasny':'ciemny'}`]));
  fs.writeFileSync(`${H}/${name}.html`,`<body style="margin:0;font:600 20px Inter,sans-serif;background:#8d8d8d;padding:14px;display:flex;gap:12px;align-items:flex-start">${cols.map(([f,l])=>`<figure style="margin:0;width:300px"><figcaption style="padding:4px 0">${l}</figcaption><img style="width:100%;border-radius:10px" src="${f}"></figure>`).join('')}</body>`);
  const p=await b.newPage({viewport:{width:cols.length*312+20,height:600},deviceScaleFactor:1});await p.goto(`file://${H}/${name}.html`);await p.waitForLoadState('load');await p.screenshot({path:`${H}/${name}.png`,fullPage:true});await p.close();}
 await b.close();})();
