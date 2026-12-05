const { chromium } = require('playwright'); const H=process.argv[2];
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:640}});
 await p.goto('file://'+H+'/page-today-full.html');await p.evaluate(()=>document.fonts.ready);
 const out=[];for(let i=0;i<14;i++){await p.keyboard.press('Tab');out.push(await p.evaluate(()=>{const a=document.activeElement;const r=a.getBoundingClientRect();
  const blockers=[...document.querySelectorAll('nav[aria-label],[class*="sticky"]')].filter(e=>e!==a&&!e.contains(a)&&getComputedStyle(e).position!=='static').map(e=>e.getBoundingClientRect()).filter(n=>n.height>0);
  const covered=blockers.some(n=>r.bottom>n.top+1&&r.top<n.bottom&&r.right>n.left&&r.left<n.right);
  return `${a.tagName.toLowerCase()} ${(a.getAttribute('aria-label')||a.textContent||a.getAttribute('aria-labelledby')||'').trim().slice(0,22)} | top=${r.top|0} bottom=${r.bottom|0} ${covered?'ZASŁONIĘTY':'ok'}`;}));}
 console.log(out.join('\n'));await b.close();})();
