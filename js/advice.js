/* Mijn Caddy - advice.js
   Rekenkern van het advies: wind, temperatuur, clubkeuze, hindernissen en slagenplan. */
"use strict";
/* ================= Rekenkern ================= */
function windVec(){
  const g=autoOn();
  if(g&&live.wx){const rel=((live.wx.dir+180)-g.bearing)*D;const s=live.wx.spd;return{head:-Math.cos(rel)*s,side:Math.sin(rel)*s,kmh:s,live:true};}
  const n=(ui.wdx&&ui.wdy)?Math.SQRT1_2:1,kmh=(ui.wdx||ui.wdy)?WINDS[ui.wind].v:0;
  return{head:-ui.wdy*n*kmh,side:ui.wdx*n*kmh,kmh};
}
function windName(w){
  w=w||windVec();if(w.kmh<3)return"Windstil";
  const t=w.kmh*0.38;const h=Math.abs(w.head)>=t?(w.head>0?"Tegenwind":"Meewind"):"";
  const s=Math.abs(w.side)>=t?(w.side>0?" van links":" van rechts"):"";
  return(h||"Zijwind")+s;
}
const getTemp=()=>autoOn()&&live.wx?live.wx.temp:ui.temp;
function getElev(){const g=autoOn();if(g&&live.elevMe!=null&&live.elevGreen[ui.hole]!=null)return live.elevGreen[ui.hole]-live.elevMe;return autoOn()?0:+ui.elev;}
function playsLike(d){
  const w=windVec();
  const windPct=w.head>0?w.head*0.006:w.head*0.0035;
  const tempPct=(20-getTemp())*0.0015;const el=getElev();
  return{plays:d*(1+windPct+tempPct)+el,wind:d*windPct,temp:d*tempPct,elev:el,drift:w.side*0.003*d};
}
function pickClub(p,lieF){
  const list=playable();if(!list.length)return null;
  const eff=c=>c.carry*lieF;
  const idx=list.findIndex(c=>eff(c)>=p-2);
  if(idx<0)return{club:list[list.length-1],eff:eff(list[list.length-1]),short:true};
  const res={club:list[idx],eff:eff(list[idx])};
  if(idx>0&&eff(list[idx])-p>6&&eff(list[idx-1])>=p-9)res.alt=list[idx-1];
  return res;
}

/* ---------- Kort caddy-advies bij de hole ---------- */
// De speellijn: vanaf jouw plek (of de tee) langs de holelijn naar de green, zodat een dogleg goed gaat
function playPath(h,from,onHole){
  const L=h.line;
  if(!onHole)return L.slice();
  let k=0,bd=Infinity;L.forEach((p,i)=>{const d=dist(from,p);if(d<bd){bd=d;k=i;}});
  return[from,...L.slice(k+1)].length>1?[from,...L.slice(k+1)]:[from,L[L.length-1]];
}
// Water en bunkers op of naast je speellijn, met afstand langs de lijn vanaf jouw plek
function hazardsAlong(path){
  const o=path[0],kx=111320*Math.cos(o[0]*D),ky=110540;
  const xy=p=>[(p[1]-o[1])*kx,(p[0]-o[0])*ky];
  const P=path.map(xy);const segs=[];let cum=0;
  for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len>0){segs.push({a,b,len,cum});cum+=len;}}
  const total=cum;
  const proj=v=>{const q=xy(v);let best=null;segs.forEach(s=>{const dx=s.b[0]-s.a[0],dy=s.b[1]-s.a[1];let t=((q[0]-s.a[0])*dx+(q[1]-s.a[1])*dy)/(s.len*s.len);t=Math.max(0,Math.min(1,t));
    const cx=s.a[0]+t*dx,cy=s.a[1]+t*dy,d=Math.hypot(q[0]-cx,q[1]-cy);if(!best||d<best.d){const cr=dx*(q[1]-s.a[1])-dy*(q[0]-s.a[0]);best={d,along:s.cum+t*s.len,lat:cr>0?-d:d};}});return best;};
  const onPath=m=>{const s=segs.find(s=>m>=s.cum&&m<=s.cum+s.len)||segs[segs.length-1];const t=(m-s.cum)/s.len;const x=s.a[0]+t*(s.b[0]-s.a[0]),y=s.a[1]+t*(s.b[1]-s.a[1]);return[o[0]+y/ky,o[1]+x/kx];};
  const out=[];
  course.feats.filter(f=>(f.t==="water"||f.t==="bunker")&&f.pts.length>2).forEach(f=>{
    let lo=Infinity,hi=-Infinity,lat=0,n=0,cross=false,minLat=Infinity;
    f.pts.forEach(v=>{const pr=proj(v);if(!pr)return;
      if(pr.along>8&&pr.along<total+20&&Math.abs(pr.lat)<35){lo=Math.min(lo,pr.along);hi=Math.max(hi,pr.along);lat+=pr.lat;n++;minLat=Math.min(minLat,Math.abs(pr.lat));}});
    // Snijdt de speellijn de hindernis? Dan telt alleen het stuk waar je er echt overheen moet
    let clo=Infinity,chi=-Infinity;
    for(let m=10;m<total;m+=5){if(pip(onPath(m),f.pts)){cross=true;clo=Math.min(clo,m);chi=Math.max(chi,m);}}
    if(cross){lo=clo;hi=chi;}
    if(!n&&!cross)return;
    const maxD=total;
    const avg=n?lat/n:0;
    const side=cross?"voor":avg<-6?"links":avg>6?"rechts":"voor";
    out.push({t:f.t,lo,hi,side,green:lo>maxD-25,close:cross?0:minLat});
  });
  // Samenvoegen: zelfde soort en kant die elkaar raken
  out.sort((a,b)=>a.lo-b.lo);
  const merged=[];out.forEach(hz=>{const m=merged.find(x=>x.t===hz.t&&x.side===hz.side&&hz.lo<=x.hi+15);if(m){m.hi=Math.max(m.hi,hz.hi);m.green=m.green&&hz.green;m.close=Math.min(m.close,hz.close);}else merged.push({...hz});});
  return merged;
}
let lastPlan=null;
// Hindernis van lo tot hi meter: kortste club die er met 10 m marge overheen vliegt (carry) en langste club die
// er met 10 m marge voor blijft (totaal, incl. uitrollen). k = correctie voor wind/temperatuur (1 = geen).
function hazardClubs(lo,hi,k){
  k=k||1;const list=playable(),tot=c=>+c.total||+c.carry;
  const over=list.find(c=>c.carry>=(hi+10)*k)||null;
  const shorter=list.filter(c=>tot(c)<=(lo-10)/k&&!/putter/i.test(c.name));
  return{over,under:shorter.length?shorter[shorter.length-1]:null};
}
// Waarden van Baan overnemen in "Slag: zelf rekenen": afstand, wind (afgerond op 8 richtingen en 4 sterktes),
// temperatuur, hoogte, ligging en vlag. Zo geeft Slag (bijna) hetzelfde advies als Baan.
function copyFromBaan(){
  const h=curHole();if(!h)return false;
  const g=gpsInfo(),onHole=g&&!g.far,gc=greenCenter(h),from=onHole?me():h.line[0];
  const center=onHole?g.center:dist(from,gc);
  const pin=ui.pin||"mid";
  ui.dist=r(pin==="front"?(onHole?Math.min(g.center,g.front+5):center-6):pin==="back"?(onHole?Math.max(g.center,g.back-5):center+6):center);
  ui.wdx=0;ui.wdy=0;
  if(live.wx&&live.wx.spd>=3){
    const b=brg(from,gc),rel=((live.wx.dir+180)-b)*D,s=live.wx.spd,head=-Math.cos(rel)*s,side=Math.sin(rel)*s,t=s*0.38;
    ui.wdy=head>t?-1:head<-t?1:0;ui.wdx=side>t?1:side<-t?-1:0;
    const n=(ui.wdx&&ui.wdy)?Math.SQRT1_2:1,along=ui.wdy?Math.abs(head):Math.abs(side);
    let best=0;WINDS.forEach((w,i)=>{if(Math.abs(w.v*n-along)<Math.abs(WINDS[best].v*n-along))best=i;});ui.wind=best;
  }
  if(live.wx)ui.temp=r(live.wx.temp);
  ui.elev=onHole&&live.elevMe!=null&&live.elevGreen[ui.hole]!=null?r(live.elevGreen[ui.hole]-live.elevMe):0;
  if(!onHole)ui.lie="tee";
  ui.slagNote=`Overgenomen van hole ${holeName(h)} ${onHole?"vanaf jouw GPS-plek":"vanaf de tee"}. De wind is afgerond op 8 richtingen, dus het advies kan iets afwijken van Baan.`;
  return true;
}
// Advies voor de hole: slagenplan, tips, uitleg en hindernissen. Geeft gegevens terug (geen HTML-opmaak van het
// scherm); view-baan.js maakt er het blok op Baan van. Tips en uitleg mogen <b> bevatten: tekst erin is ontsmet.
function holeAdvice(h,g){
  lastPlan=null;
  const list=playable();if(!list.length)return null;
  const onHole=g&&!g.far,gc=greenCenter(h),from=onHole?me():h.line[0];
  const d=onHole?g.center:dist(from,gc);
  const b=brg(from,gc);
  let head=0,side=0,spd=0;
  if(live.wx){const rel=((live.wx.dir+180)-b)*D;spd=live.wx.spd;head=-Math.cos(rel)*spd;side=Math.sin(rel)*spd;}
  const temp=live.wx?live.wx.temp:ui.temp;
  const elev=onHole&&live.elevMe!=null&&live.elevGreen[ui.hole]!=null?live.elevGreen[ui.hole]-live.elevMe:0;
  const plays=d*(1+(head>0?head*0.006:head*0.0035)+(20-temp)*0.0015)+elev;
  const tot=c=>+c.total||+c.carry;
  const longest=list[list.length-1];
  const path=playPath(h,from,onHole),hz=hazardsAlong(path);
  const viaPath=lineLen(path)*(plays/Math.max(d,1)); // lengte langs de bocht, met dezelfde correcties
  const tips=[],steps=[];
  // Met GPS op de hole rekent alles vanaf jouw plek (ook na je afslag); anders vanaf de tee
  const where=onHole?"vanaf jouw plek":"vanaf de tee";
  // Vanaf de fairway geen driver
  const fw=list.filter(x=>!/driver/i.test(x.name));const fwy=fw.length?fw:list;
  // Ligging telt alleen voor de slag die je nu slaat (op de hole, met GPS); op de tee is de ligging altijd goed
  const lie=onHole?(ui.lie||"fairway"):"tee",lf=LIES[lie]?LIES[lie].f:1;
  const t1=c=>tot(c)*lf;
  if(onHole&&lie==="deep")tips.push("Zware rough: het gras grijpt de club. Kies een club met loft (7-ijzer of korter) en speel terug naar de fairway.");
  else if(onHole&&lie==="bunker")tips.push("Fairwaybunker: geen houten of hybride. Sta stevig, bal iets naar achteren en raak eerst de bal.");
  else if(onHole&&lie==="rough")tips.push("Lichte rough: de bal kan 'flieren' (minder spin, meer uitrol). Mik iets korter.");
  if(plays<=longest.carry+5||h.par===3){
    const p=pickClub(plays,lf);
    steps.push({lbl:"Approach",club:p.club.name,txt:`speelt als ${r(plays)} m · midden green`});
    if(p.short)tips.push("Buiten bereik: leg op naar je favoriete afstand.");
  }else{
    // Eerste slag zo ver mogelijk, maar niet in een hindernis die op landingsafstand ligt
    let pool=onHole?fwy:list;
    // Uit zware rough alleen clubs met loft (7-ijzer en korter); uit een fairwaybunker geen houten of hybrides
    if(lie==="deep"){const k7=CATALOG.findIndex(x=>x.name==="7-ijzer");const lofted=pool.filter(c=>!/driver|hout|hybride/i.test(c.name)&&clubRank(c)>=k7);if(lofted.length)pool=lofted;}
    else if(lie==="bunker"){const irons=pool.filter(c=>!/driver|hout|hybride/i.test(c.name));if(irons.length)pool=irons;}
    let c=pool[pool.length-1];const first=c;
    // Hindernis op landingsafstand (±10 m): op je lijn, of water binnen 15 m naast je lijn
    const inZone=x=>hz.find(z=>!z.green&&z.lo-10<t1(x)&&z.hi+10>t1(x)&&(z.side==="voor"||(z.t==="water"&&z.close<15)));
    let blocker=inZone(c);
    if(blocker){const safe=pool.filter(x=>t1(x)<blocker.lo-10&&t1(x)>=0.55*t1(first));if(safe.length)c=safe[safe.length-1];else blocker=null;}
    // Vanaf de fairway: blijft er na de langste slag maar een lastig halve-slagje over? Leg dan op naar je favoriete afstand
    let layFirst=false;
    if(onHole&&!blocker){const total=Math.max(plays,viaPath),rest=total-t1(c);
      if(rest>3&&rest<bag.fav-30){const want=total-bag.fav;const cc=pool.reduce((a,x)=>Math.abs(t1(x)-want)<Math.abs(t1(a)-want)?x:a,pool[0]);
        if(t1(cc)<t1(c)){tips.push(`Met een ${esc(c.name)} hou je maar ±${r(rest)} m over: een halve slag die lastig te doseren is. Leg liever op met een ${esc(cc.name)}, dan sla je een volle approach van ±${bag.fav} m.`);c=cc;layFirst=true;}}}
    steps.push({lbl:layFirst?"Layup":onHole?"Volgende slag":"Afslag",club:c.name,txt:`±${r(t1(c))} m${lf<1?" (ligging)":""}`,dist:t1(c)});
    if(blocker)tips.push(`${blocker.t==="water"?"Water":"Bunker"} ${blocker.side==="voor"?"op je lijn":blocker.side} op ${r(blocker.lo)}–${r(blocker.hi)} m: daarom ${esc(c.name)} in plaats van ${esc(first.name)}.`);
    // Vervolgslagen: layup naar je favoriete afstand als de green nog te ver is, daarna de approach
    let left=Math.max(plays,viaPath)-t1(c);
    while(left>3&&steps.length<5){
      const maxC=fwy[fwy.length-1];
      if(left<=maxC.carry+3){const p=pickClub(left,1);steps.push({lbl:"Approach",club:p.club.name,txt:`±${r(left)} m · midden green`,dist:left});left=0;}
      else{
        // Layup: laat je favoriete afstand over. Past dat niet, dan zo ver mogelijk.
        const want=left-bag.fav;let cc=maxC;
        if(want<tot(maxC)){cc=fwy.reduce((a,x)=>Math.abs(tot(x)-want)<Math.abs(tot(a)-want)?x:a,fwy[0]);}
        const dd=Math.min(tot(cc),left);
        steps.push({lbl:"Layup",club:cc.name,txt:`±${r(dd)} m · laat ±${r(left-dd)} m over`,dist:dd});left-=dd;}
    }
  }
  // Waarom deze club: hoeveel meter wind, temperatuur en hoogte schelen, en wat dat in clubs betekent
  let why=null;
  {const ai=steps.findIndex(s=>s.lbl==="Approach");
   if(ai>=0){
    const a=steps[ai],windPct=head>0?head*0.006:head*0.0035,tempPct=(20-temp)*0.0015;
    const direct=ai===0,el=direct?elev:0;
    const playsA=direct?plays:(a.dist||0);
    const base=direct?d:Math.max(0,playsA/(1+windPct+tempPct));
    const wM=base*windPct,tM=base*tempPct;
    const lfA=direct?lf:1;
    const pl=playable(),c0=pickClub(base,1).club,c1=pickClub(playsA,lfA).club;
    const diff=pl.indexOf(c1)-pl.indexOf(c0);
    const parts=[];
    if(Math.abs(wM)>=1)parts.push(`${head>0?"tegenwind":"meewind"} ${r(Math.abs(head))} km/u ${sgn(wM)} m`);
    if(Math.abs(tM)>=1)parts.push(`${temp<20?"koude":"warme"} lucht (${r(temp)}°C) ${sgn(tM)} m`);
    if(Math.abs(el)>=1)parts.push(`green ${Math.abs(r(el))} m ${el>0?"hoger":"lager"} ${sgn(el)} m`);
    if(lfA<1)parts.push(`ligging (${LIES[lie].n.toLowerCase()}) ${r((1-lfA)*100)}% minder ver`);
    const lines=[];
    lines.push(`Het midden van de green ligt op <b>${r(base)} m</b>${direct?(onHole?" van jou":" van de tee"):" na je vorige slag"}.${parts.length?` Correcties: ${parts.join(", ")}. Daardoor speelt deze slag als <b>${r(playsA)} m</b>.`:" Er zijn geen correcties van betekenis."}`);
    const nw=n=>n===1?"één club":(["","","twee","drie","vier"][n]||n)+" clubs";
    if(diff>0)lines.push(`Zonder deze omstandigheden zou je een <b>${esc(c0.name)}</b> slaan. Nu neem je <b>${nw(diff)} meer</b>: een ${esc(c1.name)}.`);
    else if(diff<0)lines.push(`Zonder deze omstandigheden zou je een <b>${esc(c0.name)}</b> slaan. Nu neem je <b>${nw(-diff)} minder</b>: een ${esc(c1.name)}.`);
    else if(parts.length)lines.push(`Dat verandert je club niet: de <b>${esc(c1.name)}</b> blijft goed.`);
    if(head>=5)lines.push("Tegenwind remt de bal en laat hem hoger klimmen, zodat hij korter landt. Vuistregel: per ±15 km/u tegenwind één club meer. Zwaai rustig en houd de bal laag: hard slaan geeft meer spin en dan klimt de bal nog meer.");
    else if(head<=-5)lines.push("Meewind draagt de bal verder, maar hij spint minder en rolt na de landing verder door. Vuistregel: per ±20 km/u meewind één club minder, en mik iets korter op de green.");
    if(temp<12)lines.push("Koude lucht is dichter en een koude bal veert minder: hij komt minder ver dan in de zomer.");
    else if(temp>25)lines.push("In warme lucht vliegt de bal iets verder.");
    // Vlagpositie: het advies mikt op het midden van de green; laat zien wat het op de vlag zou zijn
    if(direct&&ui.pin&&ui.pin!=="mid"){
      const fD=onHole&&g?(ui.pin==="front"?Math.min(g.center,g.front+5):Math.max(g.center,g.back-5)):(ui.pin==="front"?base-6:base+6);
      const cF=pickClub(playsA*(fD/Math.max(base,1)),lfA).club;
      lines.push(`Vlag ${ui.pin==="front"?"voor":"achter"} op de green: tot de vlag is het ±${r(fD)} m${cF!==c1?` (een ${esc(cF.name)})`:""}. Mik toch op het midden: ${ui.pin==="front"?"te kort is bij een vlag voor meestal de grootste straf":"achter de green is het vaak lastig terugchippen"}.`);
    }
    why={club:c1.name,diff,lines};
   }}
  // Approach: waar mik je op de green, gezien de hindernissen eromheen
  const gs=hz.filter(z=>z.green);
  if(gs.length&&steps.some(s=>s.lbl==="Approach")){
    const L=gs.some(z=>z.side==="links"),R=gs.some(z=>z.side==="rechts"),V=gs.some(z=>z.side==="voor"&&z.t==="water");
    tips.push(V?"Approach: water voor de green. Neem genoeg club; liever iets te lang dan te kort.":L&&!R?"Approach: hindernis links van de green, mik op de rechterhelft.":R&&!L?"Approach: hindernis rechts van de green, mik op de linkerhelft.":"Approach: hindernissen aan beide kanten, mik precies op het midden.");
  }
  const club=steps[0].club;
  // Plan bewaren voor de kaart: landingspunten langs de speellijn, de laatste slag eindigt in het midden van de green
  {const L=lineLen(path),scale=Math.max(plays,viaPath)>0?L/Math.max(plays,viaPath):1;let cum=0;
   lastPlan={h,from,path,gc,marks:steps.map((s,i)=>{const last=i===steps.length-1;cum=last?L:Math.min(L-20,cum+(s.dist||0)*scale);return{m:cum,club:s.club,lbl:s.lbl,last,no:i+1};})};}
  const reach=onHole?d:Math.min(plays,tot(list.find(x=>x.name===club)||longest));
  const drift=side*0.003*reach;
  if(spd>=3)tips.push(`Wind ${r(spd)} km/u, ${windName({head,side,kmh:spd}).toLowerCase()}${Math.abs(drift)>=3?`: mik ~${r(Math.abs(drift))} m ${drift>0?"links":"rechts"}`:""}.`);
  hz.filter(z=>z.hi>35&&!z.green&&!tips.some(t=>t.includes(`${r(z.lo)}–${r(z.hi)} m`))).slice(0,3).forEach(z=>{const nm=z.t==="water"?"Water":"Bunker";
    if(z.green)return;
    else if(z.side==="voor"&&z.hi-z.lo<=60){
      // Automatisch: welke club komt er (met wind en temperatuur) veilig overheen, en welke blijft er veilig voor?
      const hc=hazardClubs(z.lo,z.hi,d>0?plays/d:1);
      tips.push(`${nm} op je lijn ${r(z.lo)}–${r(z.hi)} m: eroverheen ${hc.over?`met een <b>${esc(hc.over.name)}</b> of langer`:"lukt met geen enkele club"}, ervoor blijven ${hc.under?`met een <b>${esc(hc.under.name)}</b> of korter`:"lukt niet"} (10 m marge).`);}
    else if(z.side==="voor")tips.push(`${nm} langs je lijn van ${r(z.lo)} tot ${r(z.hi)} m ${where}.`);
    else tips.push(`${nm} ${z.side} op ${r(z.lo)}–${r(z.hi)} m ${where}.`);});
  // k: hoeveel langer (of korter) de slagen spelen door wind en temperatuur, voor de hindernislijst
  return{steps,tips:tips.slice(0,5),why,onHole,where,lie,d,hz,k:d>0?plays/d:1};
}
