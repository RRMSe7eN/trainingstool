/* Mijn Caddy - view-course.js
   Baan kiezen: zoeken op naam, banen in de buurt, en welke lus/holes je speelt. */
"use strict";
function courseSwitch(){
  if(ui.confirmCourse)return`<div class="confirm" style="width:100%"><span>Je ronde heeft scores. Ronde stoppen en ${ui.confirmCourse==="loops"?"andere lussen":"een andere baan"} kiezen?</span><button class="btn warn" type="button" data-act="chooserYes">Ja</button><button class="btn ghost" type="button" data-act="chooserNo">Nee</button></div>`;
  return`<div class="row">${course.allHoles&&(course.loops.length>1||course.allHoles.length>1)&&course.picked?`<button class="btn ghost" type="button" data-act="loops" style="min-height:38px;padding:6px 12px">Holes kiezen</button>`:""}<button class="btn ghost" type="button" data-act="chooser" style="min-height:38px;padding:6px 12px">Andere baan</button></div>`;
}
// Volle 9-holes lussen (geen par 3-baan) die je achter elkaar kunt spelen, zoals bij banen met 27 holes
const fullNine=l=>{const hs=course.allHoles.filter(h=>h.loop===l);return hs.length<=9&&hs.reduce((s,h)=>s+h.len,0)/Math.max(1,hs.length)>=200;};
function loopPicker(){
  const multi=course.loops.length>1;
  const prim=multi?(ui.loopSel||[])[0]:course.loops[0];
  const hs=prim!=null?selectedHoles():[],N=hs.length;
  const [a,b]=N?rangeOf(N):[0,0];
  const k=N?b-a+1:0;
  const mode=ui.rangeMode||"all";
  const primN=prim!=null?course.allHoles.filter(h=>h.loop===prim).length:0;
  const lbl=i=>{const h=hs[i];if(!h)return"";if(h.lap)return`Hole ${i+1}`;return h.loop!==prim?holeName(h):"Hole "+h.no;};
  const opts=(cur)=>hs.map((h,i)=>`<option value="${i+1}"${i+1===cur?" selected":""}>${esc(lbl(i))}</option>`).join("");
  // Bij een lus van 9 holes: tweede helft is dezelfde lus nog eens, of een andere volle 9-holes lus
  const seconds=primN&&primN<=9?[prim,...course.loops.filter(l=>l!==prim&&fullNine(prim)&&fullNine(l))]:[];
  const second=(ui.loopSel||[])[1]||prim;
  return`<section class="card"><h2>Wat speel je vandaag?</h2>
    ${multi?`<div class="small">Deze baan heeft meerdere banen of lussen. Kies er één.</div>
    <div class="list" role="radiogroup">${course.loops.map(l=>{const on=l===prim,cnt=course.allHoles.filter(h=>h.loop===l).length;
      return`<button type="button" role="radio" data-loop="${esc(l)}" aria-checked="${on}" aria-pressed="${on}" style="${on?"border-color:var(--green);border-width:2px":""}"><span><b>${esc(l||"Hoofdbaan")}</b></span><span>${cnt} holes${cnt<=9?" · 2× = 18":""}</span></button>`;}).join("")}</div>`:""}
    ${seconds.length>1?`<div class="field"><span class="label">Tweede 9 holes</span>${seg("loop2",seconds.map(l=>[l,l===prim?"Zelfde lus":l]),second)}</div>`:""}
    ${N>1?`<div class="field"><span class="label">Welke holes?</span>
      ${seg("rangeMode",[["all",`Alle ${N}`],["front",`Eerste ${Math.min(9,N)}`],...(N>9?[["back",`Laatste ${N-9}`]]:[]),["custom","Zelf kiezen"]],mode)}</div>
      ${mode==="custom"?`<div class="row"><label class="field"><span class="label">Van</span><select id="rangeFrom">${opts(a)}</select></label><label class="field"><span class="label">Tot en met</span><select id="rangeTo">${opts(b)}</select></label></div>
        <div class="small">Bijvoorbeeld hole 1 t/m 10 of 11 t/m 18 als je baan zo in tweeën is gedeeld. De app onthoudt je keuze.</div>`:""}`:""}
    ${primN&&primN<=9&&second===prim?`<div class="small">Deze lus heeft ${primN} holes. Voor 18 holes loop je hem twee keer: hole 10 t/m 18 zijn de holes 1 t/m 9 opnieuw.</div>`:""}
    ${k?`<div class="small">Je speelt ${k} hole${k>1?"s":""}: ${esc(lbl(a-1))}${k>1?` t/m ${esc(lbl(b-1))}`:""}.</div>`:""}
    <button class="btn wide" type="button" data-act="startLoops" ${k?"":"disabled"}>Start ronde${k?` (${k} holes)`:""}</button>
  </section>`;
}
function courseListHtml(){
  const s=live.search;
  if(live.searching&&!(s&&s.length))return`<div class="small">Zoeken…</div>`;
  if(s&&s.err)return`<div class="warnnote">${esc(s.err)}</div>`;
  if(s&&!s.length)return`<div class="small">Geen golfbaan gevonden${live.lastQ?` voor “${esc(live.lastQ)}”`:""}. Probeer een ander deel van de naam of de plaats.</div>`;
  if(s)return`<div class="list" role="listbox">${s.map((c,i)=>`<button type="button" role="option" data-course="${i}"><span><b>${esc(c.name)}</b>${c.place?`<br><span class="small">${esc(c.place)}</span>`:""}</span><span>${c.km!=null?c.km.toFixed(c.km<10?1:0)+" km":""}</span></button>`).join("")}</div>`;
  return"";
}
function chooser(){
  return`<section class="card">
    <h2>Kies je baan</h2>
    <label class="field"><span class="label">Zoek op naam of plaats</span>
      <input id="q" type="search" placeholder="Bijv. Kennemer of Zandvoort" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="${esc(ui.courseQ??live.lastQ??"")}"></label>
    <button class="btn ghost wide" type="button" data-act="nearby">Of: toon banen bij mij in de buurt</button>
    <div id="courseList">${courseListHtml()}</div>
    ${course?`<button class="btn ghost" type="button" data-act="chooserBack">Terug naar ${esc(course.name)}</button>`:""}
    <div class="small">Baan- en holegegevens komen van OpenStreetMap. Niet elke baan heeft daar holes ingetekend; dan werkt de app met weer en handmatige afstanden.</div>
  </section>`;
}
