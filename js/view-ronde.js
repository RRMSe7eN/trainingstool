/* Mijn Caddy - view-ronde.js
   Tabblad Ronde: scorekaart, score-overlay bij naar de volgende hole, statistieken en eerdere rondes. */
"use strict";
/* ---------- Score invullen bij naar de volgende hole gaan ---------- */
const SCORE_NAMES={"-3":"Albatros","-2":"Eagle","-1":"Birdie","0":"Par","1":"Bogey","2":"Dubbel","3":"Triple"};
function scoreSheet(){
  const s=ui.sheet;if(!s)return"";
  const h=round.holes[s.from];if(!h)return"";
  const ch=course&&course.holes[s.from];
  const label=ch?(ch.lap===2?(course.startPos||1)+s.from:ch.no):s.from+1;
  const vals=[];for(let v=Math.max(1,h.par-2);v<=h.par+4;v++)vals.push(v);
  if(s.score!=null&&!vals.includes(s.score))vals.push(s.score);
  // Stand van de ronde als deze score erbij komt
  let tot=0,par=0,cnt=0;round.holes.forEach((x,i)=>{const sc=i===s.from?s.score:x.score;if(sc!=null){tot+=sc;par+=x.par;cnt++;}});
  const vs=tot-par,stand=cnt?`${vs===0?"Even par":(vs>0?"+":"−")+Math.abs(vs)} na ${cnt} hole${cnt>1?"s":""}`:"";
  const nextLbl=s.to==null?"Opslaan · ronde afronden":`Opslaan · naar hole ${esc(course&&course.holes[s.to]?(course.holes[s.to].lap===2?(course.startPos||1)+s.to:course.holes[s.to].no):s.to+1)}`;
  return`<div class="sheet-bg" data-act="sheetClose"></div>
  <div class="sheet${ui.sheetAnim?" anim":""}" role="dialog" aria-modal="true" aria-label="Score hole ${esc(label)}">
    <div class="sheet-head"><div><span class="label">Hole ${esc(label)} · par ${h.par}</span><h2>Hoe ging het?</h2></div><button type="button" class="sheet-x" data-act="sheetClose" aria-label="Sluiten">✕</button></div>
    ${s.hint?`<div class="small">${esc(s.hint)}</div>`:""}
    <div class="label">Slagen</div>
    <div class="scoregrid">${vals.sort((a,b)=>a-b).map(v=>{const d=v-h.par;return`<button type="button" data-sheet="score" data-val="${v}" aria-pressed="${s.score===v}" class="${d<0?"under":d>0?"over":"even"}"><b>${v}</b><span>${SCORE_NAMES[d]||("+"+d)}</span></button>`;}).join("")}</div>
    <div class="label">Putts</div>
    <div class="seg">${[0,1,2,3,4].map(v=>`<button type="button" data-sheet="putts" data-val="${v}" aria-pressed="${s.putts===v}">${v}</button>`).join("")}</div>
    ${h.par>3?`<div class="label">Afslag</div><div class="seg">${[["left","← Links"],["hit","Fairway"],["right","Rechts →"]].map(([v,t])=>`<button type="button" data-sheet="fw" data-val="${v}" aria-pressed="${s.fw===v}">${t}</button>`).join("")}</div>`:""}
    ${stand?`<div class="small" style="text-align:center">${s.score!=null?"Stand: ":""}${stand}</div>`:""}
    <button class="btn wide" type="button" data-act="sheetSave" ${s.score==null?"disabled":""}>${nextLbl}</button>
    <button class="btn ghost wide" type="button" data-act="sheetSkip">${s.to==null?"Nog niet afronden":"Later invullen"}</button>
  </div>`;
}
/* ---------- Ronde ---------- */
function viewRonde(){
  const H=round.holes,hi=Math.min(ui.hole,H.length-1),h=H[hi];
  let strokes=0,par=0,putts=0,fwH=0,fwN=0,gir=0,played=0;
  H.forEach(x=>{if(x.score!=null){played++;strokes+=x.score;par+=x.par;if(x.putts!=null){putts+=x.putts;if(x.score-x.putts<=x.par-2)gir++;}if(x.par>3&&x.fw){fwN++;if(x.fw==="hit")fwH++;}}});
  const vs=strokes-par;
  const label=holeLabel;
  const holeBtns=H.map((x,i)=>{const d=x.score!=null?x.score-x.par:null;return`<button type="button" data-hole="${i}" class="${i===hi?"cur ":""}${d!=null?(d<0?"u":d>0?"o":""):""}" aria-label="Hole ${esc(label(i))}">${esc(label(i))}<small>${x.score!=null?x.score:"·"}</small></button>`;}).join("");
  const saved=round.archiveId&&history.some(x=>x.id===round.archiveId);
  const conf=ui.confirmNew?`<div class="confirm" style="flex-direction:column;align-items:stretch"><span>Nieuwe ronde beginnen?${played?" Wil je deze ronde eerst bewaren?":""}</span>
      ${played?`<button class="btn" type="button" data-act="newRoundSave">Bewaren en nieuwe ronde</button><button class="btn warn" type="button" data-act="newRoundYes">Niet bewaren, scores wissen</button>`:`<button class="btn" type="button" data-act="newRoundYes">Ja, nieuwe ronde</button>`}
      <button class="btn ghost" type="button" data-act="newRoundNo">Annuleer</button></div>`
    :`<div class="row">${played?`<button class="btn" type="button" data-act="saveRound" style="flex:1">${saved?"✓ Bewaard · opnieuw bewaren":"Ronde bewaren"}</button>`:""}<button class="btn ghost" type="button" data-act="newRound" style="flex:1">Nieuwe ronde</button></div>
      ${ui.roundMsg?`<div class="small">✓ ${esc(ui.roundMsg)}</div>`:""}`;
  return `
  <section class="card">
    <label class="field"><span class="label">Baan</span><input id="course" type="text" value="${esc(round.course||"")}" placeholder="Naam van de baan" autocomplete="off"></label>
    <div class="stats">
      <div class="stat"><b>${played?strokes:"–"}</b><span>Slagen</span></div>
      <div class="stat"><b>${!played?"–":vs===0?"E":(vs>0?"+":"−")+Math.abs(vs)}</b><span>T.o.v. par</span></div>
      <div class="stat"><b>${played?putts:"–"}</b><span>Putts</span></div>
      <div class="stat"><b>${played?gir+"/"+played:"–"}</b><span>GIR</span></div>
    </div>
    <div class="small">${fwN?`Fairways geraakt: ${fwH}/${fwN}`:"Vul per hole je score in."}${played?` · ${played} van ${H.length} holes`:""}</div>
  </section>
  <section class="card">
    <div class="holes">${holeBtns}</div>
    <div class="row" style="justify-content:space-between"><h2>Hole ${esc(label(hi))}</h2><div style="flex:0 0 190px">${seg("par",[[3,"Par 3"],[4,"4"],[5,"5"]],h.par)}</div></div>
    <div class="score-ctl">
      <div class="field"><span class="label">Score</span><div class="mini"><button type="button" data-inc="score:-1" aria-label="Score min">−</button><output class="num">${h.score??"–"}</output><button type="button" data-inc="score:1" aria-label="Score plus">+</button></div></div>
      <div class="field"><span class="label">Putts</span><div class="mini"><button type="button" data-inc="putts:-1" aria-label="Putts min">−</button><output class="num">${h.putts??"–"}</output><button type="button" data-inc="putts:1" aria-label="Putts plus">+</button></div></div>
    </div>
    ${h.par>3?`<div class="field"><span class="label">Afslag</span>${seg("fw",[["left","← Links"],["hit","Fairway"],["right","Rechts →"]],h.fw)}</div>`:""}
    <div class="row"><button class="btn ghost" type="button" data-act="prevHole" ${hi===0?"disabled":""}>← Vorige</button><button class="btn" style="flex:1" type="button" data-act="nextHole" ${hi>=H.length-1?"disabled":""}>Volgende hole →</button></div>
  </section>
  <section class="card">${conf}</section>
  ${statsCard()}
  ${historyCard()}`;
}
// Statistieken over alle bewaarde rondes (rekenwerk in stats.js)
function statsCard(){
  const s=roundStats(history);
  if(!s)return"";
  const vs=v=>v==null?"–":(Math.abs(v)<0.05?"E":(v>0?"+":"−")+Math.abs(v).toFixed(1).replace(".",","));
  const n1=v=>v==null?"–":v.toFixed(1).replace(".",",");
  const pct=v=>v==null?"–":Math.round(v)+"%";
  const D=s.dist,tot=s.holes;
  const parts=[["e","Eagle of beter",D.eagle],["b","Birdie",D.birdie],["p","Par",D.par],["o","Bogey",D.bogey],["d","Dubbel of meer",D.double]];
  const maxAbs=Math.max(1,...s.last.map(x=>Math.abs(x.vs18||0)));
  const fmt=d=>{const p=String(d).split("-");return p.length===3?`${p[2]}-${p[1]}`:d;};
  return`<section class="card"><h2>Statistieken</h2>
    <div class="small">${s.rounds} ronde${s.rounds>1?"s":""} · ${s.holes} holes. Scores omgerekend naar 18 holes, zodat 9 en 18 holes te vergelijken zijn.</div>
    <div class="stats">
      <div class="stat"><b>${vs(s.avgVsPer18)}</b><span>Gem. per 18</span></div>
      <div class="stat"><b>${n1(s.puttsPer18)}</b><span>Putts per 18</span></div>
      <div class="stat"><b>${pct(s.girPct)}</b><span>Greens (GIR)</span></div>
      <div class="stat"><b>${pct(s.fwPct)}</b><span>Fairways</span></div>
    </div>
    ${s.fwN?`<div class="small">Fairway gemist: ${s.fwLeft}× links, ${s.fwRight}× rechts${s.fwLeft>s.fwRight*1.5&&s.fwLeft>=3?" — je mist vaker links.":s.fwRight>s.fwLeft*1.5&&s.fwRight>=3?" — je mist vaker rechts.":"."}</div>`:""}
    <div class="label">Scoreverdeling per hole</div>
    <div class="dist" role="img" aria-label="${parts.map(p=>`${p[1]} ${p[2]}`).join(", ")}">${parts.filter(p=>p[2]).map(p=>`<i class="${p[0]}" style="flex:${p[2]}"></i>`).join("")}</div>
    <div class="legend">${parts.map(p=>`<span><i class="${p[0]}"></i>${p[1]} ${Math.round(p[2]/tot*100)}%</span>`).join("")}</div>
    ${Object.keys(s.byPar).length?`<div class="label">Gemiddeld per soort hole</div>
    <div class="breakdown">${Object.entries(s.byPar).map(([p,v])=>`<span>Par ${p} <span class="small">(${v.n}×)</span></span><span>${n1(v.avg)} <span class="small">(${vs(v.vs)})</span></span>`).join("")}</div>`:""}
    ${s.best?`<div class="label">Beste ronde</div><div>${esc(s.best.course)} · ${esc(fmt(s.best.date))}: <b>${s.best.strokes}</b> slagen (${vs(s.best.vs)}) over ${s.best.played} holes</div>`:""}
    ${s.last.length>=2?`<div class="label">Laatste ${s.last.length} rondes (t.o.v. par, per 18)</div>
    <div class="trend">${s.last.map(x=>`<span class="${(x.vs18||0)>0?"over":""}" style="height:${Math.max(4,Math.abs(x.vs18||0)/maxAbs*100)}%" title="${esc(fmt(x.date))}: ${vs(x.vs18)}"></span>`).join("")}</div>
    <div class="small">Lager is beter.${s.trend!=null?` Je laatste 5 rondes zijn gemiddeld <b>${Math.abs(s.trend).toFixed(1).replace(".",",")} slag${Math.abs(s.trend)>=1.05?"en":""} ${s.trend<0?"beter":"slechter"}</b> dan de 5 daarvoor.`:""}</div>`:""}
  </section>`;
}
// Eerdere rondes: datum, baan, score; uitklappen voor de scorekaart; verwijderen met twee keer tikken
function historyCard(){
  if(!history.length)return`<section class="card"><h2>Eerdere rondes</h2><div class="small">Nog geen bewaarde rondes. Een ronde wordt bewaard als je op de laatste hole je score invult en afrondt, of met de knop <b>Ronde bewaren</b>.</div></section>`;
  const fmt=d=>{const p=String(d).split("-");return p.length===3?`${p[2]}-${p[1]}-${p[0]}`:d;};
  const vsTxt=v=>v===0?"E":(v>0?"+":"−")+Math.abs(v);
  return`<section class="card"><h2>Eerdere rondes (${history.length})</h2>
    <div class="hist">${history.map(x=>{const open=ui.histOpen===x.id,armed=ui.armedRound===x.id;
      return`<div class="hist-row">
        <button type="button" class="hist-main" data-hist="${esc(x.id)}" aria-expanded="${open}">
          <span><b>${esc(x.course)}</b>${x.loop?` <span class="small">· ${esc(x.loop)}</span>`:""}<br><span class="small">${esc(fmt(x.date))} · ${x.played} hole${x.played>1?"s":""}${x.putts?` · ${x.putts} putts`:""}</span></span>
          <span class="hist-score"><b>${x.strokes}</b><span class="${x.vs<0?"under":x.vs>0?"over":""}">${vsTxt(x.vs)}</span></span>
        </button>
        ${open?`<div class="hist-card">${x.holes.map(h=>`<div class="hc ${h.score==null?"":h.score<h.par?"u":h.score>h.par?"o":""}"><span>${esc(h.no)}</span><b>${h.score??"–"}</b><small>par ${h.par}</small></div>`).join("")}</div>
          <button type="button" class="btn ${armed?"warn":"ghost"}" data-delround="${esc(x.id)}">${armed?"Tik nogmaals om deze ronde te verwijderen":"Verwijder deze ronde"}</button>`:""}
      </div>`;}).join("")}</div>
  </section>`;
}
