/* Instellingen en vaste lijsten van de app. Hier staat geen logica.
   Dit bestand wordt als eerste geladen en maakt de gedeelde naamruimte DG aan. */
var DG = window.DG || {};
window.DG = DG;
DG.data = DG.data || {};

DG.config = {
  // Eén sleutel in de browseropslag voor alle gegevens van de gebruiker.
  STORAGE_KEY: 'dugout-trainingen-app',
  // Verhoog dit getal als de opbouw van de opgeslagen gegevens verandert, en voeg een migratie toe in state.js.
  // Versie 3: training JO19 kreeg de code 'jo19' (geen clubnamen meer in de app).
  STORAGE_VERSION: 3,
  // Oude training-id → nieuwe id. Opgeslagen gegevens, back-ups en oude links onder de oude id gaan mee naar de nieuwe.
  RENAMED_TRAININGS: { spero: 'jo19' },
  // Sleutels van de eerdere versie (het dashboard als één HTML-pagina). Worden alleen gelezen, nooit gewist.
  LEGACY_KEYS: {
    checks: 'dugout-dashboard-v1',
    edits: 'dugout-dashboard-edits-v1',
    drawings: 'dugout-drawings-v1',
    exportSel: 'dugout-export-sel-v1'
  },
  // Training die opent als het adres geen (geldige) training noemt.
  DEFAULT_TRAINING: 'jo17',
  // Grenzen bij het terugzetten van een back-up, tegen te grote of kapotte bestanden.
  BACKUP_MAX_BYTES: 5 * 1024 * 1024,
  MAX_TEXT: 20000,
  MAX_ITEMS: 400,

  // Velden die geen invoerveld zijn in de KNVB Dugout, met de uitleg die erbij staat.
  NON_INPUT: {
    'Wedstrijdbeelden': 'Geen invoerveld in de Dugout; dit is de beschrijving bij de tekening.',
    'Benodigdheden': 'Vult de Dugout automatisch in op basis van de tekening.'
  },
  // Velden van Algemene informatie die als één regel beginnen.
  COMPACT_FIELDS: ['Voetbalcoach', 'Team', 'Persoonlijk actiepunt'],

  // Wat standaard in de PDF-export staat (de rest kan de gebruiker aanvinken).
  EXPORT_DEFAULT_ALG: ['Voetbalcoach', 'Team'],
  EXPORT_DEFAULT_SECTIONS: ['wedstrijd', 'orientatie', 'oefenen', 'toepassing'],
  PHASE_IDS: ['orientatie', 'oefenen', 'toepassing'],

  // Bibliotheken voor de PDF-export, meegeleverd in js/vendor (geen externe dienst nodig).
  VENDOR: {
    html2canvas: 'js/vendor/html2canvas.min.js',
    jspdf: 'js/vendor/jspdf.umd.min.js'
  },

  // Tekening: zichtbaar gebied en veldmaten in tekencoördinaten.
  VIEWBOX: { x: 118, y: 24, w: 452, h: 674 },
  PITCH: { x0: 140, x1: 548, y0: 40, y1: 670, midY: 355 },
  OFFSET_Y: 14,
  NAVY: '#1f2d7a',
  ARROW_DEFAULT_COLOR: { run: '#ffffff', dribble: '#f28c28', pass: '#2f3437', shot: '#4fc3f7' },
  ARROW_COLORS: ['#ffffff', '#2f3437', '#f28c28', '#4fc3f7', '#fde74c', '#e5484d', '#1f2d7a'],
  ARROW_NAMES: { run: 'Lopen zonder bal', dribble: 'Dribbelen met bal', pass: 'Pass', shot: 'Schot' },
  HOEDJE_COLORS: { geel: ['#ecc833', '#b8950c'], grijs: ['#c9cdd2', '#8a9099'], oranje: ['#f08a3c', '#b8621c'], roze: ['#d94fa0', '#9c2f70'] },
  ITEM_TYPES: ['ep', 'tp', 'ep2', 'tp2', 'trainer', 'scheids', 'goal', 'mini', 'ball', 'pion', 'hoedje', 'step', 'mark'],
  NUMBERED_TYPES: ['ep', 'tp', 'ep2', 'tp2', 'step'],
  ITEM_NAMES: { ep: 'Speler eigen team', tp: 'Speler tegenpartij', ep2: 'Speler (blauw)', tp2: 'Speler (lichtblauw)', trainer: 'Trainer', scheids: 'Spelbegeleider', goal: 'Groot doel', mini: 'Mini doel', ball: 'Bal', pion: 'Pion', hoedje: 'Hoedje', step: 'Volgorde', mark: 'Gemarkeerd gebied' }
};
