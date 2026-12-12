/* Mijn Caddy - stats.js
   Statistieken over je bewaarde rondes: gemiddelden, beste ronde, scoreverdeling, per par en de trend.
   Pure rekenlogica (geen scherm), zodat alles te testen is. */
"use strict";

// rounds = lijst bewaarde rondes (zoals in history). Telt alleen holes met een score.
function roundStats(rounds){
  const rs=(rounds||[]).filter(x=>x&&Array.isArray(x.holes)&&x.holes.some(h=>h.score!=null));
  if(!rs.length)return null;
  let holes=0,strokes=0,par=0,putts=0,puttHoles=0,gir=0,girHoles=0,fwHit=0,fwLeft=0,fwRight=0,fwN=0;
  const dist={eagle:0,birdie:0,par:0,bogey:0,double:0}; // eagle = eagle of beter, double = dubbel of slechter
  const byPar={3:{n:0,s:0},4:{n:0,s:0},5:{n:0,s:0}};
  rs.forEach(x=>x.holes.forEach(h=>{
    if(h.score==null)return;
    holes++;strokes+=h.score;par+=h.par;
    const d=h.score-h.par;
    dist[d<=-2?"eagle":d===-1?"birdie":d===0?"par":d===1?"bogey":"double"]++;
    if(byPar[h.par]){byPar[h.par].n++;byPar[h.par].s+=h.score;}
    if(h.putts!=null){putts+=h.putts;puttHoles++;girHoles++;
      // Green in regulation: op de green in (par − 2) slagen of minder
      if(h.score-h.putts<=h.par-2)gir++;}
    if(h.par>3&&h.fw){fwN++;if(h.fw==="hit")fwHit++;else if(h.fw==="left")fwLeft++;else fwRight++;}
  }));
  // Score t.o.v. par omgerekend naar 18 holes, zodat rondes van 9 en 18 holes te vergelijken zijn
  const per18=x=>{const t=roundTotals(x.holes);return t.played?t.vs*18/t.played:null;};
  const full=rs.map(x=>({x,t:roundTotals(x.holes)}));
  const comparable=full.filter(o=>o.t.played>=9);
  const best=comparable.length?comparable.reduce((a,b)=>per18(b.x)<per18(a.x)?b:a).x:null;
  // Trend: gemiddelde van de laatste 5 rondes tegenover de 5 daarvoor (nieuwste staan vooraan in history)
  const avgOf=list=>{const v=list.map(per18).filter(n=>n!=null);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null;};
  const recent=avgOf(rs.slice(0,5)),before=rs.length>=6?avgOf(rs.slice(5,10)):null;
  return{
    rounds:rs.length,holes,
    avgVsPer18:avgOf(rs),
    avgPerHole:strokes/holes,
    puttsPerHole:puttHoles?putts/puttHoles:null,
    puttsPer18:puttHoles?putts/puttHoles*18:null,
    girPct:girHoles?gir/girHoles*100:null,
    fwPct:fwN?fwHit/fwN*100:null,fwLeft,fwRight,fwN,
    dist,
    byPar:Object.fromEntries(Object.entries(byPar).filter(([,v])=>v.n).map(([p,v])=>[p,{n:v.n,avg:v.s/v.n,vs:v.s/v.n-p}])),
    best:best?{id:best.id,date:best.date,course:best.course,strokes:roundTotals(best.holes).strokes,played:roundTotals(best.holes).played,vs:roundTotals(best.holes).vs}:null,
    recent,before,
    trend:recent!=null&&before!=null?recent-before:null,
    last:rs.slice(0,10).map(x=>({id:x.id,date:x.date,vs18:per18(x)})).reverse()
  };
}
