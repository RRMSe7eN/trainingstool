# Trainingsdashboard Dugout

Een kleine web-app om trainingen voor de KNVB-opleiding (VC2) voor te bereiden in de opzet van de KNVB Dugout.

- Per training alle velden van de Dugout, kant-en-klaar om te kopiëren en af te vinken.
- Elk veld is aan te passen; de aanpassing blijft bewaard.
- Tekeningen in Dugout-stijl, met een tekentool om spelers, pijlen, doelen, hoedjes, de trainer, volgorde en markeringen toe te voegen, te verplaatsen, aan te passen en te verwijderen.
- Export naar PDF in de opmaak van de Dugout (liggend A4), met een keuze welke onderdelen erin komen, plus een aparte bijlage met stopmomenten en stappen.

## Gebruiken

Open `index.html` in Chrome, Edge, Firefox of Safari. Er is geen installatie of bouwstap nodig.

Online zetten met GitHub Pages:

1. Upload de inhoud van deze map naar een GitHub-repository (de bestanden `index.html`, `tests.html`, `README.md` en de mappen `css` en `js`).
2. Ga in de repository naar **Settings → Pages**, kies bij **Source** “Deploy from a branch”, branch `main`, map `/ (root)`, en klik **Save**.
3. Na een minuut staat de app op `https://<jouw-gebruikersnaam>.github.io/<naam-van-de-repository>/`.

## Je gegevens

- Alles wat je aanpast (teksten, vinkjes, tekeningen, de keuze voor de PDF) staat **alleen in de browser** waarin je werkt, onder één sleutel met een versienummer. Er gaat niets naar een server.
- Op een andere computer, in een andere browser of op een ander adres zie je je aanpassingen dus niet. Gebruik **Back-up downloaden** en **Back-up terugzetten** om ze mee te nemen. Bij het terugzetten wordt het bestand gecontroleerd en opgeschoond, en je bevestigt eerst dat de huidige gegevens vervangen worden.
- Gegevens van de eerdere versie (het dashboard als één pagina) worden bij de eerste start overgenomen als ze in dezelfde browser op hetzelfde adres staan. De oude gegevens worden daarbij niet gewist.
- `js/data/trainingen.js` bevat de uitgewerkte trainingen. Er staan geen clubnamen en geen volledige namen in: de voetbalcoach staat er als initialen (RM) en de teams alleen als leeftijdscategorie (JO15, JO17, JO19). Wat je zelf in de app invult, blijft in je browser en komt niet in de repository.
- De training JO19 had eerder een andere code (zie `RENAMED_TRAININGS` in `js/config.js`). Vinkjes, teksten en exportkeuze die onder die oude code in je browser of in een back-up staan, worden automatisch overgezet naar `jo19`, en een oude link opent JO19.

## Opbouw

| Bestand | Inhoud |
| --- | --- |
| `index.html` | De pagina, met de beveiligingsregels (Content Security Policy). |
| `css/app.css` | Opmaak van dashboard, tekentool en PDF-pagina's. |
| `js/config.js` | Instellingen en vaste lijsten (geen logica). |
| `js/util.js` | Algemene hulpjes, zoals tekst ontsmetten. |
| `js/data/trainingen.js` | De trainingen (alleen data). |
| `js/data/tekeningen.js` | De oorspronkelijke tekeningen (alleen data). |
| `js/state.js` | Opslag, versie, migratie, back-up en opschonen. |
| `js/tekening.js` | Tekeningmodel en tekenen in Dugout-stijl (zonder scherm, getest). |
| `js/training.js` | Velden, exportkeuze, benodigdheden en PDF-indeling (zonder scherm, getest). |
| `js/editor.js` | De tekentool (scherm). |
| `js/pdf.js` | PDF maken en downloaden (scherm). |
| `js/views.js` | Het dashboard opbouwen (scherm). |
| `js/main.js` | Opstarten en knoppen koppelen (als laatste geladen). |
| `js/vendor/` | Meegeleverde bibliotheken voor de PDF: html2canvas 1.4.1 en jsPDF 2.5.1, beide MIT-licentie (zie de licentiebestanden). |
| `tests.html`, `js/tests.js`, `css/tests.css` | De tests. |

## Externe diensten

- **Google Fonts** (`fonts.googleapis.com`, `fonts.gstatic.com`) voor de lettertypes Barlow en Fira Sans. Zonder internet valt de app terug op een standaardletter; verder werkt alles.
- Verder geen. De PDF-bibliotheken staan in `js/vendor` en worden niet van internet gehaald.

## Beveiliging

- Alleen eigen scripts (`script-src 'self'`), geen inline scripts, geen `eval`.
- Alle ingevoerde tekst wordt ontsmet voordat hij in HTML of in een tekening komt.
- `style-src` staat `'unsafe-inline'` toe, omdat de PDF-bibliotheek en de tekentool opmaak via de pagina zetten. Scripts blijven daarbij geblokkeerd.

## Testen

Open `tests.html` in de browser. Groen is geslaagd, rood is mislukt. De tests gebruiken een nep-opslag en raken je echte gegevens niet.

Na elke wijziging: alle tests groen, `index.html` geopend zonder fouten in de console, en de gewijzigde functie één keer met de hand doorlopen.
