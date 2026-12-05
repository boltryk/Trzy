import fs from 'node:fs';
import { compile } from '@tailwindcss/node'; import { Scanner } from '@tailwindcss/oxide';
const css = fs.readFileSync('/home/user/Trzy/src/styles/global.css','utf8');
const c = await compile(css, { base: '/home/user/Trzy/src/styles', onDependency(){} });
const sc = new Scanner({ sources: [{ base: process.cwd(), pattern: '*.html', negated: false }] });
fs.writeFileSync('out.css', c.build(sc.scan())); console.log('css', fs.statSync('out.css').size);
