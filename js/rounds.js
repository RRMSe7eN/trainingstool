/* Mijn Caddy - rounds.js
   Eerdere rondes: een voltooide ronde bewaren, terugkijken en verwijderen. Opgeslagen op dit toestel. */
"use strict";
let history=[];
function loadHistory(){try{const h=JSON.parse(localStorage.getItem(LS+".history")||"[]");if(Array.isArray(h))history=h;}catch(e){history=[];}}
function saveHistory(){try{localStorage.setItem(LS+".history",JSON.stringify(history));}catch(e){}}

// Slagen, par, gespeelde holes en putts van een lijst holes
function roundTotals(holes){
  let strokes=0,par=0,played=0,putts=0;
  holes.forEach(h=>{if(h.score!=null){strokes+=h.score;par+=h.par;played++;if(h.putts!=null)putts+=h.putts;}});
  return{strokes,par,played,putts,vs:strokes-par};
}
// Holenummer zoals op de scorekaart (bij twee keer rond of twee lussen: doorlopend 1–18)
function holeLabel(i){
  if(course&&course.holes&&course.holes[i]){
    const doorlopend=course.holes.some(x=>x.lap===2)||new Set(course.holes.map(x=>x.loop)).size>1;
    return doorlopend?(course.startPos||1)+i:course.holes[i].no;
  }
  return i+1;
}
// De huidige ronde bewaren in de geschiedenis. Nog een keer bewaren werkt dezelfde ronde bij (geen dubbele).
function archiveRound(){
  const t=roundTotals(round.holes);if(!t.played)return null;
  const entry={id:round.archiveId||("r"+Date.now().toString(36)),date:round.started||new Date().toISOString().slice(0,10),
    course:round.course||(course&&course.name)||"Ronde",loop:course&&course.holes&&course.holes[0]?course.holes[0].loop||"":"",
    holes:round.holes.map((h,i)=>({no:String(holeLabel(i)),par:h.par,score:h.score,putts:h.putts,fw:h.fw||null})),...t};
  round.archiveId=entry.id;
  const i=history.findIndex(x=>x.id===entry.id);
  if(i>=0)history[i]=entry;else history.unshift(entry);
  history=history.slice(0,200);saveHistory();persist();
  return entry;
}
function deleteRound(id){history=history.filter(x=>x.id!==id);saveHistory();}
// Lege nieuwe ronde op dezelfde baan en dezelfde holes
function freshRound(){
  return course&&course.holes&&course.holes.length?newRound(course.holes.length,course.name,course.holes.map(h=>h.par)):newRound(18,round.course);
}
