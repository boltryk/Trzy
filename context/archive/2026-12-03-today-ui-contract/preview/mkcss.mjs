import fs from 'node:fs'; import {T,oklch} from './tokens.mjs';
const src = fs.readFileSync(process.argv[2],'utf8');
const block=(sel,m,scheme)=>`${sel} {\n  color-scheme: ${scheme};\n  --radius: 0.625rem;\n`+Object.entries(T[m]).map(([k,v])=>`  --${k}: ${oklch(v)}; /* ${v} */`).join('\n')+'\n}\n';
let out = src.replace(/:root \{[\s\S]*?\n\}\n\n\.dark \{[\s\S]*?\n\}\n/, block(':root','light','light')+'\n'+block('.dark','dark','dark'));
const extra=['success','warning','ai','info','destructive-foreground'].map(k=>`  --color-${k}: var(--${k});`).join('\n');
out = out.replace('@theme inline {', '@theme inline {\n'+extra);
out = out.replace(/@utility bg-cosmic \{[\s\S]*?\}\n/, '');
fs.writeFileSync('preview.css', out);
console.log(block(':root','light','light')); console.log(block('.dark','dark','dark'));
