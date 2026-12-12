/* Mijn Caddy - map.js
   Holekaart (luchtfoto of kaart), meten op de kaart en eigen tee/green plaatsen. */
"use strict";
let mapAttr="";
function mapSvg(h,g){
  const gc=greenCenter(h),tee=h.line[0];
  const th=brg(tee,gc)*D,c=Math.cos(th),s=Math.sin(th);
  const o=[(tee[0]+gc[0])/2,(tee[1]+gc[1])/2],kx=111320*Math.cos(o[0]*D),ky=110540;
  const P=pt=>{const x=(pt[1]-o[1])*kx,y=(pt[0]-o[0])*ky;return[x*c-y*s,-(x*s+y*c)];};
  const p=me();const showMe=g&&!g.far;
  const pts=[...h.line,...(h.green||[]),...(showMe?[p]:[])].map(P);
  let x0=Math.min(...pts.map(q=>q[0]))-30,x1=Math.max(...pts.map(q=>q[0]))+30,y0=Math.min(...pts.map(q=>q[1]))-30,y1=Math.max(...pts.map(q=>q[1]))+30;
  const box=document.getElementById("map");const ar=box?box.clientWidth/box.clientHeight:0.65;
  let w=x1-x0,hh=y1-y0;
  if(w/hh<ar){const nw=hh*ar;x0-=(nw-w)/2;w=nw;}else{const nh=w/ar;y0-=(nh-hh)/2;hh=nh;}
  const near=f=>f.pts.some(q=>{const v=P(q);return v[0]>x0-80&&v[0]<x0+w+80&&v[1]>y0-80&&v[1]<y0+hh+80;});
  const path=a=>a.map(P).map((v,i)=>(i?"L":"M")+v[0].toFixed(1)+" "+v[1].toFixed(1)).join("");
  const fill={fairway:"var(--map-fair)",green:"var(--map-green)",bunker:"var(--map-sand)",water:"var(--map-water)",tee:"var(--map-tee)",wood:"var(--map-wood)"};
  const fs=w/20;
  const photo=ui.mapStyle!=="map";
  let out=`<svg id="mapsvg" viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${hh.toFixed(1)}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${photo?"Luchtfoto":"Kaart"} van hole ${esc(holeName(h))}">
    <rect x="${x0}" y="${y0}" width="${w}" height="${hh}" fill="var(--map-rough)"/>`;
  if(photo){
    // Luchtfoto-tegels (Web Mercator) onder de gedraaide kaart leggen
    const inv=(sx,sy)=>{const xp=sx,yp=-sy;const x=xp*c+yp*s,y=-xp*s+yp*c;return[o[0]+y/ky,o[1]+x/kx];};
    const cs=[inv(x0,y0),inv(x0+w,y0),inv(x0,y0+hh),inv(x0+w,y0+hh)];
    const la0=Math.min(...cs.map(q=>q[0])),la1=Math.max(...cs.map(q=>q[0])),lo0=Math.min(...cs.map(q=>q[1])),lo1=Math.max(...cs.map(q=>q[1]));
    const nl=la0>50.7&&la1<53.6&&lo0>3.2&&lo1<7.3;
    const tx=(lon,z)=>Math.floor((lon+180)/360*2**z),ty=(lat,z)=>Math.floor((1-Math.log(Math.tan(lat*D)+1/Math.cos(lat*D))/Math.PI)/2*2**z);
    let z=nl?19:18;
    while(z>14&&(tx(lo1,z)-tx(lo0,z)+1)*(ty(la0,z)-ty(la1,z)+1)>36)z--;
    const lonOf=(x,z)=>x/2**z*360-180,latOf=(y,z)=>Math.atan(Math.sinh(Math.PI*(1-2*y/2**z)))/D;
    let imgs="";
    for(let X=tx(lo0,z);X<=tx(lo1,z);X++)for(let Y=ty(la1,z);Y<=ty(la0,z);Y++){
      const W=lonOf(X,z),E=lonOf(X+1,z),N=latOf(Y,z),S=latOf(Y+1,z);
      const url=nl?`https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/${z}/${X}/${Y}.jpeg`:`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${Y}/${X}`;
      imgs+=`<image href="${url}" x="${((W-o[1])*kx-0.3).toFixed(2)}" y="${(-(N-o[0])*ky-0.3).toFixed(2)}" width="${((E-W)*kx+0.6).toFixed(2)}" height="${((N-S)*ky+0.6).toFixed(2)}" preserveAspectRatio="none"/>`;
    }
    out+=`<g transform="rotate(${(-th/D).toFixed(3)})">${imgs}</g>`;
    mapAttr=nl?"© PDOK Luchtfoto":"© Esri World Imagery";
    // Alleen de green omlijnen; de rest is op de foto te zien
    course.feats.filter(f=>f.t==="green"&&near(f)).forEach(f=>{out+=`<path d="${path(f.pts)}Z" fill="rgba(191,229,154,.18)" stroke="#E8FFD0" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`;});
  }else{
    mapAttr="© OpenStreetMap";
    ["wood","fairway","tee","water","bunker","green"].forEach(t=>course.feats.filter(f=>f.t===t&&near(f)).forEach(f=>{out+=`<path d="${path(f.pts)}Z" fill="${fill[t]}" stroke="rgba(0,0,0,.15)" stroke-width="1" vector-effect="non-scaling-stroke"/>`;}));
    course.feats.filter(f=>f.t==="treerow"&&near(f)).forEach(f=>{out+=`<path d="${path(f.pts)}" fill="none" stroke="var(--map-wood)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;});
    course.feats.filter(f=>f.t==="tree"&&near(f)).forEach(f=>{const v=P(f.pts[0]);out+=`<circle cx="${v[0].toFixed(1)}" cy="${v[1].toFixed(1)}" r="4" fill="var(--map-wood)"/>`;});
  }
  const plan=lastPlan&&lastPlan.h===h?lastPlan:null;
  out+=`<path d="${path(h.line)}" fill="none" stroke="var(--map-line)" stroke-width="1.5" stroke-dasharray="5 5" vector-effect="non-scaling-stroke" opacity="${plan?".45":".9"}"/>`;
  // Slagenplan: lijnen per slag (approach geel gestippeld) en genummerde landingspunten met de club
  let planMarks="";
  if(plan){
    let prev=P(plan.from);
    plan.marks.forEach(mk=>{
      const Q=P(mk.last?plan.gc:pointAlong(plan.path,mk.m));
      const appr=mk.lbl==="Approach";
      out+=`<line x1="${prev[0].toFixed(1)}" y1="${prev[1].toFixed(1)}" x2="${Q[0].toFixed(1)}" y2="${Q[1].toFixed(1)}" stroke="${appr?"var(--flag)":"#fff"}" stroke-width="${appr?3:2.5}" ${appr?'stroke-dasharray="6 4"':""} stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
      if(!mk.last){
        planMarks+=`<circle cx="${Q[0].toFixed(1)}" cy="${Q[1].toFixed(1)}" r="${(fs*0.32).toFixed(1)}" fill="var(--green)" stroke="#fff" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
      }
      // Label met de club die je vanaf dit punt slaat (bij het vertrekpunt van de slag)
      const lx=prev[0]+fs*0.7,ly=prev[1]-fs*0.9,txt=`${mk.no} ${mk.club}`,tw=fs*(txt.length*0.36+0.6);
      planMarks+=`<g><rect x="${lx.toFixed(1)}" y="${(ly-fs*0.62).toFixed(1)}" width="${tw.toFixed(1)}" height="${(fs*0.95).toFixed(1)}" rx="${(fs*0.2).toFixed(1)}" fill="${appr?"var(--flag)":"rgba(0,0,0,.72)"}"/>
        <text x="${(lx+fs*0.3).toFixed(1)}" y="${(ly+fs*0.1).toFixed(1)}" font-size="${(fs*0.62).toFixed(1)}" font-family="Inter,system-ui,sans-serif" font-weight="600" fill="${appr?"#1B1A0F":"#fff"}">${esc(txt)}</text></g>`;
      prev=Q;
    });
  }
  const G=P(gc),T=P(tee);
  // Teebox: gestippeld vierkant met het holenummer
  const tb=fs*1.7;
  out+=`<rect x="${(T[0]-tb/2).toFixed(1)}" y="${(T[1]-tb/2).toFixed(1)}" width="${tb.toFixed(1)}" height="${tb.toFixed(1)}" rx="${(tb*0.08).toFixed(1)}" fill="rgba(0,0,0,.35)" stroke="#fff" stroke-width="2" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>
    <text x="${T[0]}" y="${T[1]+fs*0.3}" font-size="${fs*0.85}" text-anchor="middle" font-family="Barlow Condensed,sans-serif" font-weight="700" fill="#fff">${esc(h.no)}</text>`;
  if(h.gfix)out+=`<path d="${path(h.green)}Z" fill="rgba(240,190,44,.18)" stroke="var(--flag)" stroke-width="2" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>`;
  out+=`<line x1="${G[0]}" y1="${G[1]}" x2="${G[0]}" y2="${G[1]-fs*1.6}" stroke="var(--ink)" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="M${G[0]} ${G[1]-fs*1.6}l${fs*1.1} ${fs*0.35}l-${fs*1.1} ${fs*0.35}z" fill="var(--flag)"/>`;
  out+=planMarks;
  const from=showMe?p:tee;
  if(live.tap){
    const A=P(from),B=P(live.tap);
    const d1=dist(from,live.tap),d2=dist(live.tap,gc);
    const lbl=(a,b,t)=>{const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;return`<g><rect x="${mx-fs*1.3}" y="${my-fs*0.7}" width="${fs*2.6}" height="${fs*1.3}" rx="${fs*0.3}" fill="rgba(0,0,0,.7)"/><text x="${mx}" y="${my+fs*0.35}" font-size="${fs}" text-anchor="middle" font-family="Barlow Condensed,sans-serif" font-weight="700" fill="#fff">${t}</text></g>`;};
    out+=`<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="#fff" stroke-width="2" vector-effect="non-scaling-stroke"/><line x1="${B[0]}" y1="${B[1]}" x2="${G[0]}" y2="${G[1]}" stroke="var(--flag)" stroke-width="2" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>
      <circle cx="${B[0]}" cy="${B[1]}" r="${fs*0.4}" fill="var(--flag)" stroke="#000" stroke-width="1" vector-effect="non-scaling-stroke"/>${lbl(A,B,r(d1))}${lbl(B,G,r(d2))}`;
  }
  if(showMe){const M=P(p);out+=`<circle cx="${M[0]}" cy="${M[1]}" r="${Math.min(live.pos.acc,60)}" fill="var(--map-me)" opacity=".15"/><circle cx="${M[0]}" cy="${M[1]}" r="${fs*0.45}" fill="var(--map-me)" stroke="#fff" stroke-width="2" vector-effect="non-scaling-stroke"/>`;}
  out+="</svg>";
  mapProj={c,s,o,kx,ky};
  return out;
}
let mapProj=null;
function mapTap(ev){
  const svg=document.getElementById("mapsvg");if(!svg||!mapProj)return;
  const pt=svg.createSVGPoint();pt.x=ev.clientX;pt.y=ev.clientY;
  const q=pt.matrixTransform(svg.getScreenCTM().inverse());
  const {c,s,o,kx,ky}=mapProj;const xp=q.x,yp=-q.y;
  const x=xp*c+yp*s,y=-xp*s+yp*c;
  const pt2=[o[0]+y/ky,o[1]+x/kx];
  if(live.placeGreen){setGreenFix(curHole(),pt2);live.placeGreen=false;render();return;}
  if(live.placeTee){setTeeFix(curHole(),pt2);live.placeTee=false;render();return;}
  live.tap=pt2;render();
}
// Green zelf neerzetten: onthouden per baan en hole
function setTeeFix(h,pt){
  if(!h||!course.allHoles)return;
  course.tfix=course.tfix||{};const k=h.loop+"|"+h.no;
  if(pt)course.tfix[k]=[rd6(pt[0]),rd6(pt[1])];else delete course.tfix[k];
  saveFixes();orientHoles(course.allHoles,course.feats);syncHoles();
  live.elevGreen={};live.tap=null;saveCourse();ensureElev();
}
function saveFixes(){try{localStorage.setItem(LS+".tfix."+course.type+course.id,JSON.stringify(course.tfix||{}));localStorage.setItem(LS+".gfix."+course.type+course.id,JSON.stringify(course.gfix||{}));localStorage.setItem(LS+".flips."+course.type+course.id,JSON.stringify(course.flips||{}));}catch(e){}}
function setGreenFix(h,pt){
  if(!h||!course.allHoles)return;
  course.gfix=course.gfix||{};const k=h.loop+"|"+h.no;
  if(pt)course.gfix[k]=[rd6(pt[0]),rd6(pt[1])];else delete course.gfix[k];
  saveFixes();orientHoles(course.allHoles,course.feats);syncHoles();
  live.elevGreen={};live.tap=null;saveCourse();ensureElev();
}

