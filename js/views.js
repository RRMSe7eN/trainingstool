/* Schermen van het dashboard: de training met inhoudsopgave, velden, tekeningen, voortgang en het exportpaneel.
   Bouwt HTML met createElement en textContent (geen ingevoerde tekst als HTML). Gegevens komen via DG.app. */
DG.views = (function () {
  const C = DG.config, U = DG.util, T = DG.tekening, TR = DG.training;
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  let current = null, refs = { sections: [] }, stickPx = 0, lastActive = null;
  const $ = id => document.getElementById(id);
  const isMobile = () => window.matchMedia('(max-width: 860px)').matches;

  /* ---------- tekening met bewerkknop ---------- */
  function figure(t, sec) {
    const fig = el('figure', 'drawing');
    fig.dataset.drawKey = sec.drawing;
    const bar = el('div', 'draw-bar');
    const b = el('button', 'ghost draw-edit', 'Tekening bewerken'); b.type = 'button';
    const tag = el('span', 'draw-tag', 'Aangepast');
    const setTag = () => { tag.hidden = !DG.app.store.getDrawing(sec.drawing); };
    bar.append(b, tag); setTag();
    const holder = el('div', 'draw-svg');
    const paint = () => { holder.innerHTML = T.render(DG.app.getDoc(sec.drawing), { uid: 'f-' + t.id + '-' + sec.id, showSteps: true }); setTag(); };
    // Na opslaan in de tekentool alle figuren met dezelfde tekening opnieuw tekenen.
    b.addEventListener('click', () => DG.editor.open(sec.drawing, fig, () => document.querySelectorAll('figure.drawing').forEach(f => f._paint && f._paint())));
    fig._paint = paint;
    paint();
    fig.append(bar, holder, el('figcaption', null, sec.caption || ''));
    return fig;
  }

  async function copyText(text, btn, pre, hint, onDone) {
    let ok = false;
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); ok = true; } } catch (e) { ok = false; }
    if (!ok) {
      // Terugval voor browsers zonder klembord-toegang (bijv. een bestand dat lokaal geopend is).
      try {
        const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.className = 'sr-only';
        document.body.append(ta); ta.select(); ok = document.execCommand('copy'); ta.remove();
      } catch (e) { ok = false; }
    }
    if (ok) {
      hint.hidden = true; btn.textContent = 'Gekopieerd'; btn.classList.add('ok'); onDone();
      setTimeout(() => { btn.textContent = 'Kopieer'; btn.classList.remove('ok'); }, 1600);
    } else {
      pre.focus(); pre.select();
      hint.textContent = 'Kopiëren lukte niet automatisch. De tekst is geselecteerd: kopieer hem met Ctrl+C (of Cmd+C op een Mac).';
      hint.hidden = false;
    }
  }

  /* ---------- één veld ---------- */
  function field(t, sec, f, secRef, list) {
    const store = DG.app.store, key = TR.fieldKey(sec, f);
    const isInfo = f.info || U.has(C.NON_INPUT, f.label);
    const art = el('article', 'field' + (isInfo ? ' info' : ''));
    const head = el('div', 'field-head'); head.append(el('h4', null, f.label));
    const compact = sec.id === 'algemeen' && C.COMPACT_FIELDS.includes(f.label);
    const ta = el('textarea', 'text edit' + (compact ? ' compact' : '')); ta.rows = compact ? 1 : 4;
    ta.setAttribute('aria-label', f.label);
    ta.value = store.hasEdit(t.id, key) ? store.getEdit(t.id, key) : (f.text || '');
    const grow = () => { ta.style.height = 'auto'; ta.style.height = (ta.scrollHeight + 2) + 'px'; };
    ta.addEventListener('input', () => { store.setEdit(t.id, key, ta.value); grow(); DG.app.warnIfNotSaved(); });
    requestAnimationFrame(grow);
    art.append(head, ta);
    if (C.NON_INPUT[f.label]) art.append(el('p', 'hint', C.NON_INPUT[f.label]));
    if (isInfo) return art;

    const actions = el('div', 'actions');
    if (f.text) {
      const rs = el('button', 'ghost', 'Concept terugzetten'); rs.type = 'button';
      rs.addEventListener('click', () => { ta.value = f.text; store.clearEdit(t.id, key); grow(); });
      actions.append(rs);
    }
    const lab = el('label', 'done'), cb = el('input'); cb.type = 'checkbox';
    cb.addEventListener('change', () => { store.setDone(t.id, key, cb.checked); update(); });
    lab.append(cb, document.createTextNode('Ingevuld'));
    const btn = el('button', 'copy', 'Kopieer'); btn.type = 'button';
    btn.setAttribute('aria-label', 'Kopieer ' + f.label + ' (' + sec.title + ')');
    const hint = el('p', 'hint'); hint.hidden = true;
    btn.addEventListener('click', () => copyText(ta.value, btn, ta, hint, () => { store.setDone(t.id, key, true); update(); }));
    actions.append(lab, btn); head.append(actions); art.append(hint);

    const li = el('li'), fb = el('button', 'toc-field'); fb.type = 'button'; fb.title = f.label;
    const tri = el('span', 'tri'); tri.setAttribute('aria-hidden', 'true');
    fb.append(tri, el('span', 'lbl', f.label));
    fb.addEventListener('click', () => {
      art.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      art.classList.add('flash'); setTimeout(() => art.classList.remove('flash'), 1400);
    });
    li.append(fb); list.append(li);
    secRef.items.push({ key, art, cb, tri, fb });
    return art;
  }

  /* ---------- de hele training ---------- */
  function render(id) {
    const t = DG.app.training(id);
    current = t; refs = { sections: [] }; lastActive = null;
    $('switch').value = t.id; $('switchMini').value = t.id;
    $('tTitle').textContent = t.title; $('tSub').textContent = t.sub || '';
    document.title = t.title + ' · Trainingsdashboard';
    const toc = $('toc'), main = $('main');
    toc.textContent = ''; main.textContent = '';
    t.sections.forEach(sec => {
      const item = el('div', 'toc-item'), nav = el('button', 'toc-head'); nav.type = 'button';
      const ct = el('span', 'toc-count'); nav.append(el('span', null, sec.title), ct);
      const meter = el('span', 'toc-meter'); meter.setAttribute('aria-hidden', 'true');
      const meterFill = el('span', 'toc-meter-fill'); meter.append(meterFill);
      const listWrap = el('div', 'toc-fields'), list = el('ul'); listWrap.append(list); listWrap.inert = true;
      item.append(nav, meter, listWrap); toc.append(item);

      const section = el('section'); section.id = 's-' + sec.id;
      section.append(el('h3', 'sec-title', sec.title));
      if (sec.intro) section.append(el('p', 'sec-intro', sec.intro));
      nav.addEventListener('click', () => section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }));
      if (sec.drawing && DG.data.tekeningen[sec.drawing]) section.append(figure(t, sec));
      const fields = el('div', 'fields'); section.append(fields); main.append(section);
      const secRef = { section, item, ct, meterFill, list: listWrap, items: [] };
      refs.sections.push(secRef);
      sec.fields.forEach(f => fields.append(field(t, sec, f, secRef, list)));
    });
    renderExportPanel(t);
    update(); measure(); markActive();
  }

  function update() {
    if (!current) return;
    const store = DG.app.store;
    let total = 0, filled = 0;
    refs.sections.forEach(s => {
      let n = 0;
      s.items.forEach(it => {
        const on = store.isDone(current.id, it.key);
        if (on) n++;
        it.cb.checked = on; it.art.classList.toggle('is-done', on); it.tri.classList.toggle('on', on); it.fb.classList.toggle('on', on);
      });
      s.ct.textContent = s.items.length ? n + '/' + s.items.length : '';
      s.meterFill.style.width = (s.items.length ? n / s.items.length * 100 : 0) + '%';
      total += s.items.length; filled += n;
    });
    const pct = (total ? filled / total * 100 : 0) + '%';
    $('progressText').textContent = filled + ' van ' + total + ' velden ingevuld';
    $('progressFill').style.width = pct;
    $('miniText').textContent = filled + '/' + total + ' ingevuld';
    $('miniFill').style.width = pct;
  }

  function measure() {
    const mh = $('minibar').offsetHeight;
    stickPx = mh + (isMobile() ? $('toc').offsetHeight : 0);
    document.documentElement.style.setProperty('--mini-h', mh + 'px');
    document.documentElement.style.setProperty('--stick-h', stickPx + 'px');
  }
  // Het onderdeel dat nu bovenaan staat, krijgt in de inhoudsopgave zijn velden uitgeklapt.
  function markActive() {
    if (!refs.sections.length) return;
    let cur = refs.sections[0];
    const line = stickPx + 32;
    refs.sections.forEach(s => { if (s.section.getBoundingClientRect().top < line) cur = s; });
    refs.sections.forEach(s => { const on = s === cur; s.item.classList.toggle('active', on); s.list.inert = !on; });
    if (cur !== lastActive) {
      lastActive = cur;
      if (isMobile()) $('toc').scrollTo({ left: Math.max(0, cur.item.offsetLeft - 20), behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }

  /* ---------- exportpaneel ---------- */
  function renderExportPanel(t) {
    const store = DG.app.store;
    $('exportBijlage').hidden = !TR.hasBijlage(t);
    $('exportStatus').hidden = true;
    const sum = $('exportSummary'), list = $('exportList');
    const opts = TR.exportOptions(t), sel = TR.resolveSel(t, store.exportSelFor(t.id));
    sum.textContent = `Onderdelen in de PDF (${opts.filter(o => sel[o.key]).length} van ${opts.length})`;
    list.textContent = '';
    let groupBox = null;
    opts.forEach(o => {
      let parent = list;
      if (o.group) {
        if (!groupBox) { groupBox = el('fieldset', 'pick-group'); groupBox.append(el('legend', null, o.group)); list.append(groupBox); }
        parent = groupBox;
      }
      const lab = el('label', 'pick-item'), cb = el('input'); cb.type = 'checkbox'; cb.checked = !!sel[o.key];
      cb.addEventListener('change', () => { const cur = TR.resolveSel(t, store.exportSelFor(t.id)); cur[o.key] = cb.checked; store.setExportSel(t.id, cur); renderExportPanel(t); });
      lab.append(cb, el('span', null, o.label)); parent.append(lab);
    });
    const acts = el('div', 'pick-actions');
    const mk = (txt, fn) => { const b = el('button', 'ghost', txt); b.type = 'button'; b.addEventListener('click', () => { const d = {}; opts.forEach(o => { d[o.key] = fn(o); }); store.setExportSel(t.id, d); renderExportPanel(t); }); acts.append(b); };
    mk('Standaard', o => o.def); mk('Alles aan', () => true); mk('Alles uit', () => false);
    list.append(acts);
  }
  function setStatus(text) { const s = $('exportStatus'); s.textContent = text; s.hidden = !text; }

  return { render, update, measure, markActive, setStatus, current: () => current };
})();
