/* Mijn Caddy - events.js
   Alle knoppen en invoer: wat er gebeurt als je tikt of typt. Rekenwerk staat in de andere bestanden;
   hier wordt alleen de toestand aangepast en het scherm opnieuw getekend. */
"use strict";
// Naar een volgende hole (of ronde afronden): heeft de huidige hole nog geen score, vraag die dan eerst
function goToHole(to){
  const cur=round.holes[Math.min(ui.hole,round.holes.length-1)];
  if(cur&&cur.score==null&&ui.tab!=="ronde"){
    const sug=scoreSuggestion(ui.hole);
    ui.sheet={from:ui.hole,to,score:sug?sug.score:null,putts:sug?2:null,fw:cur.fw||null,hint:sug?sug.hint:null};ui.sheetAnim=true;
    render();return;
  }
  ui.sheet=null;
  if(to==null){ui.tab="ronde";persist();render();window.scrollTo(0,0);return;}
  setHole(to);render();window.scrollTo(0,0);
}
function saveSheet(){
  const s=ui.sheet;if(!s||s.score==null)return;
  const h=round.holes[s.from];if(!h)return;
  h.score=s.score;h.putts=s.putts;if(h.par>3)h.fw=s.fw;
  persist();
  const to=s.to;ui.sheet=null;
  // Laatste hole: ronde afronden en meteen bewaren bij Eerdere rondes
  if(to==null){if(archiveRound())ui.roundMsg="Ronde afgerond en bewaard bij Eerdere rondes.";ui.tab="ronde";render();window.scrollTo(0,0);return;}
  setHole(to);render();window.scrollTo(0,0);
}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&ui.sheet){ui.sheet=null;render();}});
// Als je stilstaat stuurt de iPhone weinig nieuwe posities; daarom elke 4 s even controleren
setInterval(()=>{if(ui.shot&&live.pos&&!live.prompt){shotWatch();if(live.prompt)render();else softRender();}},4000);
/* ================= Interactie ================= */
document.querySelector("nav.tabs").addEventListener("click",e=>{const b=e.target.closest("[data-tab]");if(!b)return;ui.tab=b.dataset.tab;ui.armed=null;ui.picking=null;ui.pickQ="";ui.swapMsg=null;persist();render();window.scrollTo(0,0);});
view.addEventListener("click",e=>{
  if(e.target.closest("#mapsvg")){mapTap(e);return;}
  if(e.target.classList.contains("sheet-bg")){ui.sheet=null;render();return;}
  const t=e.target.closest("button");if(!t||t.disabled)return;
  if(t.dataset.hist){ui.histOpen=ui.histOpen===t.dataset.hist?null:t.dataset.hist;ui.armedRound=null;render();return;}
  if(t.dataset.delround){const id=t.dataset.delround;if(ui.armedRound===id){deleteRound(id);ui.armedRound=null;ui.histOpen=null;}else ui.armedRound=id;render();return;}
  if(t.dataset.sheet&&ui.sheet){const k=t.dataset.sheet,v=t.dataset.val;ui.sheet[k]=k==="fw"?(ui.sheet.fw===v?null:v):+v;
    if(k==="score"&&ui.sheet.putts==null)ui.sheet.putts=2;render();return;}
  if(t.dataset.loop!=null){ui.loopSel=[t.dataset.loop];persist();render();return;}
  if(t.dataset.course){const c=live.search&&live.search[+t.dataset.course];if(c){ui.chooser=false;loadCourse(c);}return;}
  if(t.dataset.step){ui.dist=clampInt(ui.dist+ +t.dataset.step,1,600,140);persist();render();return;}
  if(t.dataset.set){
    const k=t.dataset.set,v=t.dataset.val,h=round.holes[Math.min(ui.hole,round.holes.length-1)];
    if(k==="par")h.par=+v;
    else if(k==="fw")h.fw=h.fw===v?null:v;
    else if(k==="wind"||k==="planPar")ui[k]=+v;
    else if(k==="loop2"){const p=(ui.loopSel||[])[0];ui.loopSel=v===p?[p]:[p,v];}
    else ui[k]=v;
    persist();render();return;
  }
  if(t.dataset.wind){const[x,y]=t.dataset.wind.split(",").map(Number);ui.wdx=x;ui.wdy=y;persist();render();return;}
  if(t.dataset.hole){setHole(+t.dataset.hole);render();return;}
  if(t.dataset.inc){
    const[f,d]=t.dataset.inc.split(":");const h=round.holes[Math.min(ui.hole,round.holes.length-1)];
    if(h[f]==null)h[f]=f==="score"?h.par:2;else h[f]=Math.max(f==="score"?1:0,Math.min(15,h[f]+ +d));
    if(f==="putts"&&h.score!=null&&h.putts>h.score)h.score=h.putts;
    persist();render();return;
  }
  if(t.dataset.move){const c=bag.clubs.find(x=>x.id===t.dataset.move);if(c){c.inBag=c.inBag===false;ui.flash=c.id;
      ui.swapMsg=c.inBag?`${c.name} zit nu in je tas.`:`${c.name} staat nu bij 'niet in mijn tas'.`;persist();}
    ui.picking=null;render();ui.flash=null;return;}
  if(t.dataset.setbrand!=null){const c=bag.clubs.find(x=>x.id===ui.picking);if(c){c.brand=t.dataset.setbrand;ui.flash=c.id;persist();}ui.picking=null;ui.pickQ="";render();ui.flash=null;return;}
  if(t.dataset.picking){openPicker(ui.picking===t.dataset.picking?null:t.dataset.picking);return;}
  if(t.dataset.pick){applyPick(t.dataset.pick,false);return;}
  if(t.dataset.pickcustom){applyPick(ui.pickQ,true);return;}
  if(t.dataset.del){const id=t.dataset.del;if(ui.armed===id){bag.clubs=bag.clubs.filter(c=>c.id!==id);ui.armed=null;bag.example=false;persist();}else ui.armed=id;render();return;}
  const a=t.dataset.act;
  if(a==="nearby")findNearby();
  if(a==="searchName")searchName(document.getElementById("q").value);
  if(a==="gps")startGps();
  const pickLoops=()=>{course.picked=false;if(course.loops.length===1)ui.loopSel=[course.loops[0]];saveCourse();};
  if(a==="chooser"){if(round.holes.some(x=>x.score!=null))ui.confirmCourse="chooser";else{ui.chooser=true;live.search=null;}render();}
  if(a==="loops"){if(round.holes.some(x=>x.score!=null))ui.confirmCourse="loops";else pickLoops();render();}
  if(a==="chooserYes"){if(ui.confirmCourse==="loops")pickLoops();else{ui.chooser=true;live.search=null;}ui.confirmCourse=false;render();}
  if(a==="startLoops"&&selectedHoles().length){startRound();render();window.scrollTo(0,0);}
  if(a==="chooserNo"){ui.confirmCourse=false;render();}
  if(a==="chooserBack"){ui.chooser=false;render();}
  if(a==="takeSuggest"&&live.suggest!=null){goToHole(live.suggest);}
  if(a==="finishRound"){goToHole(null);}
  if(a==="sheetSave"){saveSheet();}
  if(a==="sheetSkip"){const to=ui.sheet&&ui.sheet.to;ui.sheet=null;if(to==null){ui.tab="ronde";persist();render();window.scrollTo(0,0);}else{setHole(to);render();window.scrollTo(0,0);}}
  if(a==="sheetClose"){ui.sheet=null;render();}
  if(a==="clearTap"){live.tap=null;render();}
  if(a==="refreshWx"){live.wxErr=null;ensureWeather(true);}
  if(a==="shotStart")startShot();
  if(a==="shotGood")recordShot("good");
  if(a==="shotBad")recordShot("bad");
  if(a==="shotNo"){live.prompt=false;render();}
  if(a==="shotHere"){if(me()){live.askedAt=me();live.prompt=true;}render();}
  if(a==="shotCancel"){ui.shot=null;live.prompt=false;live.askedAt=null;persist();render();}
  if(a==="applyBagAdvice"){const adv=bagAdvice();if(adv){bag.clubs.forEach(c=>{c.inBag=adv.keepIds.has(c.id);});ui.swapMsg=`Je tas staat klaar voor ${course.name}: ${adv.take.length} clubs mee.`;persist();render();window.scrollTo(0,0);}}
  if(a==="autoLearn"){bag.autoLearn=bag.autoLearn===false;persist();render();}
  if(a==="clearShots"){if(ui.confirmShots){bag.shots=[];ui.confirmShots=false;persist();}else ui.confirmShots=true;render();}
  if(a==="flipHole"){const h=curHole();const m=h&&course.allHoles&&course.allHoles.find(x=>x.loop===h.loop&&x.no===h.no);if(m){course.flips=course.flips||{};const k=h.loop+"|"+h.no;
      // Onthoud waar de tee moet liggen: het huidige eind wordt de nieuwe tee
      const newTee=m.line[m.line.length-1];course.flips[k]=[rd6(newTee[0]),rd6(newTee[1])];
      orientHoles(course.allHoles,course.feats);
      if(dist(m.line[0],newTee)<1)delete course.flips[k]; // komt overeen met de automatische richting: geen aanpassing nodig
      saveFixes();syncHoles();live.elevGreen={};live.tap=null;saveCourse();ensureElev();render();}}
  if(a==="placeGreen"){live.placeGreen=!live.placeGreen;live.placeTee=false;render();}
  if(a==="placeTee"){live.placeTee=!live.placeTee;live.placeGreen=false;render();}
  if(a==="resetTee"){setTeeFix(curHole(),null);render();}
  if(a==="resetGreen"){setGreenFix(curHole(),null);render();}
  if(a==="toSlag"){copyFromBaan();ui.tab="slag";persist();render();window.scrollTo(0,0);}
  if(a==="copyBaan"){copyFromBaan();persist();render();}
  if(a==="addClub"){openPicker("new");}
  if(a==="addClubOut"){openPicker("new-out");}
  if(a==="pickCancel"){ui.picking=null;ui.pickQ="";render();}
  if(a==="sortClub"){bag.manual=false;sortByClub();persist();render();}
  if(a==="sortCarry"){bag.manual=true;sortByCarry();persist();render();}
  if(a==="resetBag"){ui.confirmReset=true;ui.backupOpen=true;render();}
  if(a==="resetBagNo"){ui.confirmReset=false;render();}
  if(a==="resetBagYes"){const fav=bag.fav;bag=myBag();bag.fav=fav||90;ui.confirmReset=false;ui.swapMsg="Je begint opnieuw met de voorbeeldtas.";persist();render();window.scrollTo(0,0);}
  if(a==="prevHole"){setHole(ui.hole-1);render();}
  if(a==="nextHole"){goToHole(ui.hole+1);}
  if(a==="newRound"){ui.confirmNew=true;ui.roundMsg=null;render();}
  if(a==="newRoundNo"){ui.confirmNew=false;render();}
  if(a==="newRoundYes"){round=freshRound();ui.confirmNew=false;setHole(0);persist();render();}
  if(a==="newRoundSave"){archiveRound();round=freshRound();ui.confirmNew=false;ui.roundMsg="Vorige ronde bewaard bij Eerdere rondes.";setHole(0);persist();render();}
  if(a==="saveRound"){if(archiveRound())ui.roundMsg="Ronde bewaard bij Eerdere rondes. Ga je verder, dan werkt opnieuw bewaren dezelfde ronde bij.";render();}
  if(a==="copyBackup"){const ta=document.getElementById("backup"),m=document.getElementById("bkMsg");
    const done=()=>{m.textContent="Gekopieerd";};
    try{navigator.clipboard.writeText(ta.value).then(done,()=>{ta.select();m.textContent="Tekst geselecteerd, kies Kopieer";});}catch(err){ta.select();m.textContent="Tekst geselecteerd, kies Kopieer";}}
  if(a==="restore"){const m=document.getElementById("bkMsg");
    try{const res=parseBackup(document.getElementById("backup").value);
      bag=res.bag;sortBag();
      if(res.history){history=res.history;saveHistory();}
      persist();render();document.getElementById("bkMsg").textContent="Tas hersteld";}
    catch(err){m.textContent="Deze tekst is geen geldige back-up.";}}
});
function openPicker(id){
  ui.picking=id;ui.pickQ="";ui.armed=null;ui.swapMsg=null;render();
  const q=document.getElementById("pickq");
  if(q){q.focus();q.scrollIntoView({block:"center",behavior:"smooth"});}
}
view.addEventListener("input",e=>{
  const el=e.target;
  if(el.id==="course"){round.course=el.value.slice(0,80);persist();return;}
  // Zoekveld: wat je typt meteen onthouden (zodat het nooit terugspringt), zoeken pas als je even stopt met typen
  if(el.id==="q"){ui.courseQ=el.value;clearTimeout(searchTimer);const v=el.value;searchTimer=setTimeout(()=>searchName(v),400);return;}
  if(el.id==="pickq"){ui.pickQ=el.value;const l=document.getElementById("pickList");if(l)l.innerHTML=pickOptions();
    const bc=document.getElementById("brandChips"),cur=bag.clubs.find(c=>c.id===ui.picking);if(bc&&cur)bc.innerHTML=brandChips(cur);return;}
  const row=el.closest(".club");
  if(row){const c=bag.clubs.find(x=>x.id===row.dataset.id);if(!c)return;const f=el.dataset.f;
    c[f]=clubNum(el.value);bag.example=false;persist();
    const ov=document.getElementById("overview");if(ov)ov.innerHTML=overviewHtml();}
});
view.addEventListener("change",e=>{
  const el=e.target;
  const map={dist:["dist",1,600,140],elev:["elev",-80,80,0],temp:["temp",-10,45,15],planLen:["planLen",50,700,360]};
  if(map[el.id]){const[k,lo,hi,d]=map[el.id];ui[k]=clampInt(el.value,lo,hi,d);persist();render();return;}
  if(el.id==="fav"){bag.fav=clampInt(el.value,30,200,90);persist();render();return;}
  if(el.id==="shotClub"){ui.shotClub=el.value;persist();return;}
  if(el.id==="rangeFrom"||el.id==="rangeTo"){ui[el.id]=+el.value;persist();render();return;}
  if(el.closest(".club")){sortBag();persist();render();}
});

function applyPick(name,custom){
  const opt=custom?{name:String(name).trim().slice(0,24),carry:0,total:0}:CATALOG.find(x=>x.name===name);
  if(!opt||!opt.name)return;
  const est=custom?{carry:0,total:0}:estimate(opt);
  let id;
  if(String(ui.picking).startsWith("new")){id="c"+Date.now().toString(36);const out=ui.picking==="new-out";
    bag.clubs.push({id,name:opt.name,carry:est.carry,total:est.total,brand:"",inBag:!out});
    ui.swapMsg=`${opt.name} toegevoegd${out?" bij 'niet in mijn tas'":""}${est.carry?` met een geschatte carry van ${est.carry} m`:""}. Vul je eigen afstand in als die anders is.`;}
  else{const c=bag.clubs.find(x=>x.id===ui.picking);if(!c)return;id=c.id;const old=c.name,oldCarry=+c.carry;
    c.name=opt.name;if(!custom){c.carry=est.carry;c.total=est.total;}
    const diff=est.carry-oldCarry;
    ui.swapMsg=`${old} vervangen door ${opt.name}${est.carry?`: geschat ${est.carry} m carry (${diff>0?diff+" m langer":diff<0?(-diff)+" m korter":"even ver"})`:""}. De lijst is bijgewerkt; pas de afstand aan als die anders is.`;}
  bag.example=false;sortBag();ui.flash=id;ui.picking=null;ui.pickQ="";persist();render();
  ui.flash=null;
}
view.addEventListener("toggle",e=>{if(e.target.id==="backupBox")ui.backupOpen=e.target.open;},true);
view.addEventListener("keydown",e=>{
  if(e.target.id==="pickq"&&e.key==="Escape"){ui.picking=null;ui.pickQ="";render();return;}
  if(e.key!=="Enter"||e.target.tagName!=="INPUT")return;
  if(e.target.id==="q"){e.preventDefault();clearTimeout(searchTimer);searchName(e.target.value);e.target.blur();return;}
  if(e.target.id==="pickq"){e.preventDefault();const first=document.querySelector("#pickList button");if(first)first.click();return;}
  e.target.blur();
});
