/* Tekeningen in KNVB Dugout-stijl: het bewerkbare model, de omzetting van de oorspronkelijke tekeningen en het tekenen als SVG-tekst.
   Alles hier is zonder schermcode: functies krijgen gegevens en geven gegevens of tekst terug, zodat ze te testen zijn.

   Een tekening (doc) is { v: 1, items: [...], arrows: [...] }:
   - item: { t: soort, x, y } met soms n (rugnummer of stapnummer), c (kleur hoedje), rot (draaiing doel), w/h (gemarkeerd gebied)
   - pijl: { k: run|dribble|pass|shot, c: kleur, x1, y1, x2, y2 } met optioneel cx, cy als controlepunt voor een bocht */
DG.tekening = (function () {
  const C = DG.config, U = DG.util, esc = U.esc, r1 = U.r1;
  const VB = C.VIEWBOX, P = C.PITCH;

  /* ---------- hoedjes alleen waar het speelveld niet op een veldlijn ligt ---------- */
  function conePts(x0, y0, x1, y1) {
    const off = (a, b) => Math.abs(a - b) > 2;
    const sideL = off(x0, P.x0), sideR = off(x1, P.x1), top = off(y0, P.y0), bottom = off(y1, P.y1), ym = (y0 + y1) / 2;
    const pts = [];
    if (top) pts.push([x0, y0], [(x0 + x1) / 2, y0], [x1, y0]);
    if (bottom) pts.push([x0, y1], [(x0 + x1) / 2, y1], [x1, y1]);
    [[x0, sideL], [x1, sideR]].forEach(([x, on]) => {
      if (!on) return;
      pts.push([x, ym]);
      // De lijn markeren waar het speelveld eindigt, in lijn met de andere hoedjes.
      if (!top) pts.push([x, y0]);
      if (!bottom) pts.push([x, y1]);
    });
    return pts.filter((p, i) => pts.findIndex(q => q[0] === p[0] && q[1] === p[1]) === i);
  }

  /* ---------- SVG-pad (M, L, Q, C, absoluut) omzetten naar een pijl met hoogstens één bocht ---------- */
  function samplePath(d) {
    const tok = String(d).match(/[MLQC]|-?\d+(?:\.\d+)?/g) || [];
    const pts = [];
    let i = 0, cmd = null, cur = null;
    const n = () => Number(tok[i++]);
    while (i < tok.length) {
      if (/[MLQC]/.test(tok[i])) cmd = tok[i++];
      if (cmd === 'M') { cur = [n(), n()]; pts.push(cur); cmd = 'L'; }
      else if (cmd === 'L') { const p = [n(), n()]; pts.push(p); cur = p; }
      else if (cmd === 'Q') {
        const c = [n(), n()], e = [n(), n()];
        for (let k = 1; k <= 16; k++) { const t = k / 16, u = 1 - t; pts.push([u * u * cur[0] + 2 * u * t * c[0] + t * t * e[0], u * u * cur[1] + 2 * u * t * c[1] + t * t * e[1]]); }
        cur = e;
      } else if (cmd === 'C') {
        const c1 = [n(), n()], c2 = [n(), n()], e = [n(), n()];
        for (let k = 1; k <= 16; k++) { const t = k / 16, u = 1 - t; pts.push([u * u * u * cur[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * e[0], u * u * u * cur[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * e[1]]); }
        cur = e;
      } else break;
    }
    return pts.filter(p => p.every(isFinite));
  }
  function pathToArrow(d) {
    const pts = samplePath(d);
    if (pts.length < 2) return null;
    const s = pts[0], e = pts[pts.length - 1], a = { x1: r1(s[0]), y1: r1(s[1]), x2: r1(e[0]), y2: r1(e[1]) };
    if (pts.length === 2) return a;
    // Punt halverwege de lengte; een kwadratische bocht door dat punt heeft controlepunt 2·midden − (begin+eind)/2.
    const lens = [0];
    for (let k = 1; k < pts.length; k++) lens.push(lens[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    const half = lens[lens.length - 1] / 2;
    let k = 1; while (k < lens.length - 1 && lens[k] < half) k++;
    const f = (half - lens[k - 1]) / ((lens[k] - lens[k - 1]) || 1);
    const m = [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * f, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * f];
    const cx = 2 * m[0] - (s[0] + e[0]) / 2, cy = 2 * m[1] - (s[1] + e[1]) / 2;
    // Bijna rechte paden blijven recht.
    if (Math.hypot(cx - (s[0] + e[0]) / 2, cy - (s[1] + e[1]) / 2) > 3) { a.cx = r1(cx); a.cy = r1(cy); }
    return a;
  }

  /* ---------- oorspronkelijke tekenspec → bewerkbare tekening ---------- */
  const ACTION_KIND = { pass: 'pass', want: 'pass', runEp: 'run', runTp: 'run', runEpPath: 'run', wantPath: 'run', dribble: 'dribble', shot: 'shot' };
  function specToDoc(sp) {
    const items = [], arrows = [];
    if (!sp) return { v: 1, items, arrows };
    const pg = sp.pitchGoals || ['top', 'bottom'];
    if (pg.includes('top')) items.push({ t: 'goal', x: 344, y: 35, rot: 0 });
    if (pg.includes('bottom')) items.push({ t: 'goal', x: 344, y: 675, rot: 180 });
    (sp.bigGoals || []).forEach(g => items.push({ t: 'goal', x: g[0] + 22, y: g[1] + 3, rot: 0 }));
    (sp.goals || []).forEach(g => items.push({ t: 'mini', x: g[0] + 9, y: g[1] + 2, rot: 0 }));
    (sp.ruimtes || (sp.ruimte ? [sp.ruimte] : [])).forEach(r => items.push({ t: 'mark', x: r[0], y: r[1], w: r[2], h: r[3] }));
    (sp.areas || (sp.area ? [sp.area] : [])).forEach(a => conePts(...a).forEach(([x, y]) => items.push({ t: 'hoedje', x: r1(x), y: r1(y), c: 'geel' })));
    (sp.cones || []).forEach(c => items.push({ t: 'pion', x: c[0], y: c[1] }));
    (sp.actions || []).forEach(raw => {
      const kind = ACTION_KIND[raw[0]];
      if (!kind) return;
      const a = typeof raw[1] === 'string' ? pathToArrow(raw[1]) : { x1: raw[1], y1: raw[2], x2: raw[3], y2: raw[4] };
      if (a) { a.k = kind; a.c = C.ARROW_DEFAULT_COLOR[kind]; arrows.push(a); }
    });
    (sp.ep || []).forEach(([x, y, n]) => items.push({ t: 'ep', x, y, n: String(n) }));
    (sp.tp || []).forEach(([x, y, n]) => items.push({ t: 'tp', x, y, n: String(n) }));
    if (sp.trainer) items.push({ t: 'trainer', x: sp.trainer[0], y: sp.trainer[1] });
    (sp.ball || []).forEach(([x, y]) => items.push({ t: 'ball', x, y }));
    (sp.steps || []).forEach(([x, y, n]) => items.push({ t: 'step', x, y, n: String(n) }));
    return { v: 1, items, arrows };
  }

  // Tellingen voor Benodigdheden.
  function counts(doc) {
    const c = { hoedje: 0, pion: 0, ep: 0, tp: 0, goal: 0, mini: 0, ball: 0 };
    (doc.items || []).forEach(it => {
      if (it.t === 'ep' || it.t === 'ep2') c.ep++;
      else if (it.t === 'tp' || it.t === 'tp2') c.tp++;
      else if (U.has(c, it.t)) c[it.t]++;
    });
    return c;
  }

  // Eerste vrije rugnummer (1–99) of volgend stapnummer.
  function nextNumber(doc, t) {
    const used = new Set(doc.items.filter(i => i.t === t).map(i => String(i.n)));
    for (let n = 1; n <= 99; n++) if (!used.has(String(n))) return String(n);
    return '';
  }

  /* ---------- meetkunde van pijlen ---------- */
  function qPoint(a, t) {
    if (a.cx == null) return [a.x1 + (a.x2 - a.x1) * t, a.y1 + (a.y2 - a.y1) * t];
    const u = 1 - t;
    return [u * u * a.x1 + 2 * u * t * a.cx + t * t * a.x2, u * u * a.y1 + 2 * u * t * a.cy + t * t * a.y2];
  }
  function qTan(a, t) {
    if (a.cx == null) return [a.x2 - a.x1, a.y2 - a.y1];
    return [2 * (1 - t) * (a.cx - a.x1) + 2 * t * (a.x2 - a.cx), 2 * (1 - t) * (a.cy - a.y1) + 2 * t * (a.y2 - a.cy)];
  }
  const arrowD = a => (a.cx == null ? `M${a.x1} ${a.y1} L${a.x2} ${a.y2}` : `M${a.x1} ${a.y1} Q${a.cx} ${a.cy} ${a.x2} ${a.y2}`);
  function arrowLen(a) {
    let L = 0, p = qPoint(a, 0);
    for (let i = 1; i <= 20; i++) { const q = qPoint(a, i / 20); L += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; }
    return L;
  }
  // Controlepunt zodat de bocht door punt (px, py) gaat (het blauwe bolletje in de tekentool).
  const controlThrough = (a, px, py) => ({ cx: r1(2 * px - (a.x1 + a.x2) / 2), cy: r1(2 * py - (a.y1 + a.y2) / 2) });

  /* ---------- tekenen als SVG-tekst ---------- */
  const markerId = (uid, col) => `${uid}-m${String(col).replace(/[^0-9a-z]/gi, '')}`;
  // Kleuren komen uit opgeslagen gegevens; alleen #rrggbb wordt in de SVG gezet.
  const safeColor = (c, fallback) => (/^#[0-9a-f]{6}$/i.test(c) ? c : fallback);

  function ballSVG(x, y, id, r) {
    r = r || 6;
    const pent = (cx, cy, rr, rot) => [0, 1, 2, 3, 4].map(i => { const a = (rot + 72 * i) * Math.PI / 180; return (cx + rr * Math.cos(a)).toFixed(2) + ',' + (cy + rr * Math.sin(a)).toFixed(2); }).join(' ');
    let s = `<clipPath id="${id}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><g clip-path="url(#${id})"><polygon points="${pent(x, y, r * 0.4, -90)}" fill="#111"/>`;
    for (let i = 0; i < 5; i++) {
      const ang = -90 + 36 + 72 * i, a = ang * Math.PI / 180, a2 = (-90 + 72 * i) * Math.PI / 180;
      s += `<polygon points="${pent(x + r * 1.05 * Math.cos(a), y + r * 1.05 * Math.sin(a), r * 0.27, ang)}" fill="#111"/>`;
      s += `<line x1="${(x + r * 0.4 * Math.cos(a2)).toFixed(2)}" y1="${(y + r * 0.4 * Math.sin(a2)).toFixed(2)}" x2="${(x + r * 0.75 * Math.cos(a2)).toFixed(2)}" y2="${(y + r * 0.75 * Math.sin(a2)).toFixed(2)}" stroke="#111" stroke-width="0.5"/>`;
    }
    return s + `</g><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#111" stroke-width="0.8"/>`;
  }
  // Doel met netje; de open kant wijst bij rot 0 naar beneden (het veld in).
  function netSVG(uid, cx, cy, w, h, rot) {
    const x = -w / 2, y = -h / 2, r = Math.min(3, h / 2);
    const fr = `M${x} ${y + h} V${y + r} Q${x} ${y} ${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h}`;
    return `<g transform="translate(${cx} ${cy}) rotate(${Number(rot) || 0})"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${uid}-net)"/><path d="${fr}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></g>`;
  }
  function itemSVG(it, uid, i, showSteps) {
    const x = Number(it.x), y = Number(it.y), n = esc(it.n || '');
    const tri = (fill, stroke, txtCol, label) => `<polygon points="${x},${y - 12} ${x - 11},${y + 8} ${x + 11},${y + 8}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="1"` : ''}/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${txtCol}">${label}</text>`;
    const dot = (fill, stroke, txtCol) => `<circle cx="${x}" cy="${y}" r="9.5" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="1"` : ''}/><text x="${x}" y="${y + 3.5}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${txtCol}">${n}</text>`;
    switch (it.t) {
      case 'ep': return tri('#fde74c', '#e0c51b', '#222', n);
      case 'ep2': return tri('#3a9ad9', '#2479b3', '#fff', n);
      case 'tp': return dot('#e5484d', '', '#fff');
      case 'tp2': return dot('#a9dcf0', '#7cc3df', C.NAVY);
      case 'trainer': return tri('#2b2b2b', '', '#fff', 'T');
      case 'scheids': return tri('#2b2b2b', '', '#fff', 'S');
      case 'ball': return ballSVG(x, y, `${uid}-b${i}`);
      case 'pion': return `<polygon points="${x},${y - 8} ${x - 5.5},${y + 5} ${x + 5.5},${y + 5}" fill="#f08a3c" stroke="#b8621c" stroke-width="0.8"/><rect x="${x - 3.6}" y="${y - 1.5}" width="7.2" height="2" fill="#fff"/>`;
      case 'hoedje': { const c = C.HOEDJE_COLORS[it.c] || C.HOEDJE_COLORS.geel; return `<circle cx="${x}" cy="${y}" r="4" fill="${c[0]}" stroke="${c[1]}" stroke-width="0.8"/><circle cx="${x}" cy="${y}" r="1.5" fill="${c[1]}"/>`; }
      case 'goal': return netSVG(uid, x, y, 44, 10, it.rot);
      case 'mini': return netSVG(uid, x, y, 20, 8, it.rot);
      case 'step': return showSteps ? `<circle cx="${x}" cy="${y}" r="8" fill="#fff" stroke="${C.NAVY}" stroke-width="1.6"/><text x="${x}" y="${y + 3.5}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${C.NAVY}">${n}</text>` : '';
      case 'mark': return `<rect x="${x}" y="${y}" width="${Number(it.w)}" height="${Number(it.h)}" fill="#f6a96b" fill-opacity="0.35" stroke="#f08a3c" stroke-width="1.4"/>`;
    }
    return '';
  }
  function arrowSVG(a, uid) {
    const col = safeColor(a.c, C.ARROW_DEFAULT_COLOR[a.k]), m = `url(#${markerId(uid, col)})`;
    if (a.k === 'run') return `<path d="${arrowD(a)}" fill="none" stroke="${col}" stroke-width="2.2" stroke-dasharray="4 3" marker-end="${m}"/>`;
    if (a.k === 'pass') return `<path d="${arrowD(a)}" fill="none" stroke="${col}" stroke-width="2.2" marker-end="${m}"/>`;
    if (a.k === 'dribble') {
      // Golflijn: om de ±6 eenheden een stap opzij, loodrecht op de richting van de pijl.
      const L = arrowLen(a), n = Math.max(2, Math.round(L / 6)), pts = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, [px, py] = qPoint(a, t), [tx, ty] = qTan(a, t), tl = Math.hypot(tx, ty) || 1, off = i === n ? 0 : (i % 2 === 0 ? -3 : 3);
        pts.push((px - ty / tl * off).toFixed(1) + ',' + (py + tx / tl * off).toFixed(1));
      }
      return `<polyline points="${pts.join(' ')}" fill="none" stroke="${col}" stroke-width="2" marker-end="${m}"/>`;
    }
    if (a.k === 'shot') {
      const [mx, my] = qPoint(a, 0.5), [tx, ty] = qTan(a, 0.5), tl = Math.hypot(tx, ty) || 1, ux = tx / tl, uy = ty / tl;
      return `<polyline points="${a.x1},${a.y1} ${r1(mx - uy * 7 - ux * 4)},${r1(my + ux * 7 - uy * 4)} ${r1(mx + uy * 7 + ux * 4)},${r1(my - ux * 7 + uy * 4)} ${a.x2},${a.y2}" fill="none" stroke="${col}" stroke-width="2.6" stroke-linejoin="miter" marker-end="${m}"/>`;
    }
    return '';
  }

  const ITEM_R = { ep: 13, ep2: 13, tp: 11, tp2: 11, trainer: 13, scheids: 13, ball: 8, pion: 8, hoedje: 7, goal: 24, mini: 12, step: 10 };
  // Volgorde van tekenen: gebieden en doelen onder, pijlen daarboven, spelers en stapnummers bovenop.
  const LAYER = { mark: 0, goal: 1, mini: 1, hoedje: 2, pion: 2, ep: 4, ep2: 4, tp: 4, tp2: 4, trainer: 4, scheids: 4, ball: 5, step: 6 };

  function selectionSVG(doc, sel) {
    const H = (x, y, role) => `<circle cx="${x}" cy="${y}" r="6" fill="#fff" stroke="#1d5fd1" stroke-width="2" data-handle="${role}" class="dg-handle"/>`;
    if (sel.kind === 'arrow') {
      const a = doc.arrows[sel.i]; if (!a) return '';
      const [mx, my] = qPoint(a, 0.5);
      return `<path d="${arrowD(a)}" fill="none" stroke="#1d5fd1" stroke-width="1" stroke-dasharray="2 3" pointer-events="none"/>` + H(a.x1, a.y1, 'p1') + H(a.x2, a.y2, 'p2') +
        `<circle cx="${mx}" cy="${my}" r="5.5" fill="#1d5fd1" stroke="#fff" stroke-width="1.5" data-handle="mid" class="dg-handle"/>`;
    }
    const it = doc.items[sel.i]; if (!it) return '';
    if (it.t === 'mark') return `<rect x="${it.x - 2}" y="${it.y - 2}" width="${it.w + 4}" height="${it.h + 4}" fill="none" stroke="#1d5fd1" stroke-width="1.2" stroke-dasharray="3 3" pointer-events="none"/>` + H(it.x + it.w, it.y + it.h, 'size');
    return `<circle cx="${it.x}" cy="${it.y}" r="${(ITEM_R[it.t] || 10) + 4}" fill="none" stroke="#1d5fd1" stroke-width="1.4" stroke-dasharray="3 3" pointer-events="none"/>`;
  }

  /* Volledige tekening. opts: { uid, showSteps (standaard aan), scale (vaste maat in px), editor (klikbare groepen), sel } */
  function render(doc, opts) {
    opts = opts || {};
    const uid = String(opts.uid || 'dg').replace(/[^\w-]/g, ''), showSteps = opts.showSteps !== false;
    const arrows = doc.arrows || [], items = doc.items || [];
    const cols = [...new Set(arrows.map(a => safeColor(a.c, C.ARROW_DEFAULT_COLOR[a.k])))];
    const size = opts.scale ? ` width="${VB.w * opts.scale}" height="${VB.h * opts.scale}"` : '';
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VB.x} ${VB.y} ${VB.w} ${VB.h}"${size} class="dg" data-uid="${uid}" font-family="Arial, Helvetica, sans-serif" role="img" aria-label="Tekening">`;
    s += '<defs>' + cols.map(c => `<marker id="${markerId(uid, c)}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`).join('') +
      `<linearGradient id="${uid}-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bcdfc6"/><stop offset="1" stop-color="#9ccfad"/></linearGradient>` +
      `<pattern id="${uid}-net" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3.2" height="3.2" fill="#eef1f3"/><path d="M0 0H3.2M0 0V3.2" stroke="#9aa3ad" stroke-width="0.7"/></pattern></defs>`;
    s += `<rect x="${VB.x}" y="${VB.y}" width="${VB.w}" height="${VB.h}" fill="#6cc391"/><g transform="translate(0 ${C.OFFSET_Y})">`;
    s += `<rect x="140" y="40" width="408" height="630" fill="url(#${uid}-g)"/>`;
    s += '<g fill="none" stroke="#fff" stroke-width="2"><rect x="140" y="40" width="408" height="630"/><line x1="140" y1="355" x2="548" y2="355"/><circle cx="344" cy="355" r="55"/>' +
      '<rect x="223" y="571" width="242" height="99"/><rect x="289" y="637" width="110" height="33"/><rect x="223" y="40" width="242" height="99"/><rect x="289" y="40" width="110" height="33"/>' +
      '<path d="M 300 571 A 50 50 0 0 1 388 571"/><path d="M 300 139 A 50 50 0 0 0 388 139"/><path d="M140 48 A8 8 0 0 0 148 40"/><path d="M540 40 A8 8 0 0 0 548 48"/><path d="M148 670 A8 8 0 0 0 140 662"/><path d="M548 662 A8 8 0 0 0 540 670"/></g>';
    s += '<circle cx="344" cy="355" r="3.5" fill="#fff"/><circle cx="344" cy="616" r="3.5" fill="#fff"/><circle cx="344" cy="94" r="3.5" fill="#fff"/>';
    const order = items.map((it, i) => [it, i]).sort((p, q) => (LAYER[p[0].t] || 3) - (LAYER[q[0].t] || 3) || p[1] - q[1]);
    const wrap = (inner, kind, i) => (opts.editor ? `<g data-kind="${kind}" data-i="${i}" class="dg-obj">${inner}</g>` : inner);
    order.filter(([it]) => (LAYER[it.t] || 3) < 3).forEach(([it, i]) => { s += wrap(itemSVG(it, uid, i, showSteps), 'item', i); });
    arrows.forEach((a, i) => {
      const hit = opts.editor ? `<path d="${arrowD(a)}" fill="none" stroke="transparent" stroke-width="14" pointer-events="stroke"/>` : '';
      s += wrap(arrowSVG(a, uid) + hit, 'arrow', i);
    });
    order.filter(([it]) => (LAYER[it.t] || 3) >= 3).forEach(([it, i]) => { s += wrap(itemSVG(it, uid, i, showSteps), 'item', i); });
    if (opts.editor && opts.sel) s += selectionSVG(doc, opts.sel);
    return s + '</g></svg>';
  }

  return { conePts, samplePath, pathToArrow, specToDoc, counts, nextNumber, qPoint, qTan, arrowD, arrowLen, controlThrough, render, itemSVG, arrowSVG, netSVG, markerId };
})();
