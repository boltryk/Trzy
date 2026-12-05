import {T,cr} from './tokens.mjs';
const pairs=[ // [fg,bg,typ,próg]
 ['foreground','background','tekst',4.5],['foreground','card','tekst',4.5],['muted-foreground','card','tekst (next_action na karcie)',4.5],
 ['muted-foreground','background','tekst pomocniczy',4.5],['muted-foreground','muted','tekst na chipie terminu',4.5],['foreground','muted','tekst na muted',4.5],
 ['primary-foreground','primary','tekst przycisku',4.5],['primary','background','link/akcja na tle',4.5],['primary','card','zaznaczone pole na karcie',3],
 ['ring','card','fokus na karcie (nie-tekst)',3],['ring','background','fokus na tle (nie-tekst)',3],['input','card','obrys pola wyboru (nie-tekst)',3],
 ['border','card','obramowanie karty (dekoracyjne)',1.0],['border','background','obramowanie karty od tła',1.0],['card','background','karta od tła',1.0],
 ['accent-foreground','accent','tekst na hover',4.5],['success','card','zielony tekst/ikona',4.5],['warning','card','amber tekst/ikona',4.5],
 ['destructive','card','rose tekst',4.5],['destructive-foreground','destructive','tekst na przycisku usuń',4.5],['ai','card','fiolet AI',4.5],['info','card','turkus info',4.5],
 ['warning','muted','amber na chipie',4.5],['destructive','muted','rose na chipie',4.5]];
for (const m of ['light','dark']) { console.log(`\n== ${m} ==`);
 for (const [f,b,t,min] of pairs){const v=cr(T[m][f],T[m][b]);const ok=v>=7?'AAA':v>=min?'AA':'FAIL';console.log(`${ok.padEnd(4)} ${v.toFixed(2).padStart(5)}:1  ${f} / ${b}  — ${t} (próg ${min})`);} }
