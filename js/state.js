/* Mijn Caddy - state.js
   Toestand van de app (tas, ronde, baan, scherm, live-gegevens) en opslag op het toestel. */
"use strict";
/* ================= State ================= */
let bag=myBag();
let round=newRound(18);
let course=null; // {id,type,name,center,holes:[{ref,par,line,green,len}],feats:[{t,pts}]}
let ui={tab:"baan",dist:140,pin:"mid",lie:"fairway",wdx:0,wdy:0,wind:1,elev:0,temp:15,hole:0,
  planLen:360,planPar:4,hazard:210,auto:true,armed:null,confirmNew:false,confirmCourse:false};
const live={pos:null,gpsErr:null,watch:null,wx:null,wxAt:0,wxErr:null,elevMe:null,elevMeAt:null,elevGreen:{},
  search:null,searching:false,loadMsg:null,tap:null,suggest:null};

const LS="caddy.v2";
function loadLocal(){try{const s=JSON.parse(localStorage.getItem(LS)||"null");if(s){if(s.bag&&Array.isArray(s.bag.clubs))bag=s.bag;
  // Een tas die al op deze telefoon staat blijft altijd bewaard
  if(!bag.orderV){bag.orderV=1;bag.needsClubSort=true;}
  if(s.round&&Array.isArray(s.round.holes))round=s.round;if(s.ui)Object.assign(ui,s.ui,{armed:null,confirmNew:false,confirmCourse:false});}
  const c=JSON.parse(localStorage.getItem(LS+".course")||"null");if(c&&Array.isArray(c.holes)&&c.v>=2){course=c;
    // Opgeslagen baan: richting van de holes alsnog corrigeren
    if(course.v<8&&Array.isArray(course.feats)&&course.allHoles){
      try{course.flips=JSON.parse(localStorage.getItem(LS+".flips."+course.type+course.id)||"null")||{};course.gfix=JSON.parse(localStorage.getItem(LS+".gfix."+course.type+course.id)||"null")||{};course.tfix=JSON.parse(localStorage.getItem(LS+".tfix."+course.type+course.id)||"null")||{};}catch(e){}
      orientHoles(course.allHoles,course.feats);syncHoles();
      try{localStorage.setItem(LS+".flips."+course.type+course.id,JSON.stringify(course.flips||{}));}catch(e){}
      if(course.v>=3)course.v=8;try{localStorage.setItem(LS+".course",JSON.stringify(course));}catch(e){}}}}catch(e){}}
function saveLocal(){try{const {armed,confirmNew,confirmCourse,chooser,picking,pickQ,swapMsg,flash,brandFor,brandQ,confirmReset,backupOpen,shotMsg,confirmShots,sheet,sheetAnim,histOpen,armedRound,roundMsg,...keep}=ui;localStorage.setItem(LS,JSON.stringify({bag,round,ui:keep}));}catch(e){}}
function saveCourse(){try{if(course)localStorage.setItem(LS+".course",JSON.stringify(course));else localStorage.removeItem(LS+".course");}catch(e){}}
const persist=()=>saveLocal();

