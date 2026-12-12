/* Mijn Caddy - tests.js
   Controleert de rekenkern (afstanden, wind, clubkeuze, holerichting, hindernissen, tasadvies).
   Open tests.html in de browser: groen = goed, rood = fout. De tests raken je eigen opgeslagen gegevens niet. */
"use strict";

// Tests mogen niets opslaan in de echte app-gegevens op dit toestel
saveLocal = function(){};
saveCourse = function(){};
saveHistory = function(){};

const results = [];
function test(name, fn){
  try { fn(); results.push({ name, ok: true }); }
  catch (e) { results.push({ name, ok: false, msg: e && e.message ? e.message : String(e) }); }
}
function eq(actual, expected, what){ if (actual !== expected) throw new Error(`${what || "waarde"}: verwacht ${JSON.stringify(expected)}, kreeg ${JSON.stringify(actual)}`); }
function near(actual, expected, tol, what){ if (!(Math.abs(actual - expected) <= tol)) throw new Error(`${what || "waarde"}: verwacht ${expected} ± ${tol}, kreeg ${actual}`); }
function ok(cond, what){ if (!cond) throw new Error(what || "voorwaarde niet waar"); }

// Punt op n meter noord en e meter oost van een vast startpunt
const O = [52, 5];
const P = (n, e) => [O[0] + n / 110540, O[1] + e / (111320 * Math.cos(O[0] * Math.PI / 180))];
const square = (n, e, half) => [P(n - half, e - half), P(n - half, e + half), P(n + half, e + half), P(n + half, e - half), P(n - half, e - half)];

// Een vaste testtas met nette tussenafstanden van ±10 m
function testBag(){
  bag = { clubs: [
    ["Driver", 200, 220], ["5-ijzer", 150, 160], ["6-ijzer", 140, 148], ["7-ijzer", 130, 137], ["8-ijzer", 120, 126],
    ["9-ijzer", 110, 115], ["PW", 100, 104], ["SW", 75, 78], ["Putter", 0, 0]
  ].map((c, i) => ({ id: "t" + i, name: c[0], carry: c[1], total: c[2], brand: "", inBag: true })), fav: 90, example: false, version: BAG_VERSION, orderV: 1 };
}
// Zonder GPS en met neutrale omstandigheden
function neutral(){
  live.pos = null; live.wx = null; course = null;
  Object.assign(ui, { auto: true, wdx: 0, wdy: 0, wind: 1, temp: 20, elev: 0, hole: 0 });
}

/* ---------- Hulpjes ---------- */
test("Afstand: 0,001° noord is ±111 m", () => near(dist([52, 5], [52.001, 5]), 111, 1, "afstand"));
test("Richting: noord = 0°, oost = 90°", () => { near(brg([52, 5], [52.01, 5]), 0, 0.5, "noord"); near(brg([52, 5], [52, 5.01]), 90, 0.5, "oost"); });
test("Punt in polygoon", () => { const sq = square(0, 0, 10); ok(pip(P(0, 0), sq), "midden hoort binnen"); ok(!pip(P(30, 0), sq), "30 m verderop hoort buiten"); });
test("Tekst wordt ontsmet (geen HTML/script)", () => eq(esc('<img src=x onerror="a">'), "&lt;img src=x onerror=&quot;a&quot;&gt;", "esc"));
test("Afstanden met komma worden afgerond", () => { eq(clubNum("121,8"), 122); eq(clubNum("abc"), 0); eq(clampInt("−5", -80, 80, 0), -5); });

/* ---------- Wind en temperatuur ---------- */
test("Geen wind, 20 °C: 100 m speelt als 100 m", () => { testBag(); neutral(); near(playsLike(100).plays, 100, 0.01); });
test("20 km/u tegenwind: 100 m speelt als 112 m", () => { testBag(); neutral(); ui.wdy = -1; ui.wind = 1; near(playsLike(100).plays, 112, 0.01); });
test("20 km/u meewind: 100 m speelt als 93 m", () => { testBag(); neutral(); ui.wdy = 1; ui.wind = 1; near(playsLike(100).plays, 93, 0.01); });
test("Kou (0 °C) maakt de slag langer", () => { testBag(); neutral(); ui.temp = 0; ok(playsLike(100).plays > 102, "verwacht langer dan 102 m"); });
test("Green 5 m hoger: +5 m", () => { testBag(); neutral(); ui.elev = 5; near(playsLike(100).plays, 105, 0.01); });
test("Vuistregel: ±15 km/u tegenwind op 120 m = één club meer", () => {
  testBag(); neutral();
  const pl = playable(), base = pickClub(120, 1).club;
  const plays = 120 * (1 + 15 * 0.006);
  const windy = pickClub(plays, 1).club;
  eq(pl.indexOf(windy) - pl.indexOf(base), 1, "aantal clubs verschil");
});

/* ---------- Clubs en tas ---------- */
test("Clubkeuze: 115 m wordt een 8-ijzer (carry 120)", () => { testBag(); eq(pickClub(115, 1).club.name, "8-ijzer"); });
test("Clubkeuze: tot 2 m te kort mag (112 m → 9-ijzer, carry 110)", () => { testBag(); eq(pickClub(112, 1).club.name, "9-ijzer"); });
test("Clubkeuze in zware rough (−15%): 100 m wordt een 8-ijzer", () => { testBag(); eq(pickClub(100, 0.85).club.name, "8-ijzer"); });
test("Clubkeuze: te ver geeft de langste club en 'short'", () => { testBag(); const p = pickClub(260, 1); eq(p.club.name, "Driver"); ok(p.short, "short verwacht"); });
test("Foute meting: 3-hout korter dan PW telt niet mee", () => {
  testBag(); bag.clubs.push({ id: "x", name: "3-hout", carry: 79, total: 110, inBag: true });
  ok(outliers().x, "3-hout hoort als afwijkend te gelden"); ok(!playable().some(c => c.id === "x"), "3-hout hoort niet in het advies");
});
test("Volgorde op club: Driver, ijzers, wedges, putter", () => {
  testBag(); bag.clubs.reverse(); bag.manual = false; sortByClub();
  eq(bag.clubs.map(c => c.name).join(","), "Driver,5-ijzer,6-ijzer,7-ijzer,8-ijzer,9-ijzer,PW,SW,Putter");
});
test("Clubs 'niet in mijn tas' tellen niet mee in het advies", () => { testBag(); bag.clubs[0].inBag = false; ok(!playable().some(c => c.name === "Driver"), "Driver hoort eruit"); });

/* ---------- Banen en holes ---------- */
test("Holerichting: achterstevoren getekende hole wordt omgedraaid", () => {
  // Drie holes achter elkaar naar het noorden; de green ligt telkens aan de noordkant
  const feats = [
    { t: "green", pts: square(150, 0, 12) }, { t: "green", pts: square(330, 0, 12) }, { t: "green", pts: square(510, 0, 12) },
    { t: "tee", pts: square(0, 0, 5) }, { t: "tee", pts: square(180, 0, 5) }, { t: "tee", pts: square(360, 0, 5) }
  ];
  const holes = [
    { loop: "", no: "1", line: [P(0, 0), P(150, 0)] },
    { loop: "", no: "2", line: [P(330, 0), P(180, 0)] }, // verkeerd om getekend
    { loop: "", no: "3", line: [P(360, 0), P(510, 0)] }
  ];
  orientHoles(holes, feats);
  ok(!holes[0].flipped && !holes[2].flipped, "hole 1 en 3 blijven zoals ze zijn");
  ok(holes[1].flipped, "hole 2 hoort omgedraaid te worden");
  near(dist(holes[1].line[1], P(330, 0)), 0, 1, "hole 2 eindigt bij zijn green");
  ok(holes[1].green, "hole 2 heeft een green");
});
test("Richting telt opnieuw vanaf de kaart (geen dubbel omdraaien)", () => {
  const feats = [{ t: "green", pts: square(150, 0, 12) }, { t: "tee", pts: square(0, 0, 5) }];
  const holes = [{ loop: "", no: "1", line: [P(150, 0), P(0, 0)] }];
  orientHoles(holes, feats); const first = holes[0].line[0].join();
  orientHoles(holes, feats); eq(holes[0].line[0].join(), first, "tweede keer hoort hetzelfde te geven");
});
function testCourse(n){
  const holes = Array.from({ length: n }, (_, i) => ({ loop: "Lus", no: String(i + 1), par: 3, len: 120, line: [P(i * 200, 0), P(i * 200 + 120, 0)], green: square(i * 200 + 120, 0, 10) }));
  course = { name: "Testbaan", loops: ["Lus"], allHoles: holes, holes: holes.slice(), feats: [], picked: true };
  ui.loopSel = ["Lus"];
}
test("Lus van 9 holes geldt als 18 (tweede keer rond)", () => {
  testCourse(9); const hs = selectedHoles(); eq(hs.length, 18, "aantal holes"); eq(hs[9].lap, 2, "hole 10 is de tweede keer");
});
test("Eerste 9 / laatste 9 / zelf kiezen", () => {
  ui.rangeMode = "front"; eq(rangeOf(18).join("-"), "1-9");
  ui.rangeMode = "back"; eq(rangeOf(18).join("-"), "10-18");
  ui.rangeMode = "custom"; ui.rangeFrom = 11; ui.rangeTo = 18; eq(rangeOf(18).join("-"), "11-18");
  ui.rangeMode = "all"; eq(rangeOf(18).join("-"), "1-18");
});

/* ---------- Hindernissen en advies ---------- */
test("Water dwars over de lijn op ±100–120 m wordt gevonden", () => {
  testBag(); neutral();
  course = { feats: [{ t: "water", pts: [P(100, -40), P(100, 40), P(120, 40), P(120, -40), P(100, -40)] }] };
  const hz = hazardsAlong([P(0, 0), P(250, 0)]);
  eq(hz.length, 1, "aantal hindernissen"); eq(hz[0].t, "water"); eq(hz[0].side, "voor");
  near(hz[0].lo, 100, 6, "begin"); near(hz[0].hi, 120, 6, "eind");
});
test("Bunker rechts naast de lijn heeft kant 'rechts'", () => {
  course = { feats: [{ t: "bunker", pts: square(150, 20, 5) }] };
  const hz = hazardsAlong([P(0, 0), P(250, 0)]);
  eq(hz.length, 1); eq(hz[0].side, "rechts");
});
test("Tasadvies: putter en de wedge met de meeste loft altijd mee", () => {
  testBag(); neutral(); testCourse(9);
  const adv = bagAdvice(); ok(adv, "advies verwacht");
  const names = adv.take.map(x => x.c.name);
  ok(names.includes("Putter"), "putter mee"); ok(names.includes("SW"), "SW mee"); ok(names.includes("8-ijzer"), "8-ijzer voor 120 m mee");
  ok(adv.take.length <= 14, "maximaal 14 clubs");
});

/* ---------- Baan-advies, Slag en score ---------- */
test("Advies op Baan: par 3 van 120 m zonder wind = 8-ijzer", () => {
  testBag(); neutral(); testCourse(9); ui.hole = 0;
  const a = holeAdvice(curHole(), null);
  ok(a, "advies verwacht"); eq(a.steps[0].club, "8-ijzer", "club"); eq(a.steps[0].lbl, "Approach", "soort slag");
  near(a.k, 1, 0.001, "geen wind/20 °C: geen correctie");
});
test("Advies geeft gegevens, geen schermopmaak (geen knoppen in de uitkomst)", () => {
  testBag(); neutral(); testCourse(9); ui.hole = 0;
  const a = holeAdvice(curHole(), null);
  ok(!JSON.stringify(a.tips).includes("<button"), "tips zonder knoppen"); ok(Array.isArray(a.hz), "hindernissen als lijst");
});
test("Neem over van Baan: meewind en afstand komen goed in Slag", () => {
  testBag(); neutral(); testCourse(9); ui.hole = 0; ui.pin = "mid";
  live.wx = { spd: 20, dir: 180, temp: 9, gust: 25 }; // wind uit het zuiden, hole loopt naar het noorden = meewind
  ok(copyFromBaan(), "overnemen moet lukken");
  near(ui.dist, 120, 2, "afstand"); eq(ui.wdy, 1, "meewind (pijl omhoog)"); eq(ui.wdx, 0, "geen zijwind"); eq(ui.temp, 9, "temperatuur");
  live.wx = null;
});
test("Scorevoorstel: 3 gemeten slagen op deze hole + 2 putts = 5", () => {
  testBag(); const today = new Date().toISOString().slice(0, 10);
  bag.shots = [1, 2, 3].map(() => ({ club: "t1", name: "x", d: 100, q: "good", hole: 4, date: today })).concat([{ club: "t1", name: "x", d: 100, q: "good", hole: 2, date: today }]);
  eq(scoreSuggestion(4).score, 5, "score"); eq(scoreSuggestion(7), null, "geen slagen = geen voorstel");
});

test("Hindernis 100–120 m: eroverheen met 7-ijzer (carry 130), ervoor met SW (totaal 78)", () => {
  testBag(); const hc = hazardClubs(100, 120, 1);
  eq(hc.over && hc.over.name, "7-ijzer", "eroverheen"); eq(hc.under && hc.under.name, "SW", "ervoor");
});
test("Hindernis met 20 km/u tegenwind (×1,12): 146 m carry nodig = 5-ijzer", () => {
  testBag(); const hc = hazardClubs(100, 120, 1.12);
  eq(hc.over && hc.over.name, "5-ijzer", "eroverheen met tegenwind");
});

/* ---------- Eerdere rondes ---------- */
test("Ronde bewaren: totaal, par en geen dubbele bij opnieuw bewaren", () => {
  testBag(); testCourse(9); history = [];
  round = newRound(3, "Testbaan", [3, 4, 5]); round.holes[0].score = 4; round.holes[1].score = 4; round.holes[1].putts = 2;
  const e = archiveRound();
  ok(e, "bewaard"); eq(e.strokes, 8, "slagen"); eq(e.par, 7, "par van gespeelde holes"); eq(e.vs, 1, "t.o.v. par"); eq(e.played, 2, "gespeeld");
  round.holes[2].score = 5; archiveRound();
  eq(history.length, 1, "nog steeds één ronde"); eq(history[0].strokes, 13, "bijgewerkt");
});
test("Lege ronde wordt niet bewaard; verwijderen werkt", () => {
  history = []; round = newRound(9, "X"); eq(archiveRound(), null, "lege ronde");
  round.holes[0].score = 3; const e = archiveRound(); eq(history.length, 1);
  deleteRound(e.id); eq(history.length, 0, "verwijderd");
});

/* ---------- Statistieken ---------- */
// Bewaarde ronde maken: [par, score, putts, fairway] per hole
const mkRound = (id, rows) => { const holes = rows.map((x, i) => ({ no: String(i + 1), par: x[0], score: x[1], putts: x[2], fw: x[3] || null })); return Object.assign({ id, date: "2026-12-0" + id.slice(-1), course: "Testbaan", loop: "", holes }, roundTotals(holes)); };
test("Statistieken: geen rondes = geen statistieken", () => { eq(roundStats([]), null); eq(roundStats([mkRound("r1", [[4, null, null]])]), null, "ronde zonder scores"); });
test("Statistieken: putts, GIR, fairways en scoreverdeling", () => {
  // par 4 in 4 met 2 putts (GIR), par 3 in 2 met 1 putt (birdie, GIR), par 5 in 7 met 3 putts (dubbel), fairway links
  const s = roundStats([mkRound("r1", [[4, 4, 2, "hit"], [3, 2, 1], [5, 7, 3, "left"]])]);
  eq(s.holes, 3, "holes"); near(s.puttsPerHole, 2, 0.001, "putts per hole"); near(s.girPct, 66.67, 0.1, "GIR %");
  near(s.fwPct, 50, 0.001, "fairway %"); eq(s.fwLeft, 1, "links gemist");
  eq(s.dist.birdie, 1, "birdie"); eq(s.dist.par, 1, "par"); eq(s.dist.double, 1, "dubbel");
  near(s.byPar[5].vs, 2, 0.001, "par 5 gemiddeld +2");
});
test("Statistieken: 9 holes +4 telt als +8 per 18; beste ronde vergelijkt eerlijk", () => {
  const nine = mkRound("r2", Array.from({ length: 9 }, (_, i) => [4, i < 4 ? 5 : 4, 2]));   // +4 over 9
  const full = mkRound("r1", Array.from({ length: 18 }, (_, i) => [4, i < 6 ? 5 : 4, 2])); // +6 over 18
  const s = roundStats([nine, full]);
  near(s.avgVsPer18, 7, 0.001, "gemiddeld (+8 en +6)"); eq(s.best.id, "r1", "18 holes +6 is beter dan 9 holes +4");
});
test("Statistieken: trend laatste 5 tegen de 5 daarvoor", () => {
  const rs = []; for (let i = 0; i < 10; i++) rs.push(mkRound("r" + i, Array.from({ length: 18 }, (_, k) => [4, k < (i < 5 ? 10 : 14) ? 5 : 4, 2])));
  const s = roundStats(rs); near(s.trend, -4, 0.001, "4 slagen beter"); eq(s.last.length, 10, "laatste 10");
});

/* ---------- Back-up ---------- */
test("Back-up: heen en terug geeft dezelfde tas en rondes", () => {
  testBag(); history = [mkRound("r1", [[4, 5, 2, "hit"]])];
  const res = parseBackup(backupText());
  eq(res.bag.clubs.length, bag.clubs.length, "clubs"); eq(res.bag.clubs[0].carry, 200, "carry"); eq(res.history[0].strokes, 5, "ronde");
});
test("Back-up: rare waarden worden opgeschoond, kapotte tekst geweigerd", () => {
  const res = parseBackup(JSON.stringify({ clubs: [{ name: "<b>x</b>".repeat(10), carry: "9999", total: -5 }], fav: 5000,
    history: [{ holes: [{ par: 12, score: 99, putts: -1, fw: "<script>" }] }] }));
  eq(res.bag.clubs[0].name.length, 24, "naam ingekort"); eq(res.bag.clubs[0].carry, 400, "carry begrensd"); eq(res.bag.clubs[0].total, 0, "geen negatief");
  eq(res.bag.fav, 200, "favoriet begrensd"); const h = res.history[0].holes[0];
  eq(h.par, 6, "par begrensd"); eq(h.score, 20, "score begrensd"); eq(h.putts, 0, "putts begrensd"); eq(h.fw, null, "onbekende fairway weg");
  let threw = false; try { parseBackup("{kapot"); } catch (e) { threw = true; } ok(threw, "kapotte tekst moet een fout geven");
  threw = false; try { parseBackup('{"fav":90}'); } catch (e) { threw = true; } ok(threw, "zonder clubs moet een fout geven");
});

/* ---------- Uitslag tonen ---------- */
(function show(){
  const pass = results.filter(r => r.ok).length, fail = results.length - pass;
  const out = document.getElementById("out");
  const sum = document.getElementById("sum");
  const ver = document.getElementById("ver");
  if (ver) ver.textContent = "Versie " + APP_VERSION;
  sum.textContent = fail ? `${fail} van ${results.length} tests mislukt` : `Alle ${results.length} tests geslaagd`;
  sum.className = fail ? "bad" : "good";
  results.forEach(r => {
    const li = document.createElement("li");
    li.className = r.ok ? "good" : "bad";
    li.textContent = (r.ok ? "✓ " : "✗ ") + r.name + (r.ok ? "" : " — " + r.msg);
    out.appendChild(li);
  });
  document.title = (fail ? "✗ " : "✓ ") + "Mijn Caddy tests";
})();
