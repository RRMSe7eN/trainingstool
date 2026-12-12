/* Mijn Caddy - bag.js
   Tas: speelbare clubs, foute metingen, sorteren, schattingen, merken, gemeten slagen en tasadvies. */
"use strict";
const allWithCarry=()=>bag.clubs.filter(c=>+c.carry>0&&c.inBag!==false).slice().sort((a,b)=>a.carry-b.carry);
// Een club die duidelijk korter gaat dan een club die normaal veel korter is (bijv. 3-hout korter dan je PW) is waarschijnlijk een foute meting
function outliers(){
  const out={};
  const typ=c=>{const t=CATALOG.find(x=>sameName(x.name,c.name));return t?t.carry:null;};
  const ib=bag.clubs.filter(c=>c.inBag!==false);
  ib.forEach(a=>{const ta=typ(a);if(!ta||!(+a.carry>0))return;
    const beat=ib.filter(b=>{const tb=typ(b);return b!==a&&tb&&tb<=ta-20&&+b.carry>+a.carry+5;}).sort((x,y)=>typ(x)-typ(y));
    if(beat.length)out[a.id]=beat[0];});
  return out;
}
const playable=()=>{const o=outliers();return allWithCarry().filter(c=>!o[c.id]);};
// Volgorde zoals in een tas: driver, houten, hybrides, ijzers, wedges, putter. Eigen clubs komen op de plek die bij hun afstand past.
function clubRank(c){
  const i=CATALOG.findIndex(x=>sameName(x.name,c.name));
  if(i>=0)return i;
  const j=CATALOG.findIndex(x=>x.carry>0&&x.carry<(+c.carry||0));
  return j>=0?j-0.5:CATALOG.length-1.5;
}
function sortByClub(){bag.clubs.sort((x,y)=>clubRank(x)-clubRank(y));}
function sortByCarry(){bag.clubs.sort((x,y)=>(+y.carry||-1)-(+x.carry||-1));}
function sortBag(){if(!bag.manual)sortByClub();}
function estimate(opt){
  // Schat de afstand van een nieuwe club op basis van hoe ver jij met je huidige clubs slaat t.o.v. een gemiddelde speler
  const ratios=bag.example?[]:bag.clubs.map(c=>{const t=CATALOG.find(x=>sameName(x.name,c.name));return t&&t.carry>0&&+c.carry>0?c.carry/t.carry:null;}).filter(Boolean).sort((a,b)=>a-b);
  const f=ratios.length?ratios[Math.floor(ratios.length/2)]:1;
  return{carry:r(opt.carry*f),total:r(opt.total*f)};
}
const brandAbbr=b=>{const k=Object.keys(BRAND_ABBR).find(x=>sameName(x,b));return k?BRAND_ABBR[k]:String(b).replace(/[^A-Za-z0-9]/g,"").slice(0,3).toUpperCase();};
/* ---------- Slagen bijhouden met GPS ---------- */
// ui.shot = lopende slag {start,clubId,name,hole,t}; bag.shots = vastgelegde slagen
const shotClubs=()=>bag.clubs.filter(c=>c.inBag!==false&&+c.carry>0&&!/putter/i.test(c.name));
function shotWatch(){
  const s=ui.shot;if(!s||!live.pos||live.prompt)return;
  const p=me(),now=Date.now();
  live.track=(live.track||[]).concat([{p,t:now}]).filter(x=>now-x.t<30000);
  if(live.askedAt&&dist(live.askedAt,p)<15)return; // hier al gevraagd
  if(dist(s.start,p)<20||live.pos.acc>25)return;
  // Stilstaan: de laatste ±10 seconden binnen 6 m van elkaar
  const recent=live.track.filter(x=>now-x.t<15000);
  if(recent.length>=3&&now-recent[0].t>=9000&&recent.every(x=>dist(x.p,p)<6)){live.prompt=true;live.askedAt=p;}
}
// Voorstel voor de score: gemeten slagen van vandaag op deze hole + 2 putts
function scoreSuggestion(holeIdx){
  const today=new Date().toISOString().slice(0,10);
  const n=(bag.shots||[]).filter(s=>s.hole===holeIdx&&s.date===today).length;
  if(!n)return null;
  return{score:n+2,hint:`Je hebt ${n} slag${n>1?"en":""} gemeten op deze hole. Met 2 putts is dat ${n+2}; pas aan als het anders was.`};
}
function clubStats(c){
  const all=(bag.shots||[]).filter(s=>s.club===c.id&&sameName(s.name,c.name));
  const good=all.filter(s=>s.q==="good").slice(-10);
  const avg=good.length?good.reduce((a,s)=>a+s.d,0)/good.length:null;
  return{n:all.length,good:good.length,bad:all.filter(s=>s.q==="bad").length,avg};
}
function startShot(){
  if(!live.pos||live.pos.acc>30){ui.shotMsg="Nog geen nauwkeurige GPS-positie. Wacht even en probeer opnieuw.";render();return;}
  const c=bag.clubs.find(x=>x.id===ui.shotClub)||shotClubs()[0];if(!c)return;
  ui.shot={start:me(),clubId:c.id,name:c.name,hole:ui.hole,t:Date.now()};
  live.prompt=false;live.askedAt=null;live.track=[];ui.shotMsg=null;ui.lastShot=null;persist();render();
}
function recordShot(q){
  const s=ui.shot;if(!s)return;
  const end=live.askedAt||me();if(!end)return;
  const d=r(dist(s.start,end));
  bag.shots=(bag.shots||[]).concat([{club:s.clubId,name:s.name,d,q,hole:s.hole,date:new Date().toISOString().slice(0,10)}]).slice(-500);
  let msg=`${s.name}: ${d} m, ${q==="good"?"goede slag":"mislukte slag"} opgeslagen.`;
  // Leren: na 3 goede slagen wordt de totale afstand het gemiddelde van je laatste 10 goede slagen
  const c=bag.clubs.find(x=>x.id===s.clubId);
  if(q==="good"&&c&&bag.autoLearn!==false){
    const st=clubStats(c);
    if(st.good>=3&&st.avg){const old=+c.total||+c.carry,ratio=+c.total>0&&+c.carry>0?c.carry/c.total:0.93;
      c.total=r(st.avg);c.carry=r(st.avg*ratio);
      if(c.total!==old)msg+=` ${c.name} bijgewerkt: totaal ${old} → ${c.total} m (gemiddelde van ${st.good} goede slagen).`;}
    else if(c)msg+=` Nog ${3-st.good} goede slag${3-st.good>1?"en":""} met deze club, dan past de app je afstand aan.`;
  }
  ui.lie="fairway"; // nieuwe plek: ligging opnieuw kiezen als die anders is
  ui.lastShot={msg};ui.shot=null;live.prompt=false;live.askedAt=null;live.track=[];persist();render();
}
/* ---------- Tasadvies: welke clubs neem je mee voor deze ronde ---------- */
function bagAdvice(){
  if(!course||!course.holes||!course.holes.length)return null;
  const holes=course.holes;
  const tot=c=>+c.total||+c.carry;
  // Alle clubs die je hebt (ook "niet in mijn tas"), zonder putter en zonder duidelijk foute metingen
  const all=bag.clubs.filter(c=>+c.carry>0&&!/putter/i.test(c.name));
  const typ=c=>{const t=CATALOG.find(x=>sameName(x.name,c.name));return t?t.carry:null;};
  const odd=new Set(all.filter(a=>{const ta=typ(a);return ta&&all.some(b=>{const tb=typ(b);return b!==a&&tb&&tb<=ta-20&&+b.carry>+a.carry+5;});}).map(c=>c.id));
  const cand=all.filter(c=>!odd.has(c.id)).sort((a,b)=>a.carry-b.carry);
  if(!cand.length)return null;
  const pick=d=>cand.find(c=>c.carry>=d-2)||cand[cand.length-1];
  const longest=cand[cand.length-1];
  const fwy=cand.filter(c=>!/driver/i.test(c.name));const fw=fwy.length?fwy:cand;
  const use={};const add=(c,role)=>{use[c.id]=use[c.id]||{tee:0,layup:0,appr:0};use[c.id][role]++;};
  holes.forEach(h=>{
    const L=h.len||0;if(!L)return;
    if(h.par===3||L<=longest.carry+5){add(pick(L),"appr");return;}
    add(longest,"tee");let left=L-tot(longest),n=0;
    while(left>3&&n<4){n++;
      const maxC=fw[fw.length-1];
      if(left<=maxC.carry+3){add(pick(left),"appr");left=0;}
      else{const want=left-bag.fav;let c=maxC;if(want<tot(maxC))c=fw.reduce((a,x)=>Math.abs(tot(x)-want)<Math.abs(tot(a)-want)?x:a,fw[0]);add(c,"layup");left-=Math.min(tot(c),left);}
    }
  });
  const keep=new Set(Object.keys(use));
  // Korte spel: altijd je wedge met de meeste loft (bunker, chippen) en je putter
  if(cand.length)keep.add(cand[0].id);
  bag.clubs.filter(c=>/putter/i.test(c.name)).forEach(c=>keep.add(c.id));
  // Gaten opvullen: tussen twee clubs die je nodig hebt meer dan 20 m? Neem een club mee die daartussen valt, voor slagen tussen de afstanden in
  const kept=()=>cand.filter(c=>keep.has(c.id));
  let k=kept();
  for(let i=1;i<k.length;i++){const gap=k[i].carry-k[i-1].carry;if(gap>20){const mid=cand.find(c=>!keep.has(c.id)&&c.carry>k[i-1].carry+6&&c.carry<k[i].carry-6);if(mid){keep.add(mid.id);k=kept();i=0;}}}
  // Maximaal 14 clubs: minst gebruikte vallen af
  let list=bag.clubs.filter(c=>keep.has(c.id));
  if(list.length>14){const score=c=>{const u=use[c.id];return u?u.tee+u.layup+u.appr:0;};list=list.sort((a,b)=>score(b)-score(a)).slice(0,14);}
  const keepIds=new Set(list.map(c=>c.id));
  const why=c=>{const u=use[c.id];if(/putter/i.test(c.name))return"putten";if(!u)return c.id===cand[0].id?"bunker en chippen rond de green":"vult een gat tussen je afstanden";
    const p=[];if(u.tee)p.push(`afslag op ${u.tee} hole${u.tee>1?"s":""}`);if(u.layup)p.push(`layup ${u.layup}×`);if(u.appr)p.push(`approach ${u.appr}×`);return p.join(", ");};
  const leave=bag.clubs.filter(c=>!keepIds.has(c.id)).map(c=>({c,reason:odd.has(c.id)?"gemeten afstand klopt waarschijnlijk niet (korter dan clubs die normaal korter zijn)":+c.carry>0?"niet nodig op deze holes":"geen afstand ingevuld"}));
  return{holes:holes.length,take:bag.clubs.filter(c=>keepIds.has(c.id)).map(c=>({c,why:why(c)})),leave,keepIds};
}
