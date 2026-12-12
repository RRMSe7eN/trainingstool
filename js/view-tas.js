/* Mijn Caddy - view-tas.js
   Tabblad Tas: clubs en afstanden, club kiezen/wisselen, merk, overzicht, tasadvies, metingen en back-up. */
"use strict";
/* ---------- Tas ---------- */
function pickOptions(){
  const q=(ui.pickQ||"").toLowerCase().replace(/[-°]/g," ").trim();
  const toks=q.split(/\s+/).filter(Boolean);
  const free=CATALOG.filter(o=>!bag.clubs.some(c=>sameName(c.name,o.name)));
  const hits=free.filter(o=>toks.every(t=>o.hay.includes(t)));
  let html=hits.map(o=>{const e=estimate(o);return`<button type="button" role="option" data-pick="${esc(o.name)}"><span>${esc(o.name)}</span><span>${e.carry?`± ${e.carry} m`:""}</span></button>`;}).join("");
  const raw=(ui.pickQ||"").trim();
  if(raw&&!CATALOG.some(o=>sameName(o.name,raw))&&!bag.clubs.some(c=>sameName(c.name,raw)))
    html+=`<button type="button" role="option" data-pickcustom="1"><span>“${esc(raw.slice(0,24))}” als eigen club</span><span>afstand zelf invullen</span></button>`;
  if(!html)html=`<div class="small" style="padding:8px">${raw&&bag.clubs.some(c=>sameName(c.name,raw))?"Deze club zit al in je tas.":"Geen club gevonden."}</div>`;
  return html;
}
function brandChips(cur){
  const q=(ui.pickQ||"").trim().toLowerCase();
  const used=[...new Set(bag.clubs.map(c=>c.brand).filter(Boolean))];
  const all=[...used,...BRANDS.filter(b=>!used.some(u=>sameName(u,b)))];
  const hits=all.filter(b=>!q||b.toLowerCase().includes(q)||brandAbbr(b).toLowerCase()===q);
  let html=hits.slice(0,q?20:12).map(b=>`<button type="button" class="chip" data-setbrand="${esc(b)}" aria-pressed="${sameName(b,cur.brand||"")}">${esc(b)}</button>`).join("");
  const raw=(ui.pickQ||"").trim();
  if(raw&&!all.some(b=>sameName(b,raw))&&!CATALOG.some(o=>o.hay.includes(raw.toLowerCase())))
    html+=`<button type="button" class="chip" data-setbrand="${esc(raw.slice(0,24))}" aria-pressed="false">“${esc(raw.slice(0,24))}” als merk</button>`;
  if(cur.brand)html+=`<button type="button" class="chip ghost" data-setbrand="" aria-pressed="false">Geen merk</button>`;
  return html||`<span class="small">Geen merk gevonden.</span>`;
}
function pickerHtml(){
  const cur=!String(ui.picking).startsWith("new")&&bag.clubs.find(c=>c.id===ui.picking);
  return`<div class="picker">
    <input id="pickq" type="search" placeholder="${cur?"Zoek merk of club…":"Zoek club, bijv. hybride 7"}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" value="${esc(ui.pickQ||"")}">
    ${cur?`<div class="label">Merk van ${esc(cur.name)}${cur.brand?` · nu ${esc(cur.brand)}`:""}</div><div class="chips" id="brandChips">${brandChips(cur)}</div>`:""}
    <div class="label">${cur?`${esc(cur.name)} wisselen voor`:ui.picking==="new-out"?"Reserveclub toevoegen":"Club toevoegen"}</div>
    <div class="picklist" id="pickList" role="listbox">${pickOptions()}</div>
    <div class="row">${cur?`<button class="btn ${ui.armed===cur.id?"warn":"ghost"}" type="button" data-del="${esc(cur.id)}">${ui.armed===cur.id?"Tik nogmaals om te verwijderen":"Verwijder club"}</button>`:""}<button class="btn ghost" type="button" data-act="pickCancel" style="flex:1">Sluiten</button></div>
  </div>`;
}
function overviewHtml(){
  const list=allWithCarry(),odd=outliers();
  const oddHtml=Object.keys(odd).map(id=>{const a=bag.clubs.find(c=>c.id===id),b=odd[id];
    return`<div class="flagline" style="background:var(--surface-2)"><i></i><div><b>${esc(a.name)}</b> (${a.carry} m) komt korter dan je ${esc(b.name)} (${b.carry} m). Klopt die meting? Tot je hem aanpast telt de ${esc(a.name)} niet mee in het clubadvies.</div></div>`;}).join("");
  const max=Math.max(1,...list.map(c=>+c.total||+c.carry));
  const gaps=[];
  const gl=playable();
  for(let i=1;i<gl.length;i++){const g=gl[i].carry-gl[i-1].carry;if(g>18)gaps.push(`Groot gat (${g} m) tussen ${esc(gl[i-1].name)} en ${esc(gl[i].name)}.`);if(g<5)gaps.push(`${esc(gl[i-1].name)} en ${esc(gl[i].name)} liggen maar ${g} m uit elkaar.`);}
  return`<h2>Afstanden overzicht</h2>${oddHtml}
    <div class="gapbar">${list.slice().reverse().map(c=>`<div class="gaprow"><span>${esc(c.name)}</span><span class="track"><b style="width:${(c.carry/max*100).toFixed(1)}%"></b>${c.total>c.carry?`<em style="left:${(c.carry/max*100).toFixed(1)}%;width:${((c.total-c.carry)/max*100).toFixed(1)}%"></em>`:""}</span><span class="num" style="font-size:17px;font-weight:600;text-align:right">${c.carry}</span></div>`).join("")}</div>
    <div class="small">Groen = carry, geel = uitrol.</div>
    ${gaps.length?`<ul class="tips">${gaps.map(g=>`<li><span>${g}</span></li>`).join("")}</ul>`:""}`;
}
const ARROW_DOWN=`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4v12M5 11l5 5 5-5"/></svg>`;
const ARROW_UP=`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 16V4M5 9l5-5 5 5"/></svg>`;
function clubRow(c){
  const out=c.inBag===false;
  return`<div class="club${ui.flash===c.id?" flash":""}${out?" out":""}" data-id="${esc(c.id)}">
    <button type="button" class="grip" aria-label="Versleep ${esc(c.name)} (of gebruik pijltjes omhoog/omlaag)"><svg viewBox="0 0 14 20" fill="currentColor" aria-hidden="true"><circle cx="4" cy="4" r="1.7"/><circle cx="10" cy="4" r="1.7"/><circle cx="4" cy="10" r="1.7"/><circle cx="10" cy="10" r="1.7"/><circle cx="4" cy="16" r="1.7"/><circle cx="10" cy="16" r="1.7"/></svg></button>
    <button type="button" class="pick" data-picking="${esc(c.id)}" aria-haspopup="listbox" aria-expanded="${ui.picking===c.id}" aria-label="${esc(c.name)}${c.brand?", "+esc(c.brand):""}: club of merk wijzigen"><span class="cn">${esc(c.name)}</span>${c.brand?`<em class="ab" title="${esc(c.brand)}">${esc(brandAbbr(c.brand))}</em>`:""}<i aria-hidden="true">▾</i></button>
    <input id="${esc(c.id)}-carry" class="n" type="text" inputmode="numeric" value="${c.carry||""}" data-f="carry" aria-label="Carry ${esc(c.name)}" placeholder="–">
    <input id="${esc(c.id)}-total" class="n" type="text" inputmode="numeric" value="${c.total||""}" data-f="total" aria-label="Totaal ${esc(c.name)}" placeholder="–">
    <button type="button" class="mv" data-move="${esc(c.id)}" aria-label="${out?`${esc(c.name)} in de tas doen`:`${esc(c.name)} uit de tas halen`}" title="${out?"In de tas":"Uit de tas"}">${out?ARROW_UP:ARROW_DOWN}</button>
  </div>${ui.picking===c.id?pickerHtml():""}`;
}
function bagAdviceCard(){
  const adv=bagAdvice();
  if(!adv)return`<section class="card"><h2>Tasadvies voor je ronde</h2><div class="small">Kies eerst je baan en wat je speelt op het tabblad <b>Baan</b>. Dan rekent de app per hole uit welke clubs je nodig hebt.</div></section>`;
  const same=bag.clubs.every(c=>(c.inBag!==false)===adv.keepIds.has(c.id));
  return`<section class="card">
    <h2>Tasadvies voor je ronde</h2>
    <div class="small">${esc(course.name)} · ${adv.holes} holes. Gebaseerd op de holelengtes, je afstanden en je favoriete approach van ${bag.fav} m. Wind en ligging tellen niet mee.</div>
    <div class="label">Meenemen (${adv.take.length})</div>
    <div class="breakdown" style="grid-template-columns:auto 1fr;gap:5px 12px">${adv.take.map(({c,why})=>`<span><b>${esc(c.name)}</b></span><span class="small" style="text-align:left">${esc(why)}</span>`).join("")}</div>
    ${adv.leave.length?`<div class="label">Thuislaten (${adv.leave.length})</div>
    <div class="breakdown" style="grid-template-columns:auto 1fr;gap:5px 12px">${adv.leave.map(({c,reason})=>`<span>${esc(c.name)}</span><span class="small" style="text-align:left">${esc(reason)}</span>`).join("")}</div>`:""}
    ${same?`<div class="small">✓ Je tas staat al zo klaar.</div>`:`<button class="btn" type="button" data-act="applyBagAdvice">Zet mijn tas zo klaar</button>
    <div class="small">De clubs gaan naar "In mijn tas" en "Niet in mijn tas". Je kunt ze daarna altijd terugzetten.</div>`}
  </section>`;
}
function measuredCard(){
  const rows=bag.clubs.map(c=>({c,st:clubStats(c)})).filter(x=>x.st.n);
  return`<section class="card">
    <div class="row" style="justify-content:space-between"><h2>Gemeten met GPS</h2>
      <button class="pill" type="button" data-act="autoLearn" aria-pressed="${bag.autoLearn!==false}">${bag.autoLearn!==false?"✓ Tas leert mee":"Tas leert niet mee"}</button></div>
    ${rows.length?`<div class="breakdown" style="grid-template-columns:1fr auto auto;gap:6px 12px">
      ${rows.map(({c,st})=>`<span>${esc(c.name)}</span><span class="small">${st.good} goed · ${st.bad} mislukt</span><span>${st.avg?r(st.avg)+" m":"–"}</span>`).join("")}</div>
      <div class="small">Gemiddelde totale afstand van je laatste 10 goede slagen. Mislukte slagen tellen niet mee. ${bag.autoLearn!==false?"Na 3 goede slagen past de app de afstand van die club automatisch aan.":"Automatisch bijwerken staat uit."}</div>
      <button class="btn ghost" type="button" data-act="clearShots">${ui.confirmShots?"Tik nogmaals: alle metingen wissen":"Metingen wissen"}</button>`
    :`<div class="small">Nog geen slagen gemeten. Op het tabblad <b>Baan</b> tik je vlak voor een slag op <b>Ik sla nu</b>. Loop naar je bal: als je stilstaat vraagt de app of je bal daar ligt en of het een goede slag was.</div>`}
  </section>`;
}
function viewTas(){
  const inBag=bag.clubs.filter(c=>c.inBag!==false),outBag=bag.clubs.filter(c=>c.inBag===false);
  const n=inBag.length;
  const head=`<div class="club head"><span></span><span>Club</span><span>Carry</span><span>Totaal</span><span></span></div>`;
  return `
  <section class="card">
    <div class="row" style="justify-content:space-between"><h2>In mijn tas</h2><span class="pill num" style="font-size:14px${n>14?";color:var(--warn);border-color:var(--warn)":""}">${n}/14 clubs</span></div>
    ${bag.example?`<div class="flagline soft"><i></i><div>Dit is een <b>voorbeeldtas</b>. Vul je eigen clubs en afstanden in, of zet je eigen tas terug via <b>Back-up en herstel</b> onderaan.</div></div>`:""}
    ${ui.swapMsg?`<div class="flagline soft" aria-live="polite"><i></i><div>${esc(ui.swapMsg)}</div></div>`:""}
    ${n>14?`<div class="warnnote">Je hebt meer dan 14 clubs in je tas: in een wedstrijd is dat niet toegestaan. Haal er een uit met de pijl.</div>`:""}
    <div class="bag" data-section="in">
      ${head}
      ${inBag.length?inBag.map(clubRow).join(""):`<div class="empty">Je tas is leeg. Sleep clubs hierheen of tik op de pijl omhoog.</div>`}
    </div>
    ${ui.picking==="new"?pickerHtml():`<button class="btn" type="button" data-act="addClub">+ Club toevoegen</button>`}
    <div class="row"><span class="small">Sorteer:</span><button class="pill" type="button" data-act="sortClub" aria-pressed="${!bag.manual}">Op club</button><button class="pill" type="button" data-act="sortCarry">Op afstand</button>${bag.manual?`<span class="small">· eigen volgorde</span>`:""}</div>
    <div class="row" style="flex-wrap:nowrap"><label for="fav" class="small" style="flex:1">Favoriete afstand voor je approach (gebruikt bij layups)</label><input id="fav" type="text" inputmode="numeric" value="${bag.fav}" style="width:72px;text-align:center" aria-label="Favoriete approach-afstand in meters"><span class="small">m</span></div>
    <div class="small">Sleep aan <b>⠿</b> om te sorteren of naar de andere sectie. De pijl haalt een club uit je tas. Tik op een club om het merk te kiezen, de club te wisselen of te verwijderen. Alleen clubs in je tas tellen mee in het advies.</div>
  </section>
  <section class="card">
    <div class="row" style="justify-content:space-between"><h2>Niet in mijn tas</h2><span class="pill num" style="font-size:14px">${outBag.length} club${outBag.length===1?"":"s"}</span></div>
    <div class="bag" data-section="out">
      ${outBag.length?head+outBag.map(clubRow).join(""):`<div class="empty">Clubs die je hebt maar vandaag niet meeneemt. Sleep ze hierheen of tik op de pijl omlaag bij een club.</div>`}
    </div>
    ${ui.picking==="new-out"?pickerHtml():`<button class="btn ghost" type="button" data-act="addClubOut">+ Reserveclub toevoegen</button>`}
  </section>
  <section class="card" id="overview">${overviewHtml()}</section>
  ${bagAdviceCard()}
  ${measuredCard()}
  <details class="card backup" id="backupBox" ${ui.backupOpen?"open":""}>
    <summary><h2>Back-up en herstel</h2><span class="small">Tik om te openen</span></summary>
    <div class="small">Je tas, metingen en merken staan alleen op deze telefoon. Kopieer de tekst hieronder af en toe naar Notities; met "Herstel uit tekst" zet je hem terug, ook op een nieuwe telefoon.</div>
    ${ui.confirmReset?`<div class="confirm"><span>Huidige tas wissen en opnieuw beginnen met de voorbeeldtas?</span><button class="btn warn" type="button" data-act="resetBagYes">Ja, opnieuw beginnen</button><button class="btn ghost" type="button" data-act="resetBagNo">Annuleer</button></div>`
      :`<button class="btn ghost" type="button" data-act="resetBag">Opnieuw beginnen met voorbeeldtas</button>`}
    <div class="label">Of als tekst (voor Notities)</div>
    <textarea id="backup" spellcheck="false">${esc(backupText())}</textarea>
    <div class="row"><button class="btn ghost" type="button" data-act="copyBackup">Kopieer</button><button class="btn ghost" type="button" data-act="restore">Herstel uit tekst</button><span class="small" id="bkMsg" aria-live="polite"></span></div>
  </details>
  <div class="small" style="text-align:center">Mijn Caddy · versie ${esc(APP_VERSION)}</div>`;
}
