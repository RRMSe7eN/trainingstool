/* Tests van de kernlogica (zonder scherm). Open tests.html in de browser: groen is geslaagd, rood is mislukt.
   Er wordt alleen een nep-opslag gebruikt, zodat echte gegevens van de gebruiker nooit veranderen. */
(function () {
  const results = [];
  function test(name, fn) {
    try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, why: e && e.message ? e.message : String(e) }); }
  }
  function eq(actual, expected, msg) {
    const a = JSON.stringify(actual), b = JSON.stringify(expected);
    if (a !== b) throw new Error((msg ? msg + ': ' : '') + 'kreeg ' + a + ', verwacht ' + b);
  }
  function near(actual, expected, tol, msg) {
    if (!(Math.abs(actual - expected) <= (tol || 0.5))) throw new Error((msg ? msg + ': ' : '') + 'kreeg ' + actual + ', verwacht ongeveer ' + expected);
  }
  function memStorage(init) {
    const m = Object.assign({}, init || {});
    return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, _m: m };
  }
  const U = DG.util, T = DG.tekening, TR = DG.training, S = DG.state, C = DG.config;
  const OLD = Object.keys(C.RENAMED_TRAININGS)[0]; // oude code van JO19, om de verhuizing te testen

  /* ---------- util ---------- */
  test('esc maakt HTML-tekens onschadelijk', () => eq(U.esc('<b a="x">&\'</b>'), '&lt;b a=&quot;x&quot;&gt;&amp;&#39;&lt;/b&gt;'));
  test('safeName haalt vreemde tekens weg en houdt letters met accent', () => eq(U.safeName('JO19: de bal / via EP1 #2 é'), 'JO19 - de bal via EP1 2 é'));
  test('safeName geeft nooit een lege naam', () => eq(U.safeName('???'), 'training'));

  /* ---------- hoedjes ---------- */
  test('hoedjes: speelveld over de hele breedte vanaf de achterlijn → alleen 3 op de bovenste lijn', () => eq(T.conePts(140, 460, 548, 670), [[140, 460], [344, 460], [548, 460]]));
  test('hoedjes: ingekorte breedte → ook halverwege de zijkant en op de achterlijn', () => eq(T.conePts(164, 430, 524, 670).length, 7));
  test('hoedjes: vak los in het veld → 3 boven, 3 onder, 1 per zijkant', () => eq(T.conePts(224, 490, 464, 600).length, 8));

  /* ---------- paden en pijlen ---------- */
  test('recht pad wordt een rechte pijl', () => eq(T.pathToArrow('M292 616 L 248 626'), { x1: 292, y1: 616, x2: 248, y2: 626 }));
  test('kwadratische bocht houdt (ongeveer) hetzelfde controlepunt', () => {
    const a = T.pathToArrow('M320 160 Q 332 126 292 124');
    near(a.cx, 332, 2, 'cx'); near(a.cy, 126, 2, 'cy'); eq([a.x2, a.y2], [292, 124]);
  });
  test('kubische bocht krijgt een bocht met begin en eind gelijk', () => {
    const a = T.pathToArrow('M354 232 C 392 196 372 150 310 148');
    eq([a.x1, a.y1, a.x2, a.y2], [354, 232, 310, 148]); if (a.cx == null) throw new Error('geen bocht');
  });
  test('controlThrough laat de bocht door het gekozen punt gaan', () => {
    const a = { x1: 0, y1: 0, x2: 100, y2: 0 }; Object.assign(a, T.controlThrough(a, 50, 40));
    const [mx, my] = T.qPoint(a, 0.5); near(mx, 50, 0.1); near(my, 40, 0.1);
  });

  /* ---------- omzetten van oorspronkelijke tekeningen ---------- */
  test('specToDoc: oriëntatiefase JO19 heeft 3 hoedjes, 2 mini doelen en 1 groot doel', () => {
    const c = T.counts(T.specToDoc(DG.data.tekeningen.sp_f1));
    eq([c.hoedje, c.mini, c.goal], [3, 2, 1]);
  });
  test('specToDoc: elke oorspronkelijke tekening wordt een geldige tekening', () => {
    Object.keys(DG.data.tekeningen).forEach(k => { const d = S.cleanDoc(T.specToDoc(DG.data.tekeningen[k])); if (!d) throw new Error(k); });
  });
  test('specToDoc: pijlsoorten van de oude tekeningen worden de vier Dugout-pijlen', () => {
    const doc = T.specToDoc({ actions: [['want', 0, 0, 10, 10], ['runTp', 0, 0, 10, 10], ['wantPath', 'M0 0 L 10 10'], ['dribble', 0, 0, 10, 10]] });
    eq(doc.arrows.map(a => a.k), ['pass', 'run', 'run', 'dribble']);
  });
  test('nextNumber kiest het eerste vrije rugnummer', () => eq(T.nextNumber({ items: [{ t: 'ep', n: '1' }, { t: 'ep', n: '2' }, { t: 'ep', n: '4' }] }, 'ep'), '3'));
  test('render zet een rugnummer ontsmet in de tekening', () => {
    const svg = T.render({ items: [{ t: 'ep', x: 300, y: 300, n: '<9>' }], arrows: [] }, { uid: 't' });
    if (svg.includes('<9>') || !svg.includes('&lt;9&gt;')) throw new Error('niet ontsmet');
  });
  test('render negeert een onveilige pijlkleur', () => {
    const svg = T.render({ items: [], arrows: [{ k: 'pass', c: 'red" onload="x', x1: 1, y1: 1, x2: 50, y2: 50 }] }, { uid: 't' });
    if (svg.includes('onload')) throw new Error('kleur niet gecontroleerd');
  });
  test('render toont stapnummers alleen als dat gevraagd is', () => {
    const doc = { items: [{ t: 'step', x: 300, y: 300, n: '1' }], arrows: [] };
    if (T.render(doc, { showSteps: false }).includes('>1</text>')) throw new Error('stap zichtbaar');
    if (!T.render(doc, { showSteps: true }).includes('>1</text>')) throw new Error('stap onzichtbaar');
  });

  /* ---------- training: velden, export, benodigdheden ---------- */
  const jo19 = DG.data.trainingen.find(t => t.id === 'jo19');
  test('fieldText gebruikt de aanpassing van de gebruiker als die er is', () => {
    const sec = jo19.sections.find(s => s.id === 'orientatie'), f = sec.fields.find(x => x.label === 'Afmetingen');
    eq(TR.fieldText(sec, f, { 'orientatie|Afmetingen': 'Lengte 1 meter, breedte 2 meter.' }), 'Lengte 1 meter, breedte 2 meter.');
    eq(TR.fieldText(sec, f, {}), f.text);
  });
  test('een lege aanpassing telt ook als aanpassing (veld bewust leeggemaakt)', () => {
    const sec = jo19.sections.find(s => s.id === 'orientatie'), f = sec.fields.find(x => x.label === 'Afmetingen');
    eq(TR.fieldText(sec, f, { 'orientatie|Afmetingen': '' }), '');
  });
  test('standaard exportkeuze: naam, team, wedstrijd en de drie fases', () => {
    const sel = TR.resolveSel(jo19,null);
    eq(Object.keys(sel).filter(k => sel[k]), ['algemeen|Voetbalcoach', 'algemeen|Team', 'wedstrijd', 'orientatie', 'oefenen', 'toepassing']);
  });
  test('opgeslagen exportkeuze gaat voor de standaard', () => {
    const sel = TR.resolveSel(jo19,{ wedstrijd: false, evaluatie: true });
    eq([sel.wedstrijd, sel.evaluatie, sel.orientatie], [false, true, true]);
  });
  test('planPages standaard: 5 pagina-onderdelen in de volgorde van de Dugout', () => {
    eq(TR.planPages(jo19,'main', null, {}).map(p => p.title), ['Algemene informatie', 'Wedstrijd', 'Oriëntatiefase', 'Oefen- en leerfase', 'Toepassingsfase']);
  });
  test('planPages bijlage: stopmomenten met de tekening van de oriëntatiefase', () => {
    const p = TR.planPages(jo19,'bijlage', null, {});
    eq(p.length, 2); eq(p[0].drawing, 'sp_f1'); eq(p[0].showSteps, true);
  });
  test('planPages zet ingevoerde tekst ontsmet in de PDF', () => {
    const html = TR.planPages(jo19,'main', null, { 'algemeen|Team': '<script>x</script>' })[0].blocks.join('');
    if (html.includes('<script>')) throw new Error('niet ontsmet');
  });
  test('benodigdheden: aantallen uit de tekening en Dugout-schrijfwijze', () => {
    eq(TR.benodigdhedenItems('1 × senioren doel, 2 × mini doel, 8 × hoedje (pannenkoekje), 8 × speler jouw team, 8 × speler tegenstander, 8 × voetbal', { hoedje: 3, ep: 6, tp: 4, mini: 2 }),
      ['1 x Senioren doel', '2 x Mini doel', '3 x Geel hoedje', '6 x Speler jouw team', '4 x Speler tegenstander', '8 x Voetbal']);
  });

  /* ---------- opslag, migratie en back-up ---------- */
  test('nieuwe opslag begint leeg met versienummer', () => {
    const st = memStorage(); const s = S.create(st);
    s.setDone('x', 'a|b', true);
    eq(JSON.parse(st._m[C.STORAGE_KEY]).version, C.STORAGE_VERSION);
  });
  test('migratie neemt de gegevens van het eerdere dashboard over (oude id komt onder jo19) en laat de oude sleutels staan', () => {
    const L = C.LEGACY_KEYS;
    const st = memStorage({ [L.checks]: JSON.stringify({ [OLD]: { 'wedstrijd|Voetbaluitdaging': true } }), [L.edits]: JSON.stringify({ [OLD]: { 'algemeen|Team': 'Team A' } }) });
    const s = S.create(st);
    eq([s.isDone('jo19', 'wedstrijd|Voetbaluitdaging'), s.getEdit('jo19', 'algemeen|Team')], [true, 'Team A']);
    if (!st._m[L.checks]) throw new Error('oude sleutel gewist');
  });
  test('opslag van versie 2 wordt overgenomen (niet gewist) en de oude id verhuist naar jo19', () => {
    const v2 = { version: 2, checks: { [OLD]: { 'a|b': true }, jo17: { 'c|d': true } }, edits: { [OLD]: { 'algemeen|Team': 'Team A' } }, drawings: {}, exportSel: { [OLD]: { evaluatie: true } } };
    const s = S.create(memStorage({ [C.STORAGE_KEY]: JSON.stringify(v2) }));
    eq([s.isDone('jo19', 'a|b'), s.isDone('jo17', 'c|d'), s.getEdit('jo19', 'algemeen|Team'), s.exportSelFor('jo19').evaluatie, s.isDone(OLD, 'a|b')], [true, true, 'Team A', true, false]);
  });
  test('hernoemen overschrijft niets wat al onder de nieuwe id staat', () => {
    const d = S.cleanData({ edits: { [OLD]: { 'x|y': 'oud', 'x|z': 'alleen oud' }, jo19: { 'x|y': 'nieuw' } } });
    eq(d.edits, { jo19: { 'x|y': 'nieuw', 'x|z': 'alleen oud' } });
  });
  test('kapotte opslag laat de app niet vastlopen', () => {
    const s = S.create(memStorage({ [C.STORAGE_KEY]: '{kapot' }));
    eq(s.isDone('x', 'y'), false);
  });
  test('weigerende opslag (privévenster) wordt gemeld in plaats van te crashen', () => {
    const st = { getItem: () => null, setItem: () => { throw new Error('vol'); } };
    const s = S.create(st); s.setEdit('x', 'y', 'z');
    eq([s.persistOk(), s.getEdit('x', 'y')], [false, 'z']);
  });
  test('back-up: maken en terugzetten geeft dezelfde gegevens', () => {
    const s = S.create(memStorage());
    s.setEdit('jo19', 'algemeen|Team', 'Team A'); s.setDrawing('sp_f1', { items: [{ t: 'ep', x: 1, y: 2, n: '5' }], arrows: [] });
    const res = S.parseBackup(s.backupText());
    eq(res.ok, true); eq(res.data.edits.jo19['algemeen|Team'], 'Team A'); eq(res.data.drawings.sp_f1.items[0].n, '5');
  });
  test('back-up: ander bestand wordt geweigerd met een duidelijke melding', () => {
    eq(S.parseBackup('niet json').ok, false); eq(S.parseBackup('{"iets":1}').ok, false);
  });
  test('back-up: onbekende onderdelen en vreemde waarden worden opgeschoond', () => {
    const res = S.parseBackup(JSON.stringify({ app: 'dugout-trainingen', data: { version: 2, checks: { t: { a: 'ja', b: true } }, drawings: { k: { items: [{ t: 'kwaad', x: 1, y: 1 }, { t: 'ep', x: 'x', y: 1 }, { t: 'tp', x: 5, y: 6, n: '12345' }], arrows: [{ k: 'pass', x1: 0, y1: 0, x2: 1, y2: 1, c: 'javascript:' }] } } } }));
    eq(res.data.checks.t, { b: true }); eq(res.data.drawings.k.items, [{ t: 'tp', x: 5, y: 6, n: '123' }]); eq(res.data.drawings.k.arrows[0].c, C.ARROW_DEFAULT_COLOR.pass);
  });
  test('back-up uit een nieuwere versie wordt niet half ingelezen', () => {
    eq(S.parseBackup(JSON.stringify({ app: 'dugout-trainingen', data: { version: 99 } })).ok, false);
  });
  test('back-up in het formaat van het eerdere dashboard wordt herkend', () => {
    const res = S.parseBackup(JSON.stringify({ [C.LEGACY_KEYS.edits]: { jo17: { 'algemeen|Team': 'Team A' } } }));
    eq([res.ok, res.data.edits.jo17['algemeen|Team']], [true, 'Team A']);
  });
  test('back-up van versie 2 met de oude id komt onder jo19', () => {
    const res = S.parseBackup(JSON.stringify({ app: 'dugout-trainingen', data: { version: 2, checks: { [OLD]: { 'a|b': true } } } }));
    eq([res.ok, res.data.checks.jo19, U.has(res.data.checks, OLD)], [true, { 'a|b': true }, false]);
  });

  /* ---------- training kiezen via het adres ---------- */
  const TS = DG.data.trainingen;
  test('adres #jo17 opent JO17', () => eq(TR.pickTrainingId('#jo17', TS), 'jo17'));
  test('kapot adres (#%) laat de app niet vastlopen maar opent de standaardtraining', () => eq(TR.pickTrainingId('#%', TS), C.DEFAULT_TRAINING));
  test('oude link opent JO19', () => eq(TR.pickTrainingId('#' + OLD, TS), 'jo19'));
  test('onbekend of leeg adres opent de standaardtraining', () => { eq(TR.pickTrainingId('#bestaatniet', TS), C.DEFAULT_TRAINING); eq(TR.pickTrainingId('', TS), C.DEFAULT_TRAINING); });
  test('geen clubnamen of volledige naam: coach is RM, team en titel beginnen met de leeftijdscategorie', () => {
    TS.forEach(t => {
      const alg = t.sections.find(s => s.id === 'algemeen'), val = l => (alg.fields.find(f => f.label === l) || {}).text || '';
      eq(val('Voetbalcoach'), 'RM', t.id + ' coach');
      if (!/^(JO1[579]|O17–O19)\b/.test(val('Team') || t.title)) throw new Error(t.id + ' team: ' + val('Team'));
      if (!/^(JO1[579]|O17–O19)\b/.test(t.title)) throw new Error(t.id + ' titel: ' + t.title);
    });
  });

  /* ---------- uitslag tonen ---------- */
  const ol = document.getElementById('results'), sum = document.getElementById('summary');
  results.forEach(r => {
    const li = document.createElement('li'); li.className = r.ok ? 'ok' : 'fail';
    li.textContent = (r.ok ? '✓ ' : '✗ ') + r.name;
    if (!r.ok) { const w = document.createElement('span'); w.className = 'why'; w.textContent = r.why; li.append(w); }
    ol.append(li);
  });
  const failed = results.filter(r => !r.ok).length;
  sum.textContent = failed ? `${failed} van ${results.length} tests mislukt` : `Alle ${results.length} tests geslaagd`;
  sum.className = failed ? 'fail' : 'ok';
  window.TEST_RESULTS = { total: results.length, failed };
})();
