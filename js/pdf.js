/* PDF-export in KNVB Dugout-opmaak (liggend A4).
   Werkwijze: de pagina's worden buiten beeld als HTML opgebouwd, met html2canvas gefotografeerd en met jsPDF tot één PDF samengevoegd.
   Lukt dat niet (bijvoorbeeld als de bibliotheken niet laden), dan opent het printvenster met dezelfde pagina's. */
DG.pdf = (function () {
  const C = DG.config, U = DG.util, T = DG.tekening, TR = DG.training, esc = U.esc;

  // Tekening als PNG, zodat html2canvas hem betrouwbaar overneemt.
  function svgToPng(svg, w, h) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); res(c.toDataURL('image/png')); };
      img.onerror = () => rej(new Error('De tekening kon niet omgezet worden.'));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  function benodigdhedenHTML(txt, cnt) {
    const items = TR.benodigdhedenItems(txt, cnt);
    return items.length ? `<h2 class="ben">Benodigdheden</h2><div class="bengrid">${items.map(i => `<span>${esc(i)}</span>`).join('')}</div>` : '';
  }
  const frag = html => { const d = document.createElement('div'); d.innerHTML = html; return [...d.childNodes]; };

  /* Bouwt alle pagina's in #dx-root en geeft die terug. opts: { sel } */
  async function buildPages(t, kind, opts) {
    const old = document.getElementById('dx-root'); if (old) old.remove();
    const root = document.createElement('div'); root.id = 'dx-root'; document.body.append(root);
    const edits = DG.app.store.editsFor(t.id);
    const alg = t.sections.find(s => s.id === 'algemeen');
    const coach = (TR.fieldOf(alg, 'Voetbalcoach', edits) || '').split('\n')[0] || 'Voetbalcoach';
    const datum = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
    const foot = `<footer><span>${esc(coach)}, ${esc(datum)}</span><span class="pn"></span></footer>`;
    const mkCont = wide => {
      const p = document.createElement('section'); p.className = 'page cont' + (wide ? ' wide' : '');
      p.innerHTML = `<header>KNVB DUGOUT</header><div class="cols"><div class="col"></div><div class="col"></div></div>${foot}`;
      root.append(p); return p;
    };
    let n = 0;
    for (const item of TR.planPages(t, kind, opts && opts.sel, edits)) {
      const p = document.createElement('section'); p.className = 'page'; root.append(p);
      if (item.plain) { p.innerHTML = `<header>KNVB DUGOUT</header><h1>${esc(item.title)}</h1><div class="alg">${item.blocks.join('')}</div>${foot}`; continue; }
      let left = '';
      if (item.drawing && DG.data.tekeningen[item.drawing]) {
        const doc = DG.app.getDoc(item.drawing);
        const png = await svgToPng(T.render(doc, { uid: 'dx' + (n++), showSteps: !!item.showSteps, scale: 1 }), C.VIEWBOX.w * 4, C.VIEWBOX.h * 4);
        left = `<div class="pitch"><img src="${png}" alt=""></div>` + (item.ben ? benodigdhedenHTML(item.ben, T.counts(doc)) : '');
      }
      if (item.textOnly) { p.classList.add('textpage'); p.innerHTML = `<header>KNVB DUGOUT</header><h1>${esc(item.title)}</h1><div class="cols"><div class="col"></div><div class="col"></div></div>${foot}`; }
      else p.innerHTML = `<header>KNVB DUGOUT</header><h1>${esc(item.title)}</h1><div class="grid"><div class="left">${left}</div><div class="cols"><div class="col"></div><div class="col"></div></div></div>${foot}`;
      // Tekst kolom voor kolom vullen; past het niet, dan verder in de volgende kolom of op een vervolgpagina zonder titel.
      let cols = [...p.querySelectorAll('.col')], ci = 0;
      const over = el => el.scrollHeight > el.clientHeight + 1;
      for (const html of item.blocks) {
        for (const node of frag(html)) {
          cols[ci].append(node);
          if (!over(cols[ci])) continue;
          node.remove();
          // Een kopje blijft niet alleen onderaan staan maar gaat mee naar de volgende kolom.
          const carry = [];
          while (cols[ci].lastElementChild && /^H[23]$/.test(cols[ci].lastElementChild.tagName)) { const c = cols[ci].lastElementChild; c.remove(); carry.unshift(c); }
          ci++;
          if (ci >= cols.length) { cols = [...mkCont(item.textOnly).querySelectorAll('.col')]; ci = 0; }
          carry.forEach(c => cols[ci].append(c));
          if (!(node.classList && node.classList.contains('gap') && !cols[ci].children.length)) cols[ci].append(node);
        }
      }
    }
    const pages = [...root.querySelectorAll('.page')];
    pages.forEach((pg, i) => { const pn = pg.querySelector('.pn'); if (pn) pn.textContent = `Pagina ${i + 1} / ${pages.length}`; });
    if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) { /* lettertype niet geladen: standaardletter */ } }
    return root;
  }

  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Kon ' + src + ' niet laden.')); document.head.append(s); });
  }
  let libs = null;
  // Pas laden bij de eerste export: de bibliotheken zijn groot en niet nodig om het dashboard te gebruiken.
  const ensureLibs = () => libs || (libs = Promise.all([
    window.html2canvas ? 1 : loadScript(C.VENDOR.html2canvas),
    (window.jspdf && window.jspdf.jsPDF) ? 1 : loadScript(C.VENDOR.jspdf)
  ]).catch(e => { libs = null; throw e; }));

  function download(blob, filename) {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  // kind: 'main' (de gekozen onderdelen) of 'bijlage' (stopmomenten en stappen). onProgress(tekst) voor de knop.
  async function exportPdf(t, kind, sel, onProgress) {
    const filename = U.safeName((kind === 'main' ? 'Training ' : 'Bijlage ') + t.title) + '.pdf';
    let root = null, printing = false;
    try {
      let libsOk = true;
      try { await ensureLibs(); } catch (e) { libsOk = false; }
      root = await buildPages(t, kind, { sel });
      if (!root.querySelector('.page')) return { ok: false, message: 'Vink minstens één onderdeel aan om te exporteren.' };
      if (!libsOk || !window.html2canvas || !(window.jspdf && window.jspdf.jsPDF)) {
        printing = true;
        document.body.classList.add('dx-printing');
        setTimeout(() => { try { window.print(); } finally { document.body.classList.remove('dx-printing'); root.remove(); } }, 50);
        return { ok: true, message: 'De PDF-bibliotheek laadde niet. Kies in het printvenster “Opslaan als PDF”.' };
      }
      const pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
      const pages = [...root.querySelectorAll('.page')];
      for (let i = 0; i < pages.length; i++) {
        if (onProgress) onProgress(`PDF maken… ${i + 1}/${pages.length}`);
        const canvas = await window.html2canvas(pages[i], { scale: 2.5, backgroundColor: '#ffffff', logging: false });
        if (i) pdf.addPage('a4', 'landscape');
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 297, 210, undefined, 'FAST');
      }
      download(pdf.output('blob'), filename);
      return { ok: true, message: 'PDF gedownload: ' + filename, filename };
    } catch (e) {
      return { ok: false, message: 'De export lukte niet: ' + (e && e.message ? e.message : e) };
    } finally {
      if (root && !printing) root.remove();
    }
  }

  return { buildPages, exportPdf, ensureLibs };
})();
