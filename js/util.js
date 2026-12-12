/* Algemene hulpjes zonder schermcode: tekst ontsmetten, afronden, bestandsnamen, kopiëren van gegevens. */
DG.util = (function () {
  // Tekst die in HTML terechtkomt altijd ontsmetten, zodat ingevoerde tekst nooit als code wordt gelezen.
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  // Afronden op één decimaal houdt opgeslagen tekeningen klein.
  const r1 = v => Math.round(v * 10) / 10;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const deepCopy = o => JSON.parse(JSON.stringify(o));
  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // Bestandsnaam met alleen letters, cijfers, spaties en . _ - (veilig op elk systeem).
  function safeName(s) {
    return String(s).replace(/[:–—]/g, ' -').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim() || 'training';
  }

  return { esc, r1, clamp, deepCopy, isObj, has, safeName };
})();
