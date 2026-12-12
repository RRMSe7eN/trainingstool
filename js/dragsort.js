/* Mijn Caddy - dragsort.js
   Clubs sorteren door te slepen (vinger of muis) of met de pijltjestoetsen, ook tussen de twee secties. */
"use strict";
/* Slepen om de tas te sorteren (vinger, muis of pijltjestoetsen) */
let drag=null;
function commitOrder(){
  const order=[];
  view.querySelectorAll(".bag[data-section]").forEach(l=>l.querySelectorAll(".club[data-id]").forEach(r=>order.push({id:r.dataset.id,inBag:l.dataset.section==="in"})));
  const pos={};order.forEach((o,i)=>{pos[o.id]=i;});
  bag.clubs.forEach(c=>{const o=order[pos[c.id]];if(o)c.inBag=o.inBag;});
  bag.clubs.sort((a,b)=>(pos[a.id]??999)-(pos[b.id]??999));
  bag.manual=true;persist();
}
view.addEventListener("pointerdown",e=>{
  const g=e.target.closest(".grip");if(!g)return;
  e.preventDefault();
  const row=g.closest(".club");
  view.querySelectorAll(".picker").forEach(p=>p.remove());ui.picking=null;
  drag={row,grip:g,from:row.parentElement.dataset.section};
  try{g.setPointerCapture(e.pointerId);}catch(err){}
  row.classList.add("dragging");view.classList.add("is-dragging");
});
view.addEventListener("pointermove",e=>{
  if(!drag)return;e.preventDefault();
  const y=e.clientY;
  // Welke sectie zit de vinger in (of het dichtst bij)?
  const lists=[...view.querySelectorAll(".bag[data-section]")];
  let list=null,best=Infinity;
  lists.forEach(l=>{const b=l.getBoundingClientRect();const d=y<b.top?b.top-y:y>b.bottom?y-b.bottom:0;if(d<best){best=d;list=l;}});
  if(!list)return;
  const empty=list.querySelector(".empty");if(empty)empty.remove();
  const rows=[...list.querySelectorAll(".club[data-id]")].filter(r=>r!==drag.row);
  let before=null;
  for(const r of rows){const b=r.getBoundingClientRect();if(y<b.top+b.height/2){before=r;break;}}
  if(before){if(drag.row.nextElementSibling!==before)list.insertBefore(drag.row,before);}
  else{const last=rows[rows.length-1];if(last){if(last.nextElementSibling!==drag.row)last.after(drag.row);}else if(drag.row.parentElement!==list)list.appendChild(drag.row);}
  lists.forEach(l=>l.classList.toggle("drop",l===list&&l.dataset.section!==drag.from));
  if(y<90)window.scrollBy(0,-12);else if(y>window.innerHeight-130)window.scrollBy(0,12);
});
function endDrag(){
  if(!drag)return;
  drag.row.classList.remove("dragging");view.classList.remove("is-dragging");
  const moved=drag.row.parentElement.dataset.section!==drag.from,name=drag.row.querySelector(".cn").textContent;
  drag=null;commitOrder();
  if(moved)ui.swapMsg=bag.clubs.find(c=>c.name===name&&c.inBag!==false)?`${name} zit nu in je tas.`:`${name} staat nu bij 'niet in mijn tas'.`;
  render();
}
view.addEventListener("pointerup",endDrag);
view.addEventListener("pointercancel",endDrag);
view.addEventListener("keydown",e=>{
  const g=e.target.closest&&e.target.closest(".grip");if(!g||(e.key!=="ArrowUp"&&e.key!=="ArrowDown"))return;
  e.preventDefault();
  const row=g.closest(".club"),id=row.dataset.id,i=bag.clubs.findIndex(c=>c.id===id),j=i+(e.key==="ArrowUp"?-1:1);
  if(j<0||j>=bag.clubs.length)return;
  const [c]=bag.clubs.splice(i,1);bag.clubs.splice(j,0,c);bag.manual=true;persist();render();
  const ng=view.querySelector(`.club[data-id="${CSS.escape(id)}"] .grip`);if(ng)ng.focus();
});
