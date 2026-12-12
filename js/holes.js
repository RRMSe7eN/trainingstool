/* Mijn Caddy - holes.js
   Holerichting en eigen correcties: welke kant van een hole de tee is en welke de green, omdraaien,
   en zelf geplaatste tee/green toepassen. Pure logica op de baangegevens (geen scherm). */
"use strict";
// Holelijnen zijn in OpenStreetMap soms van green naar tee getekend. Bepaal per hole welk uiteinde bij een green
// en welk bij een tee ligt, draai de lijn zo nodig om en koppel daarna de juiste green.
// Per lus kiezen we de richting van alle holes samen: elk uiteinde moet passen bij een green of tee, én
// de green van hole N ligt meestal vlak bij de tee van hole N+1. Zo klopt ook een hole zonder ingetekende green.
function orientHoles(holes,feats){
  const greens=feats.filter(f=>f.t==="green").map(f=>f.pts),tees=feats.filter(f=>f.t==="tee").map(f=>f.pts);
  const near=(p,polys)=>{let m=150;polys.forEach(pg=>{const d=pg.length>2&&pip(p,pg)?0:dist(p,centroid(pg));if(d<m)m=d;});return m;};
  // Altijd vanaf de originele kaartlijn rekenen (eigen tee/green-plekken worden daarna toegepast)
  holes.forEach(h=>{if(!h.line)return;if(!h.osm)h.osm=h.flipped?h.line.slice().reverse():h.line.slice();h.line=h.osm.slice();h.flipped=false;h.len=lineLen(h.line);});
  const groups={};holes.forEach(h=>{if(h.line&&h.line.length>1)(groups[h.loop]=groups[h.loop]||[]).push(h);});
  Object.values(groups).forEach(hs=>{
    hs.sort((a,b)=>(parseInt(a.no,10)||99)-(parseInt(b.no,10)||99));
    const ends=h=>[h.line[0],h.line[h.line.length-1]];
    // orientatie 0 = zoals getekend, 1 = omgekeerd
    // Een green aan het eind is sterk bewijs; een tee aan het begin zwak, want de tee van de volgende hole ligt vaak naast de green
    const ev=hs.map(h=>{const[s,e]=ends(h);return[near(e,greens)+0.3*near(s,tees),near(s,greens)+0.3*near(e,tees)];});
    const st=(h,o)=>ends(h)[o?1:0],en=(h,o)=>ends(h)[o?0:1];
    const best=[[ev[0][0],ev[0][1]]],from=[[0,0]];
    for(let i=1;i<hs.length;i++){
      best.push([0,0]);from.push([0,0]);
      for(let o=0;o<2;o++){
        let m=Infinity,arg=0;
        // Volgorde (green N vlak bij tee N+1) telt alleen licht mee: beslist pas als green/tee-bewijs twijfelachtig is
        for(let p=0;p<2;p++){const v=best[i-1][p]+Math.min(dist(en(hs[i-1],p),st(hs[i],o)),400)*0.1;if(v<m){m=v;arg=p;}}
        best[i][o]=m+ev[i][o];from[i][o]=arg;
      }
    }
    let o=best[hs.length-1][0]<=best[hs.length-1][1]?0:1;
    for(let i=hs.length-1;i>=0;i--){
      if(o===1){hs[i].line=hs[i].line.slice().reverse();hs[i].flipped=!hs[i].flipped;}
      const prev=i>0?from[i][o]:0;o=prev;
    }
  });
  holes.forEach(h=>matchGreen(h,greens));
  return holes;
}
function matchGreen(h,greens){
  if(!h.line||h.line.length<2)return;
  const end=h.line[h.line.length-1];let best=null,bd=90;
  greens.forEach(gr=>{const d=gr.length>2&&pip(end,gr)?0:dist(end,centroid(gr));if(d<bd){bd=d;best=gr;}});
  h.green=best;
}
// Holes die je zelf hebt omgedraaid (onthouden per baan)
function applyFlips(){
  if(!course)return;
  const greens=course.feats.filter(f=>f.t==="green").map(f=>f.pts);
  const flips=course.flips||{},fix=course.gfix||{},tfix=course.tfix||{};
  // Oude opslag (true = "omdraaien") is niet betrouwbaar meer nu de automatische richting beter is: weglaten
  Object.keys(flips).forEach(k=>{if(!Array.isArray(flips[k]))delete flips[k];});
  course.allHoles.forEach(h=>{
    const k=h.loop+"|"+h.no;
    // Zelf gekozen tee-kant (een punt)
    const f=flips[k];
    if(Array.isArray(f)){const s=h.line[0],e=h.line[h.line.length-1];if(dist(e,f)<dist(s,f)){h.line=h.line.slice().reverse();h.flipped=!h.flipped;matchGreen(h,greens);}}
    // Zelf geplaatste tee: begin van de holelijn
    if(tfix[k]){h.tfix=tfix[k];h.line=[tfix[k],...h.line.slice(1)];}else delete h.tfix;
    // Zelf geplaatste green: een green-vlak van ±25 m doorsnee rond het gekozen punt, en de holelijn eindigt daar
    if(fix[k]){h.gfix=fix[k];h.green=circlePoly(fix[k],12);h.line=[...h.line.slice(0,-1),fix[k]];}else delete h.gfix;
    if(h.line.length<2)h.line=[h.line[0],h.line[0]];
    h.len=lineLen(h.line);
  });
}
// Gespeelde holes (course.holes) gelijkzetten met de gecorrigeerde holes van de baan
function syncHoles(){
  if(!course||!course.allHoles)return;
  applyFlips();
  course.holes.forEach(h=>{const m=course.allHoles.find(x=>x.loop===h.loop&&x.no===h.no);if(m&&m!==h){h.line=m.line;h.green=m.green;h.flipped=m.flipped;h.len=m.len;h.osm=m.osm;
    if(m.gfix)h.gfix=m.gfix;else delete h.gfix;if(m.tfix)h.tfix=m.tfix;else delete h.tfix;}});
}
