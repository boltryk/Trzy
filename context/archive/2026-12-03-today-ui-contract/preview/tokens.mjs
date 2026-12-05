export const T = {
 light:{background:'#F7F7F8',foreground:'#1B2028',card:'#FFFFFF','card-foreground':'#1B2028',popover:'#FFFFFF','popover-foreground':'#1B2028',muted:'#ECEEF1','muted-foreground':'#46505F',secondary:'#ECEEF1','secondary-foreground':'#1B2028',primary:'#204D91','primary-foreground':'#FFFFFF',accent:'#E2EBFA','accent-foreground':'#1B2028',border:'#D6D9DF',input:'#697586',ring:'#204D91',success:'#205B36',warning:'#754600',destructive:'#94233A','destructive-foreground':'#FFFFFF',ai:'#5C378F',info:'#13595D'},
 dark:{background:'#141518',foreground:'#F4F5F7',card:'#202226','card-foreground':'#F4F5F7',popover:'#202226','popover-foreground':'#F4F5F7',muted:'#2B2E34','muted-foreground':'#C3C9D3',secondary:'#2B2E34','secondary-foreground':'#F4F5F7',primary:'#9DBEFF','primary-foreground':'#15243D',accent:'#303C52','accent-foreground':'#F4F5F7',border:'#41454D',input:'#8A95A5',ring:'#9DBEFF',success:'#8ED6A2',warning:'#FFD080',destructive:'#FFA5B5','destructive-foreground':'#361419',ai:'#C7B5FF',info:'#8DDBDD'}};
const lin=c=>{c/=255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const lum=h=>{const[r,g,b]=rgb(h).map(lin);return 0.2126*r+0.7152*g+0.0722*b};
export const cr=(a,b)=>{const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+0.05)/(y+0.05)};
export const oklch=h=>{const[r,g,b]=rgb(h).map(lin);
 const l=Math.cbrt(0.4122214708*r+0.5363325363*g+0.0514459929*b),m=Math.cbrt(0.2119034982*r+0.6806995451*g+0.1073969566*b),s=Math.cbrt(0.0883024619*r+0.2817188376*g+0.6299787005*b);
 const L=0.2104542553*l+0.7936177850*m-0.0040720468*s,A=1.9779984951*l-2.4285922050*m+0.4505937099*s,B=0.0259040371*l+0.7827717662*m-0.8086757660*s;
 const C=Math.hypot(A,B);let H=Math.atan2(B,A)*180/Math.PI;if(H<0)H+=360;
 return C<0.002?`oklch(${L.toFixed(3)} 0 0)`:`oklch(${L.toFixed(3)} ${C.toFixed(3)} ${H.toFixed(1)})`};
