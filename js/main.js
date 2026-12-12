/* Opstarten en gebeurtenissen: opslag openen, trainingen in de keuzelijsten zetten, adres (#training) volgen,
   export- en back-upknoppen koppelen. Wordt als laatste geladen. */
(function () {
  const C = DG.config, TR = DG.training, T = DG.tekening;
  const $ = id => document.getElementById(id);

  // localStorage kan ontbreken of geweigerd worden (privévenster); dan werkt de app met een tijdelijke opslag.
  function browserStorage() {
    try { const k = '__dg_test__'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch (e) {
      const mem = {};
      return { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
    }
  }
  const store = DG.state.create(browserStorage());
  const trainingen = DG.data.trainingen;

  let warned = false;
  DG.app = {
    store,
    training: id => trainingen.find(t => t.id === id) || trainingen[0],
    // Bewerkte tekening van de gebruiker, anders de oorspronkelijke tekening omgezet naar het bewerkbare model.
    getDoc: key => store.getDrawing(key) || T.specToDoc(DG.data.tekeningen[key]),
    warnIfNotSaved() {
      if (!store.persistOk() && !warned) { warned = true; DG.views.setStatus('Let op: deze browser bewaart je wijzigingen niet (bijvoorbeeld in een privévenster). Maak een back-up voordat je de pagina sluit.'); }
    }
  };

  /* ---------- training kiezen ---------- */
  const pickFromHash = () => TR.pickTrainingId(location.hash, trainingen);
  ['switch', 'switchMini'].forEach(id => {
    const sel = $(id);
    trainingen.forEach(t => { const o = document.createElement('option'); o.value = t.id; o.textContent = t.title; sel.append(o); });
    sel.addEventListener('change', () => { if (location.hash !== '#' + sel.value) location.hash = sel.value; else DG.views.render(sel.value); });
  });
  window.addEventListener('hashchange', () => DG.views.render(pickFromHash()));

  /* ---------- meescrollende balk en inhoudsopgave ---------- */
  const minibar = $('minibar');
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      const show = !entries[0].isIntersecting;
      minibar.classList.toggle('show', show); minibar.inert = !show; minibar.setAttribute('aria-hidden', show ? 'false' : 'true');
    }).observe(document.querySelector('.top'));
  }
  window.addEventListener('resize', () => { DG.views.measure(); DG.views.markActive(); });
  window.addEventListener('scroll', DG.views.markActive, { passive: true });
  $('reset').addEventListener('click', () => { const t = DG.views.current(); if (t) { store.resetChecks(t.id); DG.views.update(); } });

  /* ---------- PDF-export ---------- */
  async function runExport(kind, btn) {
    const t = DG.views.current(); if (!t) return;
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = 'PDF maken…'; DG.views.setStatus('');
    const sel = TR.resolveSel(t, store.exportSelFor(t.id));
    const res = await DG.pdf.exportPdf(t, kind, sel, txt => { btn.textContent = txt; });
    btn.disabled = false; btn.textContent = label;
    DG.views.setStatus(res.message);
  }
  $('exportMain').addEventListener('click', () => runExport('main', $('exportMain')));
  $('exportBijlage').addEventListener('click', () => runExport('bijlage', $('exportBijlage')));

  /* ---------- back-up ---------- */
  $('backupSave').addEventListener('click', () => {
    const blob = new Blob([store.backupText()], { type: 'application/json' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'Dugout trainingen back-up ' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    DG.views.setStatus('Back-up gedownload. Bewaar het bestand op een veilige plek.');
  });
  $('backupLoad').addEventListener('click', () => $('backupFile').click());
  $('backupFile').addEventListener('change', async e => {
    const file = e.target.files && e.target.files[0]; e.target.value = '';
    if (!file) return;
    if (file.size > C.BACKUP_MAX_BYTES) { DG.views.setStatus('Dit bestand is te groot voor een back-up van deze app.'); return; }
    const res = DG.state.parseBackup(await file.text());
    if (!res.ok) { DG.views.setStatus(res.error); return; }
    // Terugzetten vervangt alles wat nu in deze browser staat; daarom eerst vragen.
    if (!confirm('Back-up terugzetten? Je huidige aanpassingen, vinkjes en tekeningen in deze browser worden vervangen door die uit de back-up.')) return;
    store.replaceAll(res.data);
    DG.views.render(pickFromHash());
    DG.views.setStatus('Back-up teruggezet.');
  });

  DG.views.render(pickFromHash());
})();
