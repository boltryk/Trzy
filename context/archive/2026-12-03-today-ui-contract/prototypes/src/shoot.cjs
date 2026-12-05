const { chromium } = require('playwright'); const fs=require('fs'); const P=process.argv[2];
// Pomiar kontrastu w przeglądarce: kolor tekstu i efektywne tło (składanie warstw tła przodków na płótnie 1x1).
const AUDIT = () => {
  const cv=document.createElement('canvas');cv.width=cv.height=1;const g=cv.getContext('2d',{willReadFrequently:true});
  const px=()=>{const d=g.getImageData(0,0,1,1).data;return [d[0],d[1],d[2]]};
  const lum=([r,gg,b])=>[r,gg,b].map(c=>{c/=255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4}).reduce((a,c,i)=>a+c*[0.2126,0.7152,0.0722][i],0);
  const cr=(a,b)=>{const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)};
  const bgOf=(el)=>{const chain=[];for(let e=el;e;e=e.parentElement){const c=getComputedStyle(e).backgroundColor;chain.push(c)}
    g.globalAlpha=1;g.fillStyle=getComputedStyle(document.documentElement).backgroundColor==='rgba(0, 0, 0, 0)'?'#fff':getComputedStyle(document.documentElement).backgroundColor;g.fillRect(0,0,1,1);
    for(const c of chain.reverse()){if(c==='rgba(0, 0, 0, 0)'||c==='transparent')continue;g.fillStyle=c;g.fillRect(0,0,1,1)}return px()};
  const out=[];const seen=new Set();
  for(const el of document.querySelectorAll('body *')){
    const own=[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())|| (el.tagName==='INPUT'&&el.placeholder);
    if(!own)continue;const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;const st=getComputedStyle(el);if(st.visibility==='hidden'||st.display==='none')continue;
    if(el.closest('.sr-only'))continue;
    const bg=bgOf(el);g.fillStyle=`rgb(${bg})`;g.fillRect(0,0,1,1);g.fillStyle=el.tagName==='INPUT'?getComputedStyle(el,'::placeholder').color:st.color;g.fillRect(0,0,1,1);const fg=px();
    const size=parseFloat(st.fontSize),bold=parseInt(st.fontWeight)>=700;const large=size>=24||(size>=18.66&&bold);
    const v=cr(fg,bg);const txt=(el.tagName==='INPUT'?'[placeholder] '+el.placeholder:[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join(' ')).slice(0,40);
    const key=txt+v.toFixed(2);if(seen.has(key))continue;seen.add(key);
    out.push({txt,v:+v.toFixed(2),min:large?3:4.5});
  }
  // nie-tekst: obrys pól i pól wyboru vs tło
  for(const el of document.querySelectorAll('input, [class*="border-input"], [class*="border-2"]')){const st=getComputedStyle(el);if(!parseFloat(st.borderTopWidth))continue;const bg=bgOf(el.parentElement||el);g.fillStyle=`rgb(${bg})`;g.fillRect(0,0,1,1);g.fillStyle=st.borderTopColor;g.fillRect(0,0,1,1);out.push({txt:'[obrys] '+el.tagName.toLowerCase(),v:+cr(px(),bg).toFixed(2),min:3});}
  return out;
};
(async()=>{const b=await chromium.launch();const report={};
 for(const k of ['A','B','C'])for(const s of ['login','dump','today'])for(const th of ['light','dark']){
  const vps=[['mobile',390,844]];if(s==='login')vps.push(['desktop',1280,800]);
  for(const [d,w,h] of vps){const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:2});await p.goto(`file://${P}/${k}-${s}-${th}.html`);await p.evaluate(()=>document.fonts.ready);
   if(d==='mobile'){const a=await p.evaluate(AUDIT);report[`${k}-${s}-${th}`]=a;}
   const H=await p.evaluate(()=>document.documentElement.scrollHeight);await p.setViewportSize({width:w,height:Math.max(h,H)});await p.screenshot({path:`${P}/${k}-${s}-${th}-${d}.png`});await p.close();}}
 fs.writeFileSync(`${P}/contrast.json`,JSON.stringify(report,null,1));
 let fails=0,n=0,mn=99;for(const [pg,a] of Object.entries(report))for(const r of a){n++;if(r.v<r.min){fails++;console.log('FAIL',pg,r.txt,r.v,'<',r.min)}else if(r.min===4.5)mn=Math.min(mn,r.v)}
 console.log('pomiarów:',n,'FAIL:',fails,'min tekst:',mn);
 const below7=[];for(const [pg,a] of Object.entries(report))for(const r of a)if(r.min===4.5&&r.v<7)below7.push(pg+': '+r.txt+' '+r.v);console.log('teksty <7:1:',below7.length);console.log(below7.slice(0,15).join('\n'));
 await b.close();})();
