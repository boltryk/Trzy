const { chromium } = require('playwright'); const fs=require('fs'); const P=process.argv[2];
const NAMES={A:'A · Agenda',B:'B · Trzy karty',C:'C · Redakcja'};const SC={login:'Logowanie',dump:'Nowy zrzut',today:'Dzisiaj'};
(async()=>{const b=await chromium.launch();
 for(const k of ['A','B','C']){
  const cols=[];for(const s of ['login','dump','today'])for(const th of ['light','dark'])cols.push([`${k}-${s}-${th}-mobile.png`,`${SC[s]} · ${th==='light'?'jasny':'ciemny'}`]);
  fs.writeFileSync(`${P}/sheet-${k}.html`,`<body style="margin:0;font:600 20px Inter,sans-serif;background:#8d8d8d;padding:14px"><div style="font-size:30px;margin-bottom:10px">${NAMES[k]}</div><div style="display:flex;gap:12px;align-items:flex-start">${cols.map(([f,l])=>`<figure style="margin:0;width:320px"><figcaption style="padding:4px 0">${l}</figcaption><img style="width:100%;border-radius:10px" src="${f}"></figure>`).join('')}</div></body>`);
  const p=await b.newPage({viewport:{width:2010,height:600},deviceScaleFactor:1});await p.goto(`file://${P}/sheet-${k}.html`);await p.waitForLoadState('load');await p.screenshot({path:`${P}/sheet-${k}.png`,fullPage:true});await p.close();}
 fs.writeFileSync(`${P}/sheet-login-desktop.html`,`<body style="margin:0;font:600 20px Inter,sans-serif;background:#8d8d8d;padding:14px;display:grid;grid-template-columns:1fr 1fr;gap:12px">${['A','B','C'].flatMap(k=>['light','dark'].map(th=>`<figure style="margin:0"><figcaption>${NAMES[k]} · logowanie · ${th==='light'?'jasny':'ciemny'}</figcaption><img style="width:100%;border-radius:10px" src="${k}-login-${th}-desktop.png"></figure>`)).join('')}</body>`);
 const p=await b.newPage({viewport:{width:1600,height:600},deviceScaleFactor:1});await p.goto(`file://${P}/sheet-login-desktop.html`);await p.waitForLoadState('load');await p.screenshot({path:`${P}/sheet-login-desktop.png`,fullPage:true});
 await b.close();})();
