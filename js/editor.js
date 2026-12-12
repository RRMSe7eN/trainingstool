/* Tekentool: een tekening bewerken zoals in de KNVB Dugout (spelers, pijlen, doelen, hoedjes, volgorde en markeringen
   toevoegen, verplaatsen, aanpassen en verwijderen). Bevat alleen schermcode; het tekenen zelf staat in tekening.js
   en het bewaren loopt via DG.app.store. */
DG.editor = (function () {
  const C = DG.config, U = DG.util, T = DG.tekening, r1 = U.r1, VB = C.VIEWBOX;
  let onSaved = null;

  const PALETTE = [
    { group: 'Spelers en spullen', tools: [
      { id: 'ep', label: 'Speler eigen team (geel)' }, { id: 'tp', label: 'Speler tegenpartij (rood)' },
      { id: 'ep2', label: 'Speler (blauw)' }, { id: 'tp2', label: 'Speler (lichtblauw)' },
      { id: 'trainer', label: 'Trainer' }, { id: 'scheids', label: 'Spelbegeleider (S)' },
      { id: 'goal', label: 'Groot doel' }, { id: 'mini', label: 'Mini doel' },
      { id: 'ball', label: 'Bal' }, { id: 'pion', label: 'Pion' },
      { id: 'hoedje:grijs', label: 'Hoedje grijs' }, { id: 'hoedje:geel', label: 'Hoedje geel' },
      { id: 'hoedje:oranje', label: 'Hoedje oranje' }, { id: 'hoedje:roze', label: 'Hoedje roze' }] },
    { group: 'Pijlen', tools: [
      { id: 'a:run', label: 'Lopen zonder bal' }, { id: 'a:dribble', label: 'Dribbelen met bal' },
      { id: 'a:pass', label: 'Pass' }, { id: 'a:shot', label: 'Schot' }] },
    { group: 'Volgorde en markeren', tools: [{ id: 'step', label: 'Volgorde (nummer)' }, { id: 'mark', label: 'Gebied markeren' }] }
  ];
  function toolIcon(id) {
    const w = 34, h = 26, svg = inner => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${inner}</svg>`;
    const fake = { uid: 'ic' + id.replace(/\W/g, '') };
    if (id.startsWith('a:')) {
      const k = id.slice(2), a = { k, c: k === 'run' ? '#55606b' : C.ARROW_DEFAULT_COLOR[k], x1: 4, y1: 18, x2: 30, y2: 8 };
      return svg(`<defs><marker id="${T.markerId(fake.uid, a.c)}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="${a.c}"/></marker></defs>` + T.arrowSVG(a, fake.uid));
    }
    if (id.startsWith('hoedje:')) return svg(T.itemSVG({ t: 'hoedje', x: 17, y: 13, c: id.slice(7) }, fake.uid, 0, true));
    if (id === 'goal' || id === 'mini') return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true" class="dg-icon-goal"><defs><pattern id="${fake.uid}-net" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3.2" height="3.2" fill="#eef1f3"/><path d="M0 0H3.2M0 0V3.2" stroke="#9aa3ad" stroke-width="0.7"/></pattern></defs>${T.netSVG(fake.uid, 17, 13, id === 'goal' ? 28 : 16, id === 'goal' ? 8 : 7, 0)}</svg>`;
    if (id === 'mark') return svg(`<rect x="6" y="5" width="22" height="16" fill="#f6a96b" fill-opacity="0.45" stroke="#f08a3c" stroke-width="1.4"/>`);
    if (id === 'step') return svg(T.itemSVG({ t: 'step', x: 17, y: 13, n: '1' }, fake.uid, 0, true));
    return svg(T.itemSVG({ t: id, x: 17, y: 14, n: '' }, fake.uid, 0, true));
  }

  let ED = null;
  function openEditor(key, fig) {
    if (ED) closeEditor(false);
    const cap = fig && fig.querySelector('figcaption') ? fig.querySelector('figcaption').textContent : key;
    const ov = document.createElement('div'); ov.className = 'dg-editor'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Tekentool');
    ov.innerHTML = `<div class="dg-top"><button type="button" class="ghost dg-close" aria-label="Sluiten zonder opslaan">←</button><strong class="dg-title">Tekentool</strong><span class="dg-cap"></span>
      <span class="dg-spacer"></span><button type="button" class="ghost dg-undo" disabled>Ongedaan maken</button><button type="button" class="ghost dg-reset">Origineel terugzetten</button><button type="button" class="export dg-save">Opslaan</button></div>
      <div class="dg-body"><aside class="dg-side"><div class="dg-pal"></div><div class="dg-props"></div></aside><div class="dg-stage"><div class="dg-canvas"></div><p class="dg-hint"></p></div></div>`;
    ov.querySelector('.dg-cap').textContent = cap;
    document.body.append(ov); document.body.classList.add('dg-open');
    ED = { key, fig, ov, doc: DG.app.getDoc(key), sel: null, tool: 'select', undo: [], drag: null };
    ED.start = JSON.stringify(ED.doc); // om te zien of er iets veranderd is voordat je zonder opslaan sluit
    const pal = ov.querySelector('.dg-pal');
    const selBtn = document.createElement('button'); selBtn.type = 'button'; selBtn.className = 'dg-tool dg-select on'; selBtn.dataset.tool = 'select'; selBtn.textContent = 'Selecteren en verplaatsen';
    pal.append(selBtn);
    PALETTE.forEach(g => {
      const h = document.createElement('h4'); h.textContent = g.group; pal.append(h);
      const box = document.createElement('div'); box.className = 'dg-tools';
      g.tools.forEach(t => { const b = document.createElement('button'); b.type = 'button'; b.className = 'dg-tool'; b.dataset.tool = t.id; b.title = t.label; b.setAttribute('aria-label', t.label); b.innerHTML = toolIcon(t.id); box.append(b); });
      pal.append(box);
    });
    pal.addEventListener('click', e => { const b = e.target.closest('.dg-tool'); if (b) setTool(b.dataset.tool); });
    ov.querySelector('.dg-close').addEventListener('click', askClose);
    ov.querySelector('.dg-save').addEventListener('click', () => { DG.app.store.setDrawing(key, ED.doc); const k = key; closeEditor(true); if (onSaved) onSaved(k); });
    ov.querySelector('.dg-reset').addEventListener('click', () => {
      if (!confirm('De oorspronkelijke tekening terugzetten? Je aanpassingen aan deze tekening gaan verloren.')) return;
      DG.app.store.clearDrawing(key); const k = key; closeEditor(true); if (onSaved) onSaved(k);
    });
    ov.querySelector('.dg-undo').addEventListener('click', undo);
    const canvas = ov.querySelector('.dg-canvas');
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    document.addEventListener('keydown', onKey);
    setTool('select'); draw(); props();
  }
  // Sluiten zonder opslaan: eerst vragen als de tekening veranderd is, zodat tekenwerk niet ongemerkt verdwijnt.
  function askClose() {
    if (!ED) return;
    const changed = JSON.stringify(ED.doc) !== ED.start;
    if (changed && !confirm('Je wijzigingen aan deze tekening zijn nog niet opgeslagen. Toch sluiten en de wijzigingen weggooien?')) return;
    closeEditor(false);
  }
  function closeEditor(saved) {
    if (!ED) return;
    window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); document.removeEventListener('keydown', onKey);
    const btn = ED.fig && ED.fig.querySelector('.draw-edit');
    ED.ov.remove(); document.body.classList.remove('dg-open'); ED = null;
    if (btn) btn.focus();
  }
  const HINTS = {
    select: 'Klik op een speler, pijl of voorwerp om het te kiezen en sleep om te verplaatsen. Bij een pijl sleep je de witte bolletjes voor begin en eind en het blauwe bolletje voor een bocht. Delete verwijdert het gekozen onderdeel.',
    item: 'Klik in de tekening om dit toe te voegen. Je kunt meerdere keren klikken; kies “Selecteren en verplaatsen” of druk Esc als je klaar bent.',
    arrow: 'Sleep in de tekening van het begin naar het eind van de pijl. Daarna kun je de pijl een bocht geven met het blauwe bolletje.',
    mark: 'Sleep in de tekening om een gebied te markeren.'
  };
  function setTool(id) {
    ED.tool = id;
    ED.ov.querySelectorAll('.dg-tool').forEach(b => b.classList.toggle('on', b.dataset.tool === id));
    ED.ov.querySelector('.dg-hint').textContent = HINTS[id === 'select' ? 'select' : id.startsWith('a:') ? 'arrow' : id === 'mark' ? 'mark' : 'item'];
    ED.ov.querySelector('.dg-canvas').dataset.tool = id === 'select' ? 'select' : 'add';
  }
  function draw() {
    ED.ov.querySelector('.dg-canvas').innerHTML = T.render(ED.doc, { uid: 'ed', editor: true, sel: ED.sel, showSteps: true });
    ED.ov.querySelector('.dg-undo').disabled = !ED.undo.length;
  }
  function snapshot() { ED.undo.push(JSON.stringify(ED.doc)); if (ED.undo.length > 60) ED.undo.shift(); }
  function undo() { if (!ED || !ED.undo.length) return; ED.doc = JSON.parse(ED.undo.pop()); ED.sel = null; draw(); props(); }
  function svgPoint(e) {
    const svg = ED.ov.querySelector('svg.dg'), pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM().inverse());
    // Schermpositie → tekencoördinaten, binnen het zichtbare gebied gehouden.
    return { x: r1(U.clamp(p.x, VB.x + 4, VB.x + VB.w - 4)), y: r1(U.clamp(p.y, VB.y + 4, VB.y + VB.h - 4) - C.OFFSET_Y) };
  }
  const nextNumber = t => T.nextNumber(ED.doc, t);
  function onDown(e) {
    if (!ED || e.button > 0) return;
    const p = svgPoint(e), tool = ED.tool;
    const handle = e.target.closest('[data-handle]'), obj = e.target.closest('.dg-obj');
    if (tool === 'select') {
      if (handle && ED.sel) { snapshot(); ED.drag = { type: 'handle', role: handle.dataset.handle, start: p, moved: false }; e.preventDefault(); return; }
      if (obj) {
        ED.sel = { kind: obj.dataset.kind, i: +obj.dataset.i };
        snapshot();
        const o = ED.sel.kind === 'arrow' ? ED.doc.arrows[ED.sel.i] : ED.doc.items[ED.sel.i];
        ED.drag = { type: 'move', start: p, orig: JSON.parse(JSON.stringify(o)), moved: false };
        draw(); props(); e.preventDefault(); return;
      }
      ED.sel = null; draw(); props(); return;
    }
    snapshot();
    if (tool.startsWith('a:')) {
      const k = tool.slice(2);
      ED.doc.arrows.push({ k, c: C.ARROW_DEFAULT_COLOR[k], x1: p.x, y1: p.y, x2: p.x, y2: p.y });
      ED.sel = { kind: 'arrow', i: ED.doc.arrows.length - 1 };
      ED.drag = { type: 'handle', role: 'p2', start: p, creating: true, moved: false };
    } else if (tool === 'mark') {
      ED.doc.items.push({ t: 'mark', x: p.x, y: p.y, w: 1, h: 1 });
      ED.sel = { kind: 'item', i: ED.doc.items.length - 1 };
      ED.drag = { type: 'handle', role: 'size', start: p, creating: true, moved: false, anchor: { x: p.x, y: p.y } };
    } else {
      const [t, c] = tool.split(':');
      const it = { t, x: p.x, y: p.y };
      if (t === 'hoedje') it.c = c;
      if (C.NUMBERED_TYPES.includes(t)) { it.n = nextNumber(t); ED.focusNum = true; }
      if (t === 'goal' || t === 'mini') it.rot = p.y > C.PITCH.midY ? 180 : 0; // in de onderste helft wijst het doel omhoog, het veld in
      ED.doc.items.push(it);
      ED.sel = { kind: 'item', i: ED.doc.items.length - 1 };
    }
    draw(); props(); e.preventDefault();
  }
  function onMove(e) {
    if (!ED || !ED.drag) return;
    const p = svgPoint(e), d = ED.drag, dx = p.x - d.start.x, dy = p.y - d.start.y;
    if (Math.abs(dx) + Math.abs(dy) > 1) d.moved = true;
    if (d.type === 'move') {
      const o = d.orig;
      if (ED.sel.kind === 'arrow') {
        const a = ED.doc.arrows[ED.sel.i];
        a.x1 = r1(o.x1 + dx); a.y1 = r1(o.y1 + dy); a.x2 = r1(o.x2 + dx); a.y2 = r1(o.y2 + dy);
        if (o.cx != null) { a.cx = r1(o.cx + dx); a.cy = r1(o.cy + dy); }
      } else { const it = ED.doc.items[ED.sel.i]; it.x = r1(o.x + dx); it.y = r1(o.y + dy); }
    } else {
      if (ED.sel.kind === 'arrow') {
        const a = ED.doc.arrows[ED.sel.i];
        if (d.role === 'p1') { a.x1 = p.x; a.y1 = p.y; }
        else if (d.role === 'p2') { a.x2 = p.x; a.y2 = p.y; }
        else if (d.role === 'mid') Object.assign(a, T.controlThrough(a, p.x, p.y));
      } else {
        const it = ED.doc.items[ED.sel.i];
        if (it.t === 'mark') {
          const ax = d.anchor ? d.anchor.x : it.x, ay = d.anchor ? d.anchor.y : it.y;
          if (!d.anchor) d.anchor = { x: it.x, y: it.y };
          it.x = Math.min(ax, p.x); it.y = Math.min(ay, p.y); it.w = r1(Math.max(4, Math.abs(p.x - ax))); it.h = r1(Math.max(4, Math.abs(p.y - ay)));
        }
      }
    }
    draw();
  }
  function onUp() {
    if (!ED || !ED.drag) return;
    const d = ED.drag; ED.drag = null;
    if (d.creating && ED.sel) {
      if (ED.sel.kind === 'arrow') { const a = ED.doc.arrows[ED.sel.i]; if (Math.hypot(a.x2 - a.x1, a.y2 - a.y1) < 8) { ED.doc.arrows.splice(ED.sel.i, 1); ED.sel = null; ED.undo.pop(); } }
      else { const it = ED.doc.items[ED.sel.i]; if (it && it.t === 'mark' && (it.w < 6 || it.h < 6)) { ED.doc.items.splice(ED.sel.i, 1); ED.sel = null; ED.undo.pop(); } }
    } else if (!d.moved) ED.undo.pop();
    draw(); props();
  }
  function removeSel() {
    if (!ED || !ED.sel) return;
    snapshot();
    if (ED.sel.kind === 'arrow') ED.doc.arrows.splice(ED.sel.i, 1); else ED.doc.items.splice(ED.sel.i, 1);
    ED.sel = null; draw(); props();
  }
  function onKey(e) {
    if (!ED) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '');
    if (e.key === 'Escape') { if (ED.tool !== 'select') setTool('select'); else if (ED.sel) { ED.sel = null; draw(); props(); } else askClose(); e.preventDefault(); return; }
    if (typing) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && ED.sel) { removeSel(); e.preventDefault(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { undo(); e.preventDefault(); }
  }
  const ARROW_NAMES = C.ARROW_NAMES;
  function props() {
    const box = ED.ov.querySelector('.dg-props'); box.textContent = '';
    if (!ED.sel) { const p = document.createElement('p'); p.className = 'dg-muted'; p.textContent = 'Kies een onderdeel in de tekening om het aan te passen.'; box.append(p); return; }
    const h = document.createElement('h4'); box.append(h);
    const row = cls => { const d = document.createElement('div'); d.className = 'dg-row ' + (cls || ''); box.append(d); return d; };
    const btn = (parent, label, fn, on) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost' + (on ? ' on' : ''); b.textContent = label; b.addEventListener('click', fn); parent.append(b); return b; };
    if (ED.sel.kind === 'arrow') {
      const a = ED.doc.arrows[ED.sel.i]; h.textContent = 'Pijl: ' + ARROW_NAMES[a.k];
      const r1_ = row(); const l1 = document.createElement('span'); l1.className = 'dg-lbl'; l1.textContent = 'Soort'; r1_.append(l1);
      Object.keys(ARROW_NAMES).forEach(k => btn(r1_, ARROW_NAMES[k], () => { snapshot(); const keepColor = a.c && a.c !== C.ARROW_DEFAULT_COLOR[a.k]; a.k = k; if (!keepColor) a.c = C.ARROW_DEFAULT_COLOR[k]; draw(); props(); }, a.k === k));
      const r2 = row('dg-swatches'); const l2 = document.createElement('span'); l2.className = 'dg-lbl'; l2.textContent = 'Kleur'; r2.append(l2);
      C.ARROW_COLORS.forEach(c => { const b = document.createElement('button'); b.type = 'button'; b.className = 'dg-sw' + ((a.c || C.ARROW_DEFAULT_COLOR[a.k]) === c ? ' on' : ''); b.style.background = c; b.setAttribute('aria-label', 'Kleur ' + c); b.addEventListener('click', () => { snapshot(); a.c = c; draw(); props(); }); r2.append(b); });
      const r3 = row();
      if (a.cx != null) btn(r3, 'Recht maken', () => { snapshot(); delete a.cx; delete a.cy; draw(); props(); });
      btn(r3, 'Richting omdraaien', () => { snapshot(); [a.x1, a.x2] = [a.x2, a.x1]; [a.y1, a.y2] = [a.y2, a.y1]; draw(); });
    } else {
      const it = ED.doc.items[ED.sel.i]; h.textContent = C.ITEM_NAMES[it.t] || it.t;
      if (C.NUMBERED_TYPES.includes(it.t)) {
        const r = row(); const lab = document.createElement('label'); lab.className = 'dg-lbl'; lab.textContent = it.t === 'step' ? 'Nummer' : 'Rugnummer';
        const inp = document.createElement('input'); inp.type = 'text'; inp.maxLength = 3; inp.value = it.n || ''; inp.className = 'dg-num'; lab.append(inp); r.append(lab);
        inp.addEventListener('focus', () => snapshot(), { once: true });
        inp.addEventListener('input', () => { it.n = inp.value.trim(); draw(); });
        if (ED.focusNum) { ED.focusNum = false; setTimeout(() => { inp.focus(); inp.select(); }, 0); }
        if (it.t !== 'step') {
          const r2 = row(); const l = document.createElement('span'); l.className = 'dg-lbl'; l.textContent = 'Team'; r2.append(l);
          [['ep', 'Geel'], ['tp', 'Rood'], ['ep2', 'Blauw'], ['tp2', 'Lichtblauw']].forEach(([t, lbl]) => btn(r2, lbl, () => { snapshot(); it.t = t; draw(); props(); }, it.t === t));
        }
      }
      if (it.t === 'hoedje') { const r = row(); const l = document.createElement('span'); l.className = 'dg-lbl'; l.textContent = 'Kleur'; r.append(l); Object.keys(C.HOEDJE_COLORS).forEach(c => btn(r, c[0].toUpperCase() + c.slice(1), () => { snapshot(); it.c = c; draw(); props(); }, it.c === c)); }
      if (it.t === 'goal' || it.t === 'mini') { const r = row(); btn(r, 'Draaien', () => { snapshot(); it.rot = ((it.rot || 0) + 90) % 360; draw(); }); }
    }
    const rd = row('dg-del'); btn(rd, 'Verwijderen', removeSel).classList.add('dg-danger');
    const dup = btn(rd, 'Dupliceren', () => {
      snapshot();
      if (ED.sel.kind === 'arrow') { const a = JSON.parse(JSON.stringify(ED.doc.arrows[ED.sel.i])); ['x1', 'x2', 'cx'].forEach(k => { if (a[k] != null) a[k] += 12; }); ['y1', 'y2', 'cy'].forEach(k => { if (a[k] != null) a[k] += 12; }); ED.doc.arrows.push(a); ED.sel = { kind: 'arrow', i: ED.doc.arrows.length - 1 }; }
      else { const it = JSON.parse(JSON.stringify(ED.doc.items[ED.sel.i])); it.x += 14; it.y += 14; if (it.n != null && it.t !== 'step') it.n = nextNumber(it.t); ED.doc.items.push(it); ED.sel = { kind: 'item', i: ED.doc.items.length - 1 }; }
      draw(); props();
    });
    dup.title = 'Een kopie ernaast zetten';
  }

  // open(key, fig, callback): callback(key) wordt aangeroepen na opslaan of terugzetten.
  function open(key, fig, cb) { onSaved = cb || null; openEditor(key, fig); }
  return { open, isOpen: () => !!ED };
})();
