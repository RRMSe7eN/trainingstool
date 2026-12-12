/* Mijn Caddy - view-baan.js
   Tabblad Baan: hole, afstanden, advies, hindernissen, slag meten, kaart en weer. */
"use strict";
/* ---------- Baan ---------- */
function viewBaan(){
  if(live.loadMsg)return`<section class="card"><h2>Even geduld</h2><div>${esc(live.loadMsg)}</div></section>`;
  if(!course||ui.chooser)return chooser();
  const h=curHole();
  const top=`<section class="card"><div class="row" style="justify-content:space-between"><div style="min-width:0"><div class="label">Baan</div><h2>${esc(course.name)}</h2></div>
    ${courseSwitch()}</div></section>`;
  if(course.picked===false)return top+loopPicker();
  if(!h)return top+`<section class="card"><h2>Geen holedata</h2><div>Voor deze baan staan nog geen holes op OpenStreetMap. Je kunt wel het weer gebruiken en afstanden zelf invullen bij <b>Slag</b>.</div>${wxCard()}</section>`;
  const g=gpsInfo();
  const n=course.holes.length;
  const sug=live.suggest!=null?`<div class="flagline soft"><i></i><div style="flex:1">Je staat bij de tee van hole ${esc(holeName(course.holes[live.suggest]))}.</div><button class="btn" type="button" data-act="takeSuggest" style="min-height:36px;padding:6px 12px">Ga naar hole ${esc(course.holes[live.suggest].no)}</button></div>`:"";
  let yard;
  if(g&&!g.far)yard=`<div class="yard"><div><span class="label">Voor</span><b>${r(g.front)}</b></div><div class="c"><span class="label">Midden green</span><b>${r(g.center)}</b></div><div><span class="label">Achter</span><b>${r(g.back)}</b></div></div>`;
  else if(g)yard=`<div class="flagline soft"><i></i><div>Je bent ${(g.center/1000).toFixed(1)} km van deze green. Afstanden verschijnen zodra je op de hole staat.</div></div>`;
  else yard=`<div class="flagline soft"><i></i><div style="flex:1">${live.gpsErr?esc(live.gpsErr):"Zet GPS aan voor afstanden tot de green."}</div>${live.watch==null?`<button class="btn" type="button" data-act="gps" style="min-height:36px;padding:6px 12px">GPS aan</button>`:""}</div>`;
  const el=live.elevGreen[ui.hole]!=null&&live.elevMe!=null&&g&&!g.far?live.elevGreen[ui.hole]-live.elevMe:null;
  const adv=holeAdvice(h,g);
  return `${top}
  <section class="card">
    <div class="holebar"><button type="button" data-act="prevHole" aria-label="Vorige hole" ${ui.hole===0?"disabled":""}>‹</button>
      <div class="mid"><span class="label">${h.loop?esc(h.loop)+" · ":""}Hole${h.lap===2?` ${esc(h.no)} · 2e keer`:""}</span><b>${h.lap===2?(course.startPos||1)+ui.hole:esc(h.no)}</b><span class="small">Par ${h.par}${h.parTagged===false?" (geschat)":""} · ${r(h.len)} m${h.hcp?` · SI ${h.hcp}`:""}</span></div>
      ${ui.hole>=n-1?`<button type="button" data-act="finishRound" aria-label="Ronde afronden" title="Ronde afronden">✓</button>`:`<button type="button" data-act="nextHole" aria-label="Volgende hole">›</button>`}</div>
    ${sug}
    ${yard}
    ${el!=null?`<div class="small" style="text-align:center">Green ligt ${Math.abs(el)<1?"op gelijke hoogte":`${Math.abs(r(el))} m ${el>0?"hoger":"lager"}`} dan jij</div>`:""}
    ${adviceHtml(adv)}
    ${shotCard()}
    ${hazardList(adv)}
    <div class="map" id="map">${mapSvg(h,g)}
      <div class="mapseg" role="group" aria-label="Kaartweergave"><button type="button" data-set="mapStyle" data-val="photo" aria-pressed="${ui.mapStyle!=="map"}">Foto</button><button type="button" data-set="mapStyle" data-val="map" aria-pressed="${ui.mapStyle==="map"}">Kaart</button></div>
      <span class="attr">${esc(mapAttr)}</span></div>
    ${live.placeGreen||live.placeTee?`<div class="flagline" style="background:var(--flag);color:var(--flag-ink)"><i style="background:var(--flag-ink)"></i><div><b>Tik op ${live.placeTee?"de afslagplaats (tee)":"het midden van de green"}</b> op de kaart. De app onthoudt de plek voor deze hole en rekent de lengte opnieuw uit.</div></div>`
      :`<div class="small" style="text-align:center;margin-top:-6px">${live.tap?"Tik nogmaals om het meetpunt te verplaatsen":"Tik op de kaart om een afstand te meten"}</div>`}
    <div class="maptools">
      <button type="button" class="pill" data-act="placeTee" aria-pressed="${!!live.placeTee}">${live.placeTee?"Annuleer":"▢ Tee verplaatsen"}</button>
      ${h.tfix?`<button type="button" class="pill" data-act="resetTee">Tee terugzetten</button>`:""}
      <button type="button" class="pill" data-act="placeGreen" aria-pressed="${!!live.placeGreen}">${live.placeGreen?"Annuleer":"◎ Green verplaatsen"}</button>
      ${h.gfix?`<button type="button" class="pill" data-act="resetGreen">Green terugzetten</button>`:""}
      <button type="button" class="pill" data-act="flipHole">⇅ Tee/green omdraaien${course.flips&&course.flips[h.loop+"|"+h.no]?" (aangepast)":""}</button>
    </div>
    ${live.tap?`<button class="btn ghost" type="button" data-act="clearTap">Meetpunt wissen</button>`:""}
    <button class="btn ghost wide" type="button" data-act="toSlag">Zelf narekenen in Slag →</button>
  </section>
  ${wxCard()}`;
}
// Het adviesblok: eerste slag, slagenplan, ligging/vlag kiezen, "Waarom …?" en tips (gegevens uit holeAdvice)
function adviceHtml(a){
  if(!a)return"";
  const s0=a.steps[0];
  const why=a.why?`<details class="why" data-key="why"><summary>Waarom ${esc(a.why.club)}${a.why.diff?` (${a.why.diff>0?"+":"−"}${Math.abs(a.why.diff)} club${Math.abs(a.why.diff)>1?"s":""})`:""}?</summary>${a.why.lines.map(l=>`<p>${l}</p>`).join("")}</details>`:"";
  return`<div class="qa">
    <div class="qa-top"><span class="label">${s0.lbl} ${a.where}</span><b>${esc(s0.club)}</b><span class="small">${s0.txt}</span></div>
    ${a.steps.length>1?`<ol class="plan">${a.steps.map((s,i)=>`<li><span class="pn">${i+1}</span><span><b>${esc(s.club)}</b> <span class="small">${s.lbl}</span></span><span class="small">${s.txt}</span></li>`).join("")}</ol>`:""}
    ${a.onHole?`<div class="qa-opt"><span class="label">Ligging</span>${seg("lie",[["fairway","Fairway"],["rough","L. rough"],["deep","Z. rough"],["bunker","Bunker"]],a.lie)}</div>`:""}
    ${s0.lbl==="Approach"?`<div class="qa-opt"><span class="label">Vlag</span>${seg("pin",[["front","Voor"],["mid","Midden"],["back","Achter"]],ui.pin||"mid")}</div>`:""}
    ${why}
    <div class="qa-gps">${a.onHole?`📍 Live: dit advies rekent vanaf jouw GPS-positie (${r(a.d)} m tot het midden van de green) en past zich aan terwijl je loopt.`:live.pos?"Ben je op deze hole, dan rekent het advies vanaf jouw GPS-positie.":"Zet GPS aan, dan rekent het advies na je afslag vanaf jouw plek."}</div>
    ${a.tips.length?`<ul class="tips">${a.tips.map(t=>`<li><span>${t}</span></li>`).join("")}</ul>`:""}
  </div>`;
}
// Hindernissen op deze hole met afstanden vanaf jou (of de tee): tot waar je kunt slaan en hoe ver je moet om eroverheen te
// komen. "Speelt als" telt wind en temperatuur mee. Uitklapbaar, zodat het scherm rustig blijft.
function hazardList(a){
  if(!a||!a.hz.length)return"";
  const rows=a.hz.filter(z=>z.hi>0).slice(0,8);
  if(!rows.length)return"";
  const corr=Math.abs(a.k-1)>=0.02;
  return`<details class="why hzlist" data-key="hazards"><summary>Hindernissen op deze hole (${rows.length})</summary>
    <div class="hzgrid"><span class="label">Wat</span><span class="label">Tot</span><span class="label">Over</span>
    ${rows.map(z=>`<span>${z.t==="water"?"💧 Water":"⛱ Bunker"} <span class="small">${z.green?"bij de green":z.side==="voor"?"op je lijn":z.side}</span></span>
      <b class="num">${r(z.lo)}</b><b class="num">${r(z.hi)}${corr?`<small> · speelt ${r(z.hi*a.k)}</small>`:""}</b>`).join("")}</div>
    <div class="small">Meters ${a.where} langs de speellijn. <b>Tot</b> = waar de hindernis begint, <b>Over</b> = hoe ver je bal moet vliegen om eroverheen te zijn.${corr?" \"Speelt\" telt wind en temperatuur mee.":""}</div>
  </details>`;
}
// Weer: wordt automatisch ververst (bij openen en als het ouder is dan 10 minuten); met de knop kan het meteen
function wxCard(){
  const w=live.wx;
  const btn=`<button class="pill" type="button" data-act="refreshWx" ${live.wxBusy?"disabled":""}>${live.wxBusy?"Bezig…":"↻ Ververs"}</button>`;
  if(!w)return`<section class="card"><div class="row" style="justify-content:space-between"><h2>Weer</h2>${btn}</div><div class="small">${live.wxErr?esc(live.wxErr):"Weer wordt opgehaald zodra je locatie of baan bekend is."}</div></section>`;
  const mins=live.wxAt?Math.max(0,Math.round((Date.now()-live.wxAt)/60000)):null;
  const ago=mins==null?"":mins<1?"zojuist":`${mins} min geleden`;
  return`<section class="card"><div class="row" style="justify-content:space-between"><h2>Weer nu</h2>${btn}</div>
    <div class="wx">
      <div class="stat"><b>${r(w.temp)}°</b><span>Temperatuur</span></div>
      <div class="stat"><b>${r(w.spd)}</b><span>Wind km/u uit ${COMPASS[Math.round(w.dir/45)%8]}</span></div>
      <div class="stat"><b>${r(w.gust)}</b><span>Windstoten</span></div>
    </div>
    <div class="small">Meting van ${esc((w.time||"").slice(11,16))} (Open-Meteo werkt elk kwartier bij) · opgehaald ${ago}. Ververst vanzelf als het ouder is dan 10 minuten.${live.wxErr?" "+esc(live.wxErr):""}</div>
  </section>`;
}
function shotCard(){
  const clubs=shotClubs();if(!clubs.length)return"";
  const gpsOk=live.pos&&Date.now()-live.pos.t<60000;
  const s=ui.shot;
  if(s&&live.prompt){
    const d=r(dist(s.start,live.askedAt||me()));
    return`<div class="shot prompt" role="alert"><div><span class="label">Ligt je bal hier?</span><b>${esc(s.name)}: ${d} m</b></div>
      <div class="row"><button class="btn" type="button" data-act="shotGood">👍 Goede slag</button><button class="btn warn" type="button" data-act="shotBad">👎 Mislukt</button><button class="btn ghost" type="button" data-act="shotNo">Nee</button></div></div>`;
  }
  if(s){
    const d=gpsOk?r(dist(s.start,me())):null;
    return`<div class="shot"><div><span class="label">Slag met ${esc(s.name)} loopt</span><b>${d!=null?d+" m van je slagplek":"wachten op GPS…"}</b>
      <span class="small">Loop naar je bal. Als je stilstaat vraagt de app of je bal daar ligt.</span></div>
      <div class="row"><button class="btn" type="button" data-act="shotHere">Mijn bal ligt hier</button><button class="btn ghost" type="button" data-act="shotCancel">Annuleer</button></div></div>`;
  }
  const adv=lastPlan&&lastPlan.marks&&lastPlan.marks[0]?bag.clubs.find(c=>c.name===lastPlan.marks[0].club):null;
  const sel=ui.shotClub&&clubs.some(c=>c.id===ui.shotClub)?ui.shotClub:(adv&&clubs.includes(adv)?adv.id:clubs[clubs.length-1].id);
  ui.shotClub=sel;
  return`<div class="shot">
    ${ui.lastShot?`<div class="small" style="color:var(--ink)">✓ ${esc(ui.lastShot.msg)}</div>`:""}
    <div class="row" style="flex-wrap:nowrap"><select id="shotClub" aria-label="Club voor deze slag">${clubs.map(c=>`<option value="${esc(c.id)}"${c.id===sel?" selected":""}>${esc(c.name)}</option>`).join("")}</select>
      <button class="btn" type="button" data-act="shotStart" ${gpsOk?"":"disabled"} style="white-space:nowrap">Ik sla nu</button></div>
    <div class="small">${gpsOk?"Tik vlak voor je slag. Daarna meet de app hoe ver je bal kwam.":"Zet GPS aan om je slagen te meten."}${ui.shotMsg?" "+esc(ui.shotMsg):""}</div>
  </div>`;
}
