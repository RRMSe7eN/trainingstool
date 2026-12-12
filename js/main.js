/* Mijn Caddy - main.js
   Opstarten: gegevens laden, scherm-aan-knop, periodiek bijwerken en GPS starten. Wordt als laatste geladen. */
"use strict";
/* Scherm aan houden */
let lock=null;const wb=document.getElementById("wakeBtn");
async function wake(on){
  try{if(on){lock=await navigator.wakeLock.request("screen");wb.setAttribute("aria-pressed","true");wb.textContent="Scherm blijft aan";}
    else{if(lock)await lock.release();lock=null;wb.setAttribute("aria-pressed","false");wb.textContent="Scherm aan";}}
  catch(err){wb.textContent="Niet beschikbaar";wb.disabled=true;}
}
if(!("wakeLock" in navigator))wb.hidden=true;
wb.addEventListener("click",()=>wake(wb.getAttribute("aria-pressed")!=="true"));
document.addEventListener("visibilitychange",()=>{if(document.hidden)return;if(wb.getAttribute("aria-pressed")==="true")wake(true);ensureWeather();});
setInterval(()=>{gpsPill();ensureWeather();},60000);
window.addEventListener("resize",()=>{if(ui.tab==="baan")softRender();});

/* Start: bij openen meteen GPS vragen (iPhone toont de toestemmingsvraag de eerste keer) */
loadLocal();
loadHistory();
if(bag.needsClubSort){delete bag.needsClubSort;bag.manual=false;sortByClub();persist();}
render();
startGps();
if(course){ensureWeather(true);refreshFeats();}
