/* Mijn Caddy - backup.js
   Back-up als tekst: je tas, metingen en eerdere rondes. Bij terugzetten wordt alles gecontroleerd en opgeschoond,
   want de tekst kan door iedereen zijn aangepast. Pure logica (geen scherm), zodat het te testen is. */
"use strict";

function backupText(){
  return JSON.stringify({clubs:bag.clubs,fav:bag.fav,shots:bag.shots||[],autoLearn:bag.autoLearn!==false,manual:!!bag.manual,history});
}
// Leest een back-up. Geeft {bag, history} terug (history = null als de back-up geen rondes had), of gooit een fout.
function parseBackup(text){
  const d=JSON.parse(text);
  if(!d||!Array.isArray(d.clubs))throw new Error("geen clubs");
  const newBag={
    clubs:d.clubs.slice(0,40).map((c,i)=>({id:String(c&&c.id||"r"+i).slice(0,30),name:String(c&&c.name||"Club").slice(0,24),carry:clubNum(c&&c.carry),total:clubNum(c&&c.total),brand:String(c&&c.brand||"").slice(0,24),inBag:!c||c.inBag!==false})),
    fav:clampInt(d.fav,30,200,90),example:false,version:BAG_VERSION,orderV:1,manual:!!d.manual,autoLearn:d.autoLearn!==false,
    shots:Array.isArray(d.shots)?d.shots.filter(s=>s&&typeof s.d==="number"&&isFinite(s.d)).slice(-500):[]
  };
  let rounds=null;
  if(Array.isArray(d.history)){
    rounds=d.history.filter(x=>x&&Array.isArray(x.holes)).slice(0,200).map(x=>({
      id:String(x.id||("r"+Math.random().toString(36).slice(2))).slice(0,30),date:String(x.date||"").slice(0,10),
      course:String(x.course||"Ronde").slice(0,80),loop:String(x.loop||"").slice(0,40),
      holes:x.holes.slice(0,36).map(h=>({no:String(h&&h.no||"").slice(0,4),par:clampInt(h&&h.par,3,6,4),
        score:h&&h.score!=null?clampInt(h.score,1,20,null):null,putts:h&&h.putts!=null?clampInt(h.putts,0,10,null):null,
        fw:h&&["left","hit","right"].includes(h.fw)?h.fw:null}))
    })).map(x=>Object.assign(x,roundTotals(x.holes)));
  }
  return{bag:newBag,history:rounds};
}
