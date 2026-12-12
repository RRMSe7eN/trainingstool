/* Mijn Caddy - view-slag.js
   Tabblad Slag: zelf rekenen (afstand, wind, ligging) zonder GPS of baangegevens. */
"use strict";
/* ---------- Slag: zelf rekenen ----------
   Voor als je geen GPS of holedata hebt, of een situatie wilt narekenen. Alles stel je hier zelf in;
   met "Neem over van Baan" krijg je de afstand, wind, temperatuur en hoogte van de huidige hole. */
function viewSlag(){
  const lieF=LIES[ui.lie]?LIES[ui.lie].f:1;
  const flag=ui.dist,center=flag+{front:6,mid:0,back:-6}[ui.pin||"mid"];
  const pc=playsLike(center),pf=playsLike(flag);
  const pick=pickClub(pc.plays,lieF),pickF=pickClub(pf.plays,lieF);
  const w=windVec();
  const h=course&&course.picked?curHole():null;
  let res="";
  if(!pick)res=`<section class="card result"><div>Voeg eerst clubs met afstanden toe in de tas.</div></section>`;
  else{
    const tips=[];
    if(pick.short)tips.push(`Buiten bereik met één slag. Leg op zodat je je favoriete afstand van ${bag.fav} m overhoudt.`);
    if(Math.abs(pc.drift)>=2)tips.push(`De wind duwt je bal ~${r(Math.abs(pc.drift))} m naar ${pc.drift>0?"rechts":"links"}: mik zoveel ${pc.drift>0?"links":"rechts"} van je doel.`);
    if(w.head>15)tips.push("Tegenwind: neem liever een club extra en zwaai rustig. Hard slaan geeft meer spin en de bal klimt.");
    if(ui.pin==="front")tips.push("Vlag voor op de green: te kort is vaak de grootste straf. Speel naar het midden.");
    if(ui.pin==="back")tips.push("Vlag achter: lang gaan is zelden goed. Midden green laat een makkelijke putt over.");
    if(ui.lie==="bunker")tips.push("Fairwaybunker: sta stevig, bal iets naar achteren en raak eerst de bal.");
    if(ui.lie==="deep")tips.push("Zware rough: met een wedge terug naar de fairway is vaak de slimste slag.");
    if(ui.lie==="rough")tips.push("Lichte rough kan een 'flier' geven: minder spin, meer uitrol.");
    if(pick.alt)tips.push(`Tussen twee clubs? Een rustige ${esc(pick.club.name)} is betrouwbaarder dan een geforceerde ${esc(pick.alt.name)}.`);
    if(getTemp()<10)tips.push("Koud: de bal komt minder ver. Er is al voor gecorrigeerd.");
    if(!tips.length)tips.push("Kies je doel, één oefenzwaai, en vertrouw op de club.");
    const flagTxt=ui.pin!=="mid"&&pickF&&pickF.club.id!==pick.club.id?`<div class="flagline"><i></i><div>Direct op de vlag (${r(pf.plays)} m): <b>${esc(pickF.club.name)}</b></div></div>`:"";
    res=`<section class="card result" aria-live="polite">
      <div class="res-top">
        <div><div class="label">Advies</div><div class="club-big">${esc(pick.club.name)}</div>
          <div class="alt">${pick.alt?`of een stevige ${esc(pick.alt.name)}`:`carry ${r(pick.eff)} m${lieF<1?" in deze ligging":""}`}</div></div>
        <div class="plays"><div class="label">Speelt als</div><b class="num">${r(pc.plays)}</b> m</div>
      </div>
      ${ui.pin!=="mid"?`<div class="flagline"><i></i><div>Mik op het midden van de green: ${r(center)} m.</div></div>`:""}
      ${flagTxt}
      <div class="breakdown">
        <span>Doel (${ui.pin==="mid"?"vlag":"midden green"})</span><span>${r(center)} m</span>
        <span>Wind · ${windName(w)}${w.kmh>=3?" "+r(w.kmh)+" km/u":""}</span><span>${sgn(pc.wind)} m</span>
        <span>Hoogteverschil</span><span>${sgn(pc.elev)} m</span>
        <span>Temperatuur ${r(getTemp())}°C</span><span>${sgn(pc.temp)} m</span>
        <span>Ligging · ${LIES[ui.lie]?LIES[ui.lie].n:"Fairway"}</span><span>${lieF<1?"−"+r((1-lieF)*100)+"% carry":"normaal"}</span>
      </div>
    </section>
    <section class="card"><h2>Caddy zegt</h2><ul class="tips">${tips.map(t=>`<li><span>${t}</span></li>`).join("")}</ul></section>`;
  }
  const top=`<section class="card">
      <div class="row" style="justify-content:space-between;align-items:flex-start"><div style="min-width:0"><h2>Zelf rekenen</h2>
        <div class="small">Voor als je geen GPS of baangegevens hebt, of een slag wilt narekenen. Op de baan staat het advies al op <b>Baan</b>.</div></div></div>
      ${h?`<button class="btn ghost" type="button" data-act="copyBaan">Neem over van Baan (hole ${esc(holeName(h))})</button>`:""}
      ${ui.slagNote?`<div class="flagline soft"><i></i><div>${esc(ui.slagNote)}</div></div>`:""}
      <div class="label">Afstand tot de vlag (m)</div>
      <div class="stepper">
        <button type="button" data-step="-10">−10</button><button type="button" data-step="-1">−1</button>
        <input id="dist" class="num" type="text" inputmode="numeric" pattern="[0-9]*" value="${ui.dist}" aria-label="Afstand tot vlag in meters">
        <button type="button" data-step="1">+1</button><button type="button" data-step="10">+10</button>
      </div>
      <div class="field"><span class="label">Vlagpositie</span>${seg("pin",[["front","Voor"],["mid","Midden"],["back","Achter"]],ui.pin||"mid")}</div>
    </section>`;
  const arrows=[[-1,1,"↖"],[0,1,"↑"],[1,1,"↗"],[-1,0,"←"],[0,0,""],[1,0,"→"],[-1,-1,"↙"],[0,-1,"↓"],[1,-1,"↘"]];
  const lie=`<div class="field"><span class="label">Ligging</span>${seg("lie",Object.entries(LIES).map(([k,v])=>[k,v.n.replace("Lichte ","L. ").replace("Zware ","Z. ")]),ui.lie)}</div>`;
  const cond=`<section class="card"><h2>Omstandigheden</h2>${lie}
    <div class="field"><span class="label">Wind · pijl = richting waarin de wind waait, boven = naar de vlag</span>
      <div class="wind">
        <div class="compass" role="group" aria-label="Windrichting">${arrows.map(([x,y,a])=>`<button type="button" data-wind="${x},${y}" aria-pressed="${ui.wdx===x&&ui.wdy===y}" ${a?`aria-label="Wind ${a}"`:""} class="${a?"":"c"}">${a||"geen"}</button>`).join("")}</div>
        <div class="wind-side"><div class="wind-desc">${windName()}</div>${seg("wind",WINDS.map((w,i)=>[i,w.k]),ui.wind)}<div class="small">${WINDS[ui.wind].b} · ±${WINDS[ui.wind].v} km/u${live.wx?` · nu gemeten: ${r(live.wx.spd)} km/u uit ${COMPASS[Math.round(live.wx.dir/45)%8]}`:""}</div></div>
      </div>
    </div>
    <div class="row">
      <label class="field"><span class="label">Hoogteverschil (m)</span><input id="elev" type="text" inputmode="numeric" value="${ui.elev}"></label>
      <label class="field"><span class="label">Temperatuur (°C)</span><input id="temp" type="text" inputmode="numeric" value="${ui.temp}"></label>
    </div>
    <div class="small">Green hoger dan jij: positief getal. Lager: negatief (bijv. −5).</div></section>`;
  // Hindernissen (water/bunker) staan automatisch in het advies op Baan
  // Lopende slag of vraag "ligt je bal hier?" ook op dit tabblad tonen
  const sc=ui.shot||live.prompt?`<section class="card">${shotCard()}</section>`:"";
  return sc+top+res+cond;
}
