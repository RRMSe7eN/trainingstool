/* Mijn Caddy - config.js
   Instellingen, bronnen en vaste lijsten (clubs, merken, wind, ligging). Geen logica. */
"use strict";
/* ================= Instellingen & bronnen ================= */
const OVERPASS=["https://overpass-api.de/api/interpreter","https://overpass.kumi.systems/api/interpreter","https://maps.mail.ru/osm/tools/overpass/api/interpreter"];
const METEO="https://api.open-meteo.com/v1/";
// Voorbeeldtas voor nieuwe gebruikers (gemiddelde amateur, carry / totaal in meters). Ieder past hem aan of zet een eigen back-up terug.
// Versie van de app: verhoog dit bij elke nieuwe upload, en zet hetzelfde nummer achter ?v= in index.html
// (dan haalt de iPhone gegarandeerd de nieuwe bestanden op in plaats van oude uit zijn geheugen)
const APP_VERSION="2026.12.12-8";
const BAG_VERSION="v2";
const EXAMPLE_BAG=[["Driver",200,220],["3-hout",180,195],["Hybride 4",165,175],["5-ijzer",155,163],["6-ijzer",145,152],
  ["7-ijzer",135,141],["8-ijzer",125,130],["9-ijzer",115,119],["PW",105,108],["GW 52°",90,93],["SW 56°",75,77],["Putter",0,0]];
const myBag=()=>({clubs:EXAMPLE_BAG.map((c,i)=>({id:"e"+i,name:c[0],carry:c[1],total:c[2],brand:""})),
  example:true,fav:90,version:BAG_VERSION,orderV:1});
const BRANDS=["Titleist","TaylorMade","Callaway","Ping","Cobra","Mizuno","Srixon","Cleveland","Wilson","Honma","PXG","Bridgestone","Benross",
  "Odyssey","Scotty Cameron","Yonex","XXIO","Tour Edge","Ben Hogan","Takomo","Sub70","Miura","Epon","Fourteen","Lynx","MacGregor","Dunlop",
  "Powerbilt","US Kids Golf","Cobra-Puma","Evnroll","Bettinardi","L.A.B. Golf","Wilson Staff","Inesis","Kirkland","Vega","Krank"];
const newRound=(n,course,pars)=>({course:course||"",started:new Date().toISOString().slice(0,10),
  holes:Array.from({length:n||18},(_,i)=>({par:pars?pars[i]:4,score:null,putts:null,fw:null}))});
const WINDS=[{k:"Licht",v:10,b:"2–3 Bft"},{k:"Matig",v:20,b:"4 Bft"},{k:"Stevig",v:30,b:"5 Bft"},{k:"Hard",v:45,b:"6+ Bft"}];
const LIES={tee:{n:"Afslag",f:1},fairway:{n:"Fairway",f:1},rough:{n:"Lichte rough",f:.95},deep:{n:"Zware rough",f:.85},bunker:{n:"Fw-bunker",f:.9}};
const COMPASS=["N","NO","O","ZO","Z","ZW","W","NW"];

const CATALOG=[["Driver",200,220,"hout 1 wood"],["3-hout",180,195,"houten 3 wood fairway"],["4-hout",172,185,"houten 4 wood fairway"],["5-hout",168,180,"houten 5 wood fairway"],
  ["7-hout",158,168,"houten 7 wood fairway"],["9-hout",150,160,"houten 9 wood fairway"],
  ["Hybride 2",180,190,"hybrid rescue utility"],["Hybride 3",172,182,"hybrid rescue utility"],["Hybride 4",165,175,"hybrid rescue utility"],
  ["Hybride 5",158,167,"hybrid rescue utility"],["Hybride 6",150,158,"hybrid rescue utility"],["Hybride 7",142,150,"hybrid rescue utility"],
  ["2-ijzer",175,184,"iron ijzer 2"],["3-ijzer",168,176,"iron ijzer 3"],["4-ijzer",160,168,"iron ijzer 4"],["5-ijzer",155,163,"iron ijzer 5"],
  ["6-ijzer",145,152,"iron ijzer 6"],["7-ijzer",135,141,"iron ijzer 7"],["8-ijzer",125,130,"iron ijzer 8"],["9-ijzer",115,119,"iron ijzer 9"],
  ["PW",105,108,"pitching wedge 46 48"],["AW 50°",95,98,"approach gap wedge 50"],["GW 52°",90,93,"gap wedge 52"],["SW",75,77,"sand wedge"],["SW 54°",80,82,"sand wedge 54"],
  ["SW 56°",75,77,"sand wedge 56"],["LW 58°",67,69,"lob wedge 58"],["LW 60°",60,61,"lob wedge 60"],["LW 64°",50,51,"lob wedge 64"],
  ["Chipper",30,45,"chip"],["Putter",0,0,"putt"]].map(([name,carry,total,alias])=>({name,carry,total,hay:(name+" "+alias).toLowerCase().replace(/[-°]/g," ")}));
const BRAND_ABBR={"Titleist":"TIT","TaylorMade":"TM","Callaway":"CAL","Ping":"PING","Cobra":"COB","Mizuno":"MIZ","Srixon":"SRX","Cleveland":"CLE",
  "Wilson":"WIL","Wilson Staff":"WS","Honma":"HON","PXG":"PXG","Bridgestone":"BS","Benross":"BEN","Odyssey":"ODY","Scotty Cameron":"SC","Yonex":"YNX",
  "XXIO":"XXIO","Tour Edge":"TE","Ben Hogan":"BH","Takomo":"TAK","Sub70":"S70","Miura":"MIU","Epon":"EPON","Fourteen":"14","Lynx":"LYNX",
  "MacGregor":"MAC","Dunlop":"DUN","Powerbilt":"PB","US Kids Golf":"USK","Cobra-Puma":"COB","Evnroll":"EVN","Bettinardi":"BET","L.A.B. Golf":"LAB",
  "Inesis":"INE","Kirkland":"KIR","Vega":"VEGA","Krank":"KRK"};
