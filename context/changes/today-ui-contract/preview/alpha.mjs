import {T,cr} from './tokens.mjs';
const mix=(fg,bg,a)=>'#'+[1,3,5].map(i=>Math.round(parseInt(fg.slice(i,i+2),16)*a+parseInt(bg.slice(i,i+2),16)*(1-a)).toString(16).padStart(2,'0')).join('');
const rows=[['ring/50 (globalne outline-ring/50) na karcie','ring','card',0.5,3],['ring/50 na tle','ring','background',0.5,3],
 ['zrobione: tytuł (opacity-60) na karcie','foreground','card',0.6,4.5],['zrobione: next_action (opacity-60)','muted-foreground','card',0.6,4.5],
 ['hover:bg-primary/90 — tekst przycisku','primary-foreground','primary',1,4.5],['pasek bg-popover/95 vs tło (powierzchnia)','popover','background',0.95,1]];
for (const m of ['light','dark']) { console.log(`== ${m}`);
 for (const [t,f,b,a,min] of rows){ let v;
  if (t.startsWith('ring')) v=cr(mix(T[m][f],T[m][b],a),T[m][b]);
  else if (t.startsWith('zrobione')) v=cr(mix(T[m][f],T[m][b],a),T[m][b]);
  else if (t.startsWith('hover')) v=cr(T[m][f],mix(T[m].primary,T[m].card,0.9));
  else v=cr(mix(T[m][f],T[m][b],a),T[m][b]);
  console.log(`${(v>=min?'OK  ':'FAIL')} ${v.toFixed(2)}:1  ${t} (próg ${min})`);} }
