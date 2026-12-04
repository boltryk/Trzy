import fs from 'node:fs';
import { compile } from '@tailwindcss/node'; import { Scanner } from '@tailwindcss/oxide';
const css = fs.readFileSync('/home/user/Trzy/src/styles/global.css','utf8');
const c = await compile(css, { base: '/home/user/Trzy/src/styles', onDependency(){} });
const sc = new Scanner({ sources: [{ base: '/home/user/Trzy/src', pattern: '**/*', negated: false }] });
fs.writeFileSync(process.argv[2]+'/app.css', c.build(sc.scan()));
for (const f of fs.readdirSync(process.argv[2]).filter(f=>f.endsWith('.html')&&!f.startsWith('page-'))) {
  let h = fs.readFileSync(process.argv[2]+'/'+f,'utf8');
  h = h.replace(/<link[^>]*stylesheet[^>]*>/g,'').replace('</head>','<link rel="stylesheet" href="file:///home/user/Trzy/node_modules/@fontsource-variable/inter/index.css"><link rel="stylesheet" href="app.css"></head>');
  fs.writeFileSync(process.argv[2]+'/page-'+f, h);
}
console.log('ok');
