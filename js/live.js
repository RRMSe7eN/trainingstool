/* Mijn Caddy - live.js
   Live: GPS, weer, hoogte en afstanden tot de green. */
"use strict";
/* ================= Live: GPS ================= */
function startGps(){
  if(!("geolocation" in navigator)){live.gpsErr="Deze browser heeft geen GPS.";render();return;}
  if(live.watch!=null)return;
  live.gpsErr=null;
  live.watch=navigator.geolocation.watchPosition(onPos,err=>{
    live.gpsErr=err.code===1?"Locatie geweigerd. Zet het aan via Instellingen › Privacy en beveiliging › Locatievoorzieningen › Safari-websites › Bij gebruik van app, en open de app opnieuw.":"Geen GPS-signaal. Probeer het buiten opnieuw.";
    if(err.code===1){navigator.geolocation.clearWatch(live.watch);live.watch=null;}
    gpsPill();softRender();
  },{enableHighAccuracy:true,maximumAge:2000,timeout:25000});
  gpsPill();
}
function onPos(p){
  live.pos={lat:p.coords.latitude,lon:p.coords.longitude,acc:p.coords.accuracy,t:Date.now()};
  live.gpsErr=null;gpsPill();
  checkTee();ensureElev();ensureWeather();shotWatch();softRender();
}
function gpsPill(){
  const d=document.getElementById("gpsDot"),t=document.getElementById("gpsTxt");
  if(live.pos&&Date.now()-live.pos.t<60000){d.className="dot ok";t.textContent="GPS ±"+r(live.pos.acc)+" m";}
  else if(live.gpsErr){d.className="dot bad";t.textContent="GPS fout";}
  else if(live.watch!=null){d.className="dot";t.textContent="GPS zoeken…";}
  else{d.className="dot";t.textContent="GPS uit";}
}
const me=()=>live.pos?[live.pos.lat,live.pos.lon]:null;

/* ================= Live: weer & hoogte (Open-Meteo) ================= */
async function ensureWeather(force){
  const at=me()||(course&&course.center);
  if(!at)return;
  if(live.wxBusy||(!force&&Date.now()-live.wxAt<10*60000))return;
  live.wxBusy=true;softRender();
  try{
    const res=await fetch(`${METEO}forecast?latitude=${at[0].toFixed(4)}&longitude=${at[1].toFixed(4)}&current=temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=kmh&timezone=auto`);
    const j=await res.json();const c=j.current;
    live.wx={temp:c.temperature_2m,spd:c.wind_speed_10m,dir:c.wind_direction_10m,gust:c.wind_gusts_10m,time:c.time};
    live.wxAt=Date.now();live.wxErr=null;
  }catch(e){live.wxErr="Weer ophalen lukte niet.";}
  live.wxBusy=false;softRender();
}
async function ensureElev(){
  const h=curHole(),p=me();
  if(!h||!p||live.elevBusy)return;
  const gc=greenCenter(h);
  const needG=live.elevGreen[ui.hole]==null;
  const needMe=!live.elevMeAt||dist(live.elevMeAt.pt,p)>20&&Date.now()-live.elevMeAt.t>15000;
  if(!needG&&!needMe)return;
  live.elevBusy=true;
  const hole=ui.hole;
  try{
    const res=await fetch(`${METEO}elevation?latitude=${p[0].toFixed(5)},${gc[0].toFixed(5)}&longitude=${p[1].toFixed(5)},${gc[1].toFixed(5)}`);
    const j=await res.json();
    if(Array.isArray(j.elevation)){live.elevMe=j.elevation[0];live.elevMeAt={pt:p,t:Date.now()};live.elevGreen[hole]=j.elevation[1];}
  }catch(e){}
  live.elevBusy=false;softRender();
}

/* ================= Hole & GPS-afstanden ================= */
const curHole=()=>course&&course.holes.length?course.holes[Math.min(ui.hole,course.holes.length-1)]:null;
const greenCenter=h=>h.gfix?h.gfix:h.green?centroid(h.green):h.line[h.line.length-1];
function setHole(i){
  const n=course&&course.holes.length?course.holes.length:round.holes.length;
  ui.hole=Math.max(0,Math.min(n-1,i));live.tap=null;live.suggest=null;live.placeGreen=false;live.placeTee=false;
  ui.lie="fairway";ui.pin="mid"; // nieuwe hole: ligging en vlag opnieuw instellen
  const h=curHole();if(h){ui.planLen=r(h.len);ui.planPar=Math.min(5,Math.max(3,h.par));}
  persist();ensureElev();
}
function gpsInfo(){
  const h=curHole(),p=me();if(!h||!p)return null;
  const c=greenCenter(h),dc=dist(p,c),bc=brg(p,c);
  let front=dc,back=dc;
  if(h.green){front=Infinity;back=-Infinity;h.green.forEach(v=>{const a=dist(p,v)*Math.cos((brg(p,v)-bc)*D);if(a<front)front=a;if(a>back)back=a;});}
  return{center:dc,front:Math.max(0,front),back,bearing:bc,far:dc>650};
}
function checkTee(){
  if(!course)return;const p=me();if(!p)return;
  const cur=curHole();
  if(cur&&dist(p,greenCenter(cur))<40){live.suggest=null;return;}
  // Bij twee keer rond: voorkeur voor de eerstvolgende hole met deze tee
  const cand=course.holes.map((h,i)=>i).filter(i=>i!==ui.hole&&dist(p,course.holes[i].line[0])<30);
  let s=cand.find(i=>i>ui.hole);if(s==null)s=cand.length?cand[0]:null;
  live.suggest=s;
}
// Slag is altijd "zelf rekenen": de live GPS-berekening staat in het advies op Baan (advice.js → quickAdvice)
const autoOn=()=>null;

