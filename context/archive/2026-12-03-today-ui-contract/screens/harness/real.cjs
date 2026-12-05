const { chromium } = require('playwright'); const fs=require('fs'); const H=process.argv[2]; const AUDIT=require(H+'/audit.js');
const pages=[['signin','http://localhost:4321/auth/signin'],['check-email','http://localhost:4321/auth/check-email'],['confirm','http://localhost:4321/auth/confirm?token_hash=x&type=email'],
 ['dump','file://'+H+'/page-dump-full.html'],['today','file://'+H+'/page-today-full.html'],['today-empty','file://'+H+'/page-today-empty.html'],['historia','file://'+H+'/page-historia-full.html'],['zgoda','file://'+H+'/page-zgoda-full.html']];
(async()=>{const b=await chromium.launch();const rep={};
 for(const [n,u] of pages)for(const th of ['light','dark']){const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,colorScheme:th});
  await p.goto(u,{waitUntil:'networkidle'});await p.evaluate(()=>{document.querySelector('astro-dev-toolbar')?.remove();document.querySelectorAll('[role=alert].banner,.banner').forEach(e=>{if(/Supabase/.test(e.textContent))e.remove()});return document.fonts.ready});
  const cls=await p.evaluate(()=>document.documentElement.className);rep[n+'-'+th]={htmlClass:cls,audit:await p.evaluate(AUDIT)};
  const Hh=await p.evaluate(()=>document.documentElement.scrollHeight);await p.setViewportSize({width:390,height:Math.max(844,Hh)});
  await p.screenshot({path:`${H}/real-${n}-${th}.png`});await p.close();}
 fs.writeFileSync(H+'/real-contrast.json',JSON.stringify(rep,null,1));let n=0,f=0,mn=99,b7=[];
 for(const [k,v] of Object.entries(rep)){if((k.endsWith('dark'))!==v.htmlClass.includes('dark'))console.log('MOTYW ZŁY',k,v.htmlClass);for(const r of v.audit){n++;if(r.v<r.min){f++;console.log('FAIL',k,r.txt,r.v,'<',r.min)}else if(r.min===4.5){mn=Math.min(mn,r.v);if(r.v<7)b7.push(k+': '+r.txt+' '+r.v)}}}
 console.log('pomiarów',n,'FAIL',f,'min tekst',mn,'teksty<7:',b7.length);console.log(b7.slice(0,20).join('\n'));await b.close();})();
