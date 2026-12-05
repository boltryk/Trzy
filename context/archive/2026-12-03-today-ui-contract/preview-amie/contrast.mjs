import {T,cr,mix} from './palette.mjs';
const P=[['foreground','background','tekst',4.5],['foreground','card','tekst na karcie',4.5],['muted-foreground','card','tekst pomocniczy na karcie',4.5],['muted-foreground','background','tekst pomocniczy',4.5],['muted-foreground','muted','chip terminu',4.5],
['primary-foreground','primary','przycisk pill',4.5],['link','background','link/aktywna nawigacja',4.5],['link','card','link na karcie',4.5],['ring','card','fokus (nie-tekst)',3],['ring','background','fokus na tle',3],['input','card','obrys pola wyboru',3],
['accent-foreground','accent','hover',4.5],['success','card','ikona/tekst sukcesu',4.5],['warning','popover','ikona błędu w pasku',4.5],['destructive','card','rose tekst (usuwanie)',4.5],['destructive-foreground','destructive','przycisk usuń',4.5],['ai','card','fiolet AI',4.5]];
for (const h of ['sky','mint','lavender','peach','rose']) P.push([`${h}-ink`,`${h}-surface`,`atrament na ${h}`,4.5],['foreground',`${h}-surface`,`tekst na ${h}`,4.5],['muted-foreground',`${h}-surface`,`pomocniczy na ${h}`,4.5],['ring',`${h}-surface`,`fokus na ${h}`,3],['input',`${h}-surface`,`pole wyboru na ${h}`,3]);
let fails=0;
for (const m of ['light','dark']) { console.log(`\n== ${m}`); for (const [f,b,t,min] of P){const v=cr(T[m][f],T[m][b]);const ok=v>=7?'AAA ':v>=min?'AA  ':'FAIL';if(ok==='FAIL')fails++;console.log(`${ok} ${v.toFixed(2).padStart(5)}:1  ${f} / ${b} — ${t}`);}
 const hv=mix(T[m].primary,T[m].card,0.9); const v=cr(T[m]['primary-foreground'],hv); console.log(`${v>=4.5?'AA  ':'FAIL'} ${v.toFixed(2)}:1  hover:bg-primary/90 — tekst przycisku`); if(v<4.5)fails++; }
console.log('\nFAIL:',fails);
