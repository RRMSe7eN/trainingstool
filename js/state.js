/* Toestand en opslag van de app: afgevinkte velden, aangepaste teksten, aangepaste tekeningen en de keuze voor de PDF-export.
   Alles staat onder één sleutel in de browseropslag, met een versienummer en een migratie vanaf de vorige opbouw.
   create(storage) krijgt de opslag mee, zodat de tests een nep-opslag kunnen gebruiken en echte gegevens nooit raken. */
DG.state = (function () {
  const C = DG.config, U = DG.util;

  function emptyData() {
    return { version: C.STORAGE_VERSION, checks: {}, edits: {}, drawings: {}, exportSel: {} };
  }

  /* ---------- opschonen (gebruikt bij laden en bij het terugzetten van een back-up) ---------- */
  const cleanStr = (s, max) => String(s).slice(0, max || C.MAX_TEXT);
  const cleanKey = k => String(k).slice(0, 200);
  const num = v => (typeof v === 'number' && isFinite(v) ? U.r1(v) : null);

  // Per training een map van veldsleutel naar waarde; alles wat niet klopt valt weg.
  function cleanPerTraining(src, valueFn) {
    const out = {};
    if (!U.isObj(src)) return out;
    Object.keys(src).forEach(tid => {
      if (!U.isObj(src[tid])) return;
      const inner = {};
      Object.keys(src[tid]).forEach(k => { const v = valueFn(src[tid][k]); if (v !== undefined) inner[cleanKey(k)] = v; });
      out[cleanKey(tid)] = inner;
    });
    return out;
  }
  const boolVal = v => (typeof v === 'boolean' ? v : undefined);
  const textVal = v => (typeof v === 'string' ? cleanStr(v) : undefined);

  // Een tekening bestaat alleen uit bekende soorten onderdelen met getallen als positie.
  function cleanDoc(doc) {
    if (!U.isObj(doc) || !Array.isArray(doc.items) || !Array.isArray(doc.arrows)) return null;
    const items = [], arrows = [];
    doc.items.slice(0, C.MAX_ITEMS).forEach(it => {
      if (!U.isObj(it) || !C.ITEM_TYPES.includes(it.t)) return;
      const x = num(it.x), y = num(it.y);
      if (x === null || y === null) return;
      const o = { t: it.t, x, y };
      if (it.n != null) o.n = cleanStr(it.n, 3);
      if (it.t === 'hoedje') o.c = U.has(C.HOEDJE_COLORS, it.c) ? it.c : 'geel';
      if (it.t === 'goal' || it.t === 'mini') o.rot = [0, 90, 180, 270].includes(it.rot) ? it.rot : 0;
      if (it.t === 'mark') { const w = num(it.w), h = num(it.h); if (w === null || h === null) return; o.w = Math.max(1, w); o.h = Math.max(1, h); }
      items.push(o);
    });
    doc.arrows.slice(0, C.MAX_ITEMS).forEach(a => {
      if (!U.isObj(a) || !U.has(C.ARROW_DEFAULT_COLOR, a.k)) return;
      const o = { k: a.k, x1: num(a.x1), y1: num(a.y1), x2: num(a.x2), y2: num(a.y2) };
      if ([o.x1, o.y1, o.x2, o.y2].some(v => v === null)) return;
      o.c = /^#[0-9a-f]{6}$/i.test(a.c) ? a.c.toLowerCase() : C.ARROW_DEFAULT_COLOR[a.k];
      const cx = num(a.cx), cy = num(a.cy);
      if (cx !== null && cy !== null) { o.cx = cx; o.cy = cy; }
      arrows.push(o);
    });
    return { v: 1, items, arrows };
  }
  function cleanDrawings(src) {
    const out = {};
    if (!U.isObj(src)) return out;
    Object.keys(src).forEach(k => { const d = cleanDoc(src[k]); if (d) out[cleanKey(k)] = d; });
    return out;
  }

  // Hernoemde trainingen: gegevens onder de oude id verhuizen naar de nieuwe id.
  // Staat er onder de nieuwe id al iets, dan blijft dat staan en worden alleen ontbrekende velden aangevuld.
  function renameTrainings(bucket) {
    Object.keys(C.RENAMED_TRAININGS).forEach(oldId => {
      if (!U.has(bucket, oldId)) return;
      const newId = C.RENAMED_TRAININGS[oldId];
      bucket[newId] = Object.assign({}, bucket[oldId], bucket[newId] || {});
      delete bucket[oldId];
    });
    return bucket;
  }

  function cleanData(raw) {
    const d = emptyData();
    if (!U.isObj(raw)) return d;
    d.checks = renameTrainings(cleanPerTraining(raw.checks, boolVal));
    d.edits = renameTrainings(cleanPerTraining(raw.edits, textVal));
    d.drawings = cleanDrawings(raw.drawings);
    d.exportSel = renameTrainings(cleanPerTraining(raw.exportSel, boolVal));
    return d;
  }

  /* ---------- migratie ---------- */
  // Zet gegevens van elke bekende versie om naar de huidige opbouw. Niets wordt gewist.
  // Versie 2 → 3: alleen de hernoemde training-id's (dat doet cleanData).
  function migrate(raw, legacy) {
    if (U.isObj(raw) && typeof raw.version === 'number' && raw.version >= 2 && raw.version <= C.STORAGE_VERSION) return cleanData(raw);
    // Versie 1 = de losse sleutels van het eerdere dashboard (één HTML-pagina).
    if (U.isObj(legacy)) return cleanData({ checks: legacy.checks, edits: legacy.edits, drawings: legacy.drawings, exportSel: legacy.exportSel });
    return emptyData();
  }

  // Herkent een back-up van deze app én het formaat met de losse sleutels van het eerdere dashboard.
  function parseBackup(text) {
    if (typeof text !== 'string') return { ok: false, error: 'Het bestand kon niet gelezen worden.' };
    if (text.length > C.BACKUP_MAX_BYTES) return { ok: false, error: 'Het bestand is te groot voor een back-up van deze app.' };
    let raw;
    try { raw = JSON.parse(text); } catch (e) { return { ok: false, error: 'Dit is geen geldig back-upbestand (geen JSON).' }; }
    if (!U.isObj(raw)) return { ok: false, error: 'Dit is geen back-up van deze app.' };
    if (raw.app === 'dugout-trainingen' && U.isObj(raw.data)) {
      if (typeof raw.data.version === 'number' && raw.data.version > C.STORAGE_VERSION) return { ok: false, error: 'Deze back-up komt uit een nieuwere versie van de app.' };
      return { ok: true, data: cleanData(raw.data) };
    }
    const L = C.LEGACY_KEYS;
    if ([L.checks, L.edits, L.drawings, L.exportSel].some(k => U.has(raw, k))) {
      return { ok: true, data: cleanData({ checks: raw[L.checks], edits: raw[L.edits], drawings: raw[L.drawings], exportSel: raw[L.exportSel] }) };
    }
    return { ok: false, error: 'Dit is geen back-up van deze app.' };
  }

  /* ---------- opslag ---------- */
  function create(storage) {
    const read = k => { try { const v = storage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
    let data, lastError = null;
    const stored = read(C.STORAGE_KEY);
    if (stored) data = migrate(stored, null);
    else {
      const L = C.LEGACY_KEYS, legacy = { checks: read(L.checks), edits: read(L.edits), drawings: read(L.drawings), exportSel: read(L.exportSel) };
      const any = Object.keys(legacy).some(k => legacy[k]);
      data = migrate(null, any ? legacy : null);
      if (any) persist();
    }
    // Wordt opslaan geweigerd (privévenster, volle opslag), dan werkt de app door; lastError meldt het.
    function persist() {
      try { storage.setItem(C.STORAGE_KEY, JSON.stringify(data)); lastError = null; return true; } catch (e) { lastError = e; return false; }
    }
    const per = (bucket, tid) => (data[bucket][tid] = data[bucket][tid] || {});

    return {
      persistOk: () => !lastError,
      // afvinken
      isDone: (tid, key) => !!(data.checks[tid] && data.checks[tid][key]),
      setDone(tid, key, val) { per('checks', tid)[key] = !!val; persist(); },
      resetChecks(tid) { data.checks[tid] = {}; persist(); },
      // aangepaste teksten
      hasEdit: (tid, key) => !!(data.edits[tid] && U.has(data.edits[tid], key)),
      getEdit: (tid, key) => (data.edits[tid] ? data.edits[tid][key] : undefined),
      editsFor: tid => U.deepCopy(data.edits[tid] || {}),
      setEdit(tid, key, text) { per('edits', tid)[key] = cleanStr(text); persist(); },
      clearEdit(tid, key) { if (data.edits[tid]) { delete data.edits[tid][key]; persist(); } },
      // tekeningen
      getDrawing: key => (data.drawings[key] ? U.deepCopy(data.drawings[key]) : null),
      setDrawing(key, doc) { const d = cleanDoc(doc); if (d) { data.drawings[key] = d; persist(); } },
      clearDrawing(key) { delete data.drawings[key]; persist(); },
      // keuze voor de export
      exportSelFor: tid => U.deepCopy(data.exportSel[tid] || {}),
      setExportSel(tid, sel) { data.exportSel[tid] = cleanPerTraining({ x: sel }, boolVal).x || {}; persist(); },
      // back-up
      backupText: () => JSON.stringify({ app: 'dugout-trainingen', exported: new Date().toISOString(), data }, null, 1),
      replaceAll(newData) { data = cleanData(newData); return persist(); }
    };
  }

  return { create, migrate, parseBackup, cleanDoc, cleanData, emptyData };
})();
