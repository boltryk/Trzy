// TRZY · Joyful Productivity — paleta wyprowadzona z Amie (CSS amie.so), ocieplona i dostrojona pod WCAG.
export const T = {
 light: {
  background:'#FAF8F5', foreground:'#1C1A17', card:'#FFFFFF', 'card-foreground':'#1C1A17', popover:'#FFFFFF', 'popover-foreground':'#1C1A17',
  muted:'#F1EEE9', 'muted-foreground':'#4A453F', secondary:'#F1EEE9', 'secondary-foreground':'#1C1A17',
  primary:'#11A8FF', 'primary-foreground':'#021522', accent:'#E3F4FF', 'accent-foreground':'#1C1A17',
  border:'#E4DFD8', input:'#857E74', ring:'#175A82', link:'#175A82',
  success:'#175C31', warning:'#7A400F', destructive:'#932A42', 'destructive-foreground':'#FFFFFF', ai:'#6B4596', info:'#175A82',
  // pastelowe powierzchnie + atrament (tekst/ikona na pastelu)
  'sky-surface':'#DDF2FF','sky-ink':'#0E4E73','mint-surface':'#D9F6E3','mint-ink':'#145429',
  'lavender-surface':'#EEE3FF','lavender-ink':'#5A3A85','peach-surface':'#FFE6D5','peach-ink':'#6E380D','rose-surface':'#FFE0EC','rose-ink':'#7A2650',
 },
 dark: {
  background:'#141210', foreground:'#F6F3EE', card:'#1F1C19', 'card-foreground':'#F6F3EE', popover:'#24211D', 'popover-foreground':'#F6F3EE',
  muted:'#2B2723', 'muted-foreground':'#CEC7BD', secondary:'#2B2723', 'secondary-foreground':'#F6F3EE',
  primary:'#5CC4FF', 'primary-foreground':'#062033', accent:'#1E3442', 'accent-foreground':'#F6F3EE',
  border:'#3B3631', input:'#9C948A', ring:'#7FD1FF', link:'#7FD1FF',
  success:'#8FE3AE', warning:'#FFC08A', destructive:'#FF9DB5', 'destructive-foreground':'#3A1019', ai:'#CDB2FF', info:'#7FD1FF',
  'sky-surface':'#173244','sky-ink':'#B5E5FF','mint-surface':'#173A26','mint-ink':'#B4F0C9',
  'lavender-surface':'#2E2442','lavender-ink':'#DCCBFF','peach-surface':'#3D2A1C','peach-ink':'#FFD4B3','rose-surface':'#3E2030','rose-ink':'#FFC6DC',
 }};
const lin=c=>{c/=255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const lum=h=>{const[r,g,b]=rgb(h).map(lin);return 0.2126*r+0.7152*g+0.0722*b};
export const cr=(a,b)=>{const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+0.05)/(y+0.05)};
export const mix=(fg,bg,a)=>'#'+[1,3,5].map(i=>Math.round(parseInt(fg.slice(i,i+2),16)*a+parseInt(bg.slice(i,i+2),16)*(1-a)).toString(16).padStart(2,'0')).join('');
export const oklch=h=>{const[r,g,b]=rgb(h).map(lin);
 const l=Math.cbrt(0.4122214708*r+0.5363325363*g+0.0514459929*b),m=Math.cbrt(0.2119034982*r+0.6806995451*g+0.1073969566*b),s=Math.cbrt(0.0883024619*r+0.2817188376*g+0.6299787005*b);
 const L=0.2104542553*l+0.7936177850*m-0.0040720468*s,A=1.9779984951*l-2.4285922050*m+0.4505937099*s,B=0.0259040371*l+0.7827717662*m-0.8086757660*s;
 const C=Math.hypot(A,B);let H=Math.atan2(B,A)*180/Math.PI;if(H<0)H+=360;
 return C<0.002?`oklch(${L.toFixed(3)} 0 0)`:`oklch(${L.toFixed(3)} ${C.toFixed(3)} ${H.toFixed(1)})`};
