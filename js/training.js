/* Kernlogica van een training: welke tekst een veld heeft (eventueel aangepast), welke onderdelen in de PDF komen,
   de Benodigdheden op basis van de tekening, en de indeling van de PDF-pagina's.
   Zonder schermcode: de functies krijgen de training, de aanpassingen en de keuze mee, en geven gegevens of HTML-tekst terug. */
DG.training = (function () {
  const C = DG.config, U = DG.util, esc = U.esc;

  const fieldKey = (sec, f) => sec.id + '|' + f.label;
  // Tekst van een veld: de aanpassing van de gebruiker als die er is, anders de oorspronkelijke tekst.
  function fieldText(sec, f, edits) {
    if (!f) return '';
    const k = fieldKey(sec, f);
    return edits && U.has(edits, k) ? String(edits[k]) : (f.text || '');
  }
  const fieldOf = (sec, label, edits) => (sec ? fieldText(sec, sec.fields.find(x => x.label === label), edits) : '');

  // Een onderdeel met alleen info-velden (zoals stopmomenten) is geen onderdeel van de Dugout zelf.
  const isInfoSection = sec => sec.fields.length > 0 && sec.fields.every(f => f.info) && sec.id !== 'algemeen';
  const hasBijlage = t => t.sections.some(isInfoSection);

  /* ---------- keuze voor de export ---------- */
  function exportOptions(t) {
    const opts = [];
    t.sections.forEach(s => {
      if (s.id === 'algemeen') s.fields.forEach(f => opts.push({ key: 'algemeen|' + f.label, label: f.label, group: s.title, def: C.EXPORT_DEFAULT_ALG.includes(f.label) }));
      else opts.push({ key: s.id, label: s.title, def: C.EXPORT_DEFAULT_SECTIONS.includes(s.id) });
    });
    return opts;
  }
  // Opgeslagen keuze aangevuld met de standaard voor onderdelen waar nog niets over is gekozen.
  function resolveSel(t, saved) {
    const sel = {};
    exportOptions(t).forEach(o => { sel[o.key] = saved && U.has(saved, o.key) ? !!saved[o.key] : o.def; });
    return sel;
  }

  /* ---------- Benodigdheden ---------- */
  // De aantallen hoedjes, spelers en mini doelen komen uit de tekening; de rest van de tekst blijft zoals hij is.
  function benodigdhedenItems(txt, cnt) {
    let s = String(txt || '');
    if (cnt) {
      s = s.replace(/\d+\s*×\s*hoedje/g, cnt.hoedje + ' × hoedje')
        .replace(/\d+\s*×\s*speler jouw team/g, cnt.ep + ' × speler jouw team')
        .replace(/\d+\s*×\s*speler tegenstander/g, cnt.tp + ' × speler tegenstander')
        .replace(/\d+\s*×\s*mini doel/g, cnt.mini + ' × mini doel');
    }
    return s.split(',').map(p => p.trim()).filter(Boolean).map(p => {
      const m = p.match(/^(\d+)\s*×\s*(.*)$/);
      if (!m) return p;
      const name = m[2].replace(/hoedje\s*\(pannenkoekje\)/, 'geel hoedje').replace(/^hoedjes?$/, 'geel hoedje');
      return m[1] + ' x ' + name.charAt(0).toUpperCase() + name.slice(1);
    });
  }

  /* ---------- tekstblokken voor de PDF (HTML-tekst, altijd ontsmet) ---------- */
  function paras(text, labelColon) {
    return String(text || '').split('\n').map(raw => {
      if (!raw.trim()) return '<p class="gap"></p>';
      // "Wat zeg je: ..." wordt vetgedrukt label + tekst.
      if (labelColon) { const m = raw.match(/^([^:“]{3,40}):\s(.*)$/); if (m) return `<p><b>${esc(m[1])}:</b> ${esc(m[2])}</p>`; }
      return `<p>${esc(raw)}</p>`;
    });
  }
  const H2 = t => `<h2>${esc(t)}</h2>`, H3 = t => `<h3>${esc(t)}</h3>`;
  const GAP3 = '<p class="gap"></p><p class="gap"></p><p class="gap"></p>';

  function phaseBlocks(sec, edits) {
    const f = l => fieldOf(sec, l, edits);
    return [H2('Organisatie'), H3('Afmetingen'), ...paras(f('Afmetingen')), H3('Tijdsduur voetbalvorm'), ...paras(f('Tijdsduur voetbalvorm')),
      H2('Inhoud'), H3('Omschrijving van de voetbalvorm'), ...paras(f('Omschrijving van de voetbalvorm')),
      H3('Bijzondere spelregels'), ...paras(f('Bijzondere spelregels')), H3('Rol tegenpartij'), ...paras(f('Rol tegenpartij')),
      H2('Methodiek'), H3('Makkelijker maken'), ...paras(f('Makkelijker maken')), H3('Moeilijker maken'), ...paras(f('Moeilijker maken')),
      H2('Coaching'), H3('Coachopmerkingen'), ...paras(f('Coachopmerkingen'))];
  }
  const WERKWIJZE = ['<h2>Werkwijze bij een stopmoment</h2>',
    '<p><b>1. Eerst kijken.</b> Laat het probleem een of twee keer gebeuren voordat je ingrijpt.</p>',
    '<p><b>2. Stop en bevriezen.</b> Roep “Stop!” en laat iedereen staan waar hij staat.</p>',
    '<p><b>3. Eén speler, één vraag.</b> Spreek één hoofdrolspeler aan over positie, moment, richting of snelheid, en wacht op zijn antwoord.</p>',
    '<p><b>4. Laten zien.</b> Laat de speler de oplossing vanuit de bevroren situatie zelf voordoen.</p>',
    '<p><b>5. Direct opnieuw.</b> Speel dezelfde situatie meteen opnieuw en geef een compliment als het lukt.</p>'];
  function infoBlocks(s, edits) {
    const blocks = [];
    if (s.intro) blocks.push(...paras(s.intro));
    if (/stop/i.test(s.id + s.title)) blocks.push(...WERKWIJZE);
    s.fields.forEach(f => blocks.push(H3(f.label), ...paras(fieldText(s, f, edits), true)));
    return blocks;
  }
  function genericBlocks(s, edits, skipBen) {
    const blocks = [];
    if (s.intro) blocks.push(...paras(s.intro));
    s.fields.forEach(f => {
      if (skipBen && f.label === 'Benodigdheden') return;
      const txt = fieldText(s, f, edits);
      if (!String(txt).trim()) return;
      blocks.push(H3(f.label), ...paras(txt, !!f.info));
    });
    return blocks;
  }

  /* Indeling van de PDF. kind 'main' volgt de keuze sel; kind 'bijlage' neemt alle info-onderdelen.
     Elke pagina: { title, drawing, showSteps, ben, blocks, plain, textOnly } */
  function planPages(t, kind, sel, edits) {
    const out = [];
    let lastDrawing = null;
    if (kind === 'bijlage') {
      t.sections.forEach(s => {
        if (s.drawing) lastDrawing = s.drawing;
        if (isInfoSection(s)) out.push({ title: s.title.replace(/:\s*/, ' '), drawing: lastDrawing, showSteps: true, blocks: infoBlocks(s, edits) });
      });
      return out;
    }
    sel = sel || resolveSel(t, null);
    t.sections.forEach(s => {
      const prevDrawing = lastDrawing;
      if (s.drawing) lastDrawing = s.drawing;
      if (s.id === 'algemeen') {
        const fs = s.fields.filter(f => sel['algemeen|' + f.label]);
        if (!fs.length) return;
        // Alleen naam en team: een rustige eerste pagina zoals in de Dugout. Meer velden: doorlopende tekst.
        const onlyShort = fs.every(f => C.EXPORT_DEFAULT_ALG.includes(f.label));
        const blocks = [];
        fs.forEach((f, i) => { if (i) blocks.push(onlyShort ? '<div class="alg-gap"></div>' : '<p class="gap"></p>'); blocks.push(H3(f.label), ...paras(fieldText(s, f, edits))); });
        out.push(onlyShort ? { title: s.title, plain: true, blocks } : { title: s.title, textOnly: true, blocks });
        return;
      }
      if (!sel[s.id]) return;
      if (s.id === 'wedstrijd') {
        // Wedstrijdbeelden is geen invoerveld; het kopje blijft staan zoals in de Dugout, zonder tekst.
        out.push({ title: 'Wedstrijd', drawing: s.drawing, ben: fieldOf(s, 'Benodigdheden', edits),
          blocks: [H2('Wedstrijdbeelden'), H3('Wedstrijdbeelden'), GAP3, H3('Voetbaluitdaging'), ...paras(fieldOf(s, 'Voetbaluitdaging', edits)), H3('Trainingsdoelstelling'), ...paras(fieldOf(s, 'Trainingsdoelstelling', edits))] });
      } else if (C.PHASE_IDS.includes(s.id)) {
        out.push({ title: s.title, drawing: s.drawing, ben: fieldOf(s, 'Benodigdheden', edits), blocks: phaseBlocks(s, edits) });
      } else if (isInfoSection(s)) {
        out.push({ title: s.title.replace(/:\s*/, ' '), drawing: prevDrawing, showSteps: true, blocks: infoBlocks(s, edits) });
      } else if (s.drawing) {
        out.push({ title: s.title, drawing: s.drawing, ben: fieldOf(s, 'Benodigdheden', edits), blocks: genericBlocks(s, edits, true) });
      } else {
        out.push({ title: s.title, textOnly: true, blocks: genericBlocks(s, edits, false) });
      }
    });
    return out;
  }

  /* ---------- training kiezen via het adres (#jo17) ---------- */
  // Een kapot adres (bijv. "#%") mag de app nooit laten vastlopen; een oude id (zie RENAMED_TRAININGS) gaat naar de nieuwe.
  function pickTrainingId(hash, trainingen) {
    let h = String(hash || '').replace(/^#/, '');
    try { h = decodeURIComponent(h); } catch (e) { h = ''; }
    if (U.has(C.RENAMED_TRAININGS, h)) h = C.RENAMED_TRAININGS[h];
    if (trainingen.some(t => t.id === h)) return h;
    return trainingen.some(t => t.id === C.DEFAULT_TRAINING) ? C.DEFAULT_TRAINING : trainingen[0].id;
  }

  return { pickTrainingId, fieldKey, fieldText, fieldOf, isInfoSection, hasBijlage, exportOptions, resolveSel, benodigdhedenItems, paras, planPages };
})();
