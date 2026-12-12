/* Mijn Caddy - render.js
   Het scherm tekenen: render() bouwt het huidige tabblad opnieuw op; softRender() doet dat automatisch
   (GPS, weer) maar niet als je aan het typen bent. Ook: achtergrond vastzetten en het knoppenblok seg(). */
"use strict";
/* ================= Weergave ================= */
const view=document.getElementById("view");
let rq=false;
// Automatisch hertekenen (bij nieuwe GPS-positie, weer, enz.). Niet als je aan het typen bent, als de score-overlay
// openstaat, of op het scherm "Kies je baan": daar verandert GPS niets en zou het je invoer onderbreken.
function softRender(){
  gpsPill();
  if(ui.tab!=="baan"&&ui.tab!=="slag")return;
  if(ui.sheet)return;
  if(ui.tab==="baan"&&(!course||ui.chooser))return;
  const a=document.activeElement;if(a&&view.contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return;
  if(rq)return;rq=true;requestAnimationFrame(()=>{rq=false;render();});
}
function render(){
  document.querySelectorAll("nav.tabs button").forEach(b=>{if(b.dataset.tab===ui.tab)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});
  const act=document.activeElement,fid=act&&(act.tagName==="INPUT"||act.tagName==="TEXTAREA")&&view.contains(act)?act.id:null;
  const sel=fid&&act.selectionStart!=null?[act.selectionStart,act.selectionEnd]:null;
  if(ui.tab==="plan")ui.tab="slag"; // het tabblad Plan is opgegaan in Baan en Slag
  // Uitgeklapte uitleg (details met data-key) open houden als het scherm opnieuw getekend wordt (bijv. bij een GPS-update)
  const openKeys=new Set([...view.querySelectorAll("details[data-key][open]")].map(d=>d.dataset.key));
  view.innerHTML=({baan:viewBaan,slag:viewSlag,ronde:viewRonde,tas:viewTas}[ui.tab]||viewBaan)()+scoreSheet();
  view.querySelectorAll("details[data-key]").forEach(d=>{if(openKeys.has(d.dataset.key))d.open=true;});
  ui.sheetAnim=false;
  lockScroll(!!ui.sheet);
  if(fid){const n=document.getElementById(fid);if(n){n.focus({preventScroll:true});if(sel)try{n.setSelectionRange(sel[0],sel[1]);}catch(e){}}}
}
// Achtergrond vastzetten zolang de score-overlay openstaat (iPhone: overflow:hidden alleen is niet genoeg)
let lockY=null;
function lockScroll(on){
  if(on&&lockY==null){lockY=window.scrollY;document.body.style.top=(-lockY)+"px";document.body.classList.add("locked");}
  else if(!on&&lockY!=null){document.body.classList.remove("locked");document.body.style.top="";window.scrollTo(0,lockY);lockY=null;}
}
function seg(name,opts,cur){return`<div class="seg" role="group">${opts.map(([v,t])=>`<button type="button" data-set="${name}" data-val="${v}" aria-pressed="${String(v)===String(cur)}">${t}</button>`).join("")}</div>`;}
