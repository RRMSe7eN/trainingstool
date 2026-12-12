/* Mijn Caddy - util.js
   Algemene hulpjes: geo-berekeningen (afstand, richting, polygonen) en tekst/getallen. */
"use strict";
/* ================= Geo-hulpjes ================= */
const D=Math.PI/180;
function dist(a,b){const R=6371000,dLa=(b[0]-a[0])*D,dLo=(b[1]-a[1])*D;const s=Math.sin(dLa/2)**2+Math.cos(a[0]*D)*Math.cos(b[0]*D)*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.min(1,Math.sqrt(s)));}
function brg(a,b){const y=Math.sin((b[1]-a[1])*D)*Math.cos(b[0]*D);const x=Math.cos(a[0]*D)*Math.sin(b[0]*D)-Math.sin(a[0]*D)*Math.cos(b[0]*D)*Math.cos((b[1]-a[1])*D);return(Math.atan2(y,x)/D+360)%360;}
function centroid(p){let n=p.length;if(n>2&&p[0][0]===p[n-1][0]&&p[0][1]===p[n-1][1])n--;let la=0,lo=0;for(let i=0;i<n;i++){la+=p[i][0];lo+=p[i][1];}return[la/n,lo/n];}
function lineLen(l){let s=0;for(let i=1;i<l.length;i++)s+=dist(l[i-1],l[i]);return s;}
const rd6=x=>Math.round(x*1e6)/1e6;

/* ================= Algemene hulpjes ================= */
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const r=n=>Math.round(n);
const sgn=n=>(r(n)>0?"+":r(n)<0?"−":"±")+Math.abs(r(n));
const clubNum=v=>{const n=parseFloat(String(v).replace(",","."));return isNaN(n)?0:Math.max(0,Math.min(400,Math.round(n)));}
const clampInt=(v,lo,hi,def)=>{const n=parseInt(String(v).replace(/[−–]/g,"-"),10);return isNaN(n)?def:Math.max(lo,Math.min(hi,n));};

const sameName=(a,b)=>String(a).trim().toLowerCase()===String(b).trim().toLowerCase();
function pip(pt,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];
  if((a[0]>pt[0])!==(b[0]>pt[0])&&pt[1]<(b[1]-a[1])*(pt[0]-a[0])/(b[0]-a[0])+a[1])c=!c;}return c;}
function destPt(p,bearingDeg,m){return[p[0]+m*Math.cos(bearingDeg*D)/110540,p[1]+m*Math.sin(bearingDeg*D)/(111320*Math.cos(p[0]*D))];}
function pointAlong(path,m){
  let cum=0;
  for(let i=1;i<path.length;i++){const d=dist(path[i-1],path[i]);if(cum+d>=m&&d>0){const t=(m-cum)/d;return[path[i-1][0]+t*(path[i][0]-path[i-1][0]),path[i-1][1]+t*(path[i][1]-path[i-1][1])];}cum+=d;}
  return path[path.length-1];
}
function circlePoly(c,rad){const out=[];for(let i=0;i<=16;i++)out.push(destPt(c,i*22.5,rad));return out;}
