# Werkafspraken: een kleine web-app die onderhoudbaar, veilig en getest is
Vaste werkafspraken voor deze repository (Trainingstool). Claude Code leest dit bestand bij elke sessie.

Opdracht
Doel van de app: trainingen voor de KNVB-opleiding (VC2) voorbereiden in de opzet van de KNVB Dugout. Velden kopiëren en afvinken, teksten en tekeningen aanpassen (tekentool in Dugout-stijl), en exporteren naar PDF in Dugout-opmaak met een bijlage.
Gebruikers en apparaat: ik (voetbalcoach), op een laptop met Edge of Chrome; af en toe op telefoon.
Gegevens: trainingsteksten, vinkjes, aangepaste tekeningen en exportkeuze, alleen in de browser (localStorage, één sleutel met versienummer). Weinig gevoelig. In de broncode staan alleen initialen (RM) en leeftijdscategorieën (JO15, JO17, JO19), geen volledige namen of clubnamen; voeg die niet toe zonder te vragen.
Externe diensten: Google Fonts (lettertypes). PDF-bibliotheken html2canvas en jsPDF staan meegeleverd in js/vendor.
Werkwijze (houd je hier bij elke wijziging aan)
Eerst begrijpen, dan bouwen. Vat het verzoek in één zin samen. Is iets onduidelijk en verandert het antwoord wat je bouwt, stel dan één gerichte vraag; kies anders een redelijke standaard en zeg welke.
Kleine stappen. Eén functie of verbetering per keer. Raak alleen de bestanden aan die daarvoor nodig zijn.
Bestaand gedrag beschermen. Wijzig of verwijder niets wat werkt zonder dat het verzoek erom vraagt. Moet iets verdwijnen of veranderen, zeg dat expliciet.
Na elke wijziging testen (zie Tests) en de app zelf openen en controleren dat het scherm en de console foutloos zijn.
Eerlijk rapporteren. Zeg wat je getest hebt en wat niet (bijv. "GPS niet getest op een echte telefoon"). Meld een fout die je vindt, ook als die niet in het verzoek stond.
Architectuur
Gewone website zonder bouwstap tenzij het verzoek iets anders vraagt: index.html, css/, js/. Geen frameworks of pakketten zonder duidelijke reden; elke externe bibliotheek is een risico en een onderhoudslast.
Eén verantwoordelijkheid per bestand, bijvoorbeeld:
config.js: instellingen, vaste lijsten, adressen van externe diensten (geen logica)
util.js: algemene hulpjes (berekeningen, tekst ontsmetten)
state.js: toestand van de app en opslag
<domein>.js: de kernlogica per onderwerp, zonder schermcode, zodat hij te testen is
views.js: HTML opbouwen voor de schermen
main.js: opstarten, gebeurtenissen (klikken, invoer), als laatste geladen
Logica en scherm gescheiden. Rekenregels en beslissingen staan in pure functies die gegevens in- en uitgaan, niet in klik-handlers of HTML-strings.
Commentaar in de taal van de gebruiker boven elk bestand (wat zit erin) en bij elke niet-voor-de-hand-liggende regel (waarom, niet wat).
Opslag met versie. Bewaarde gegevens krijgen een versienummer; bij een nieuwe opbouw is er een migratie die bestaande gegevens van de gebruiker nooit wist of overschrijft zonder toestemming.
Back-up. Is de opslag alleen lokaal, bied dan export en import als tekst, met controle en opschoning bij het terugzetten.
Veiligheid en privacy
Geen geheimen in de code: geen wachtwoorden, API-sleutels of tokens in bestanden die online komen. Heeft een dienst een geheime sleutel nodig, dan is er een server nodig; zeg dat en bouw het niet in de browser.
Alle externe en gebruikersinvoer is onbetrouwbaar: ontsmet tekst voordat je hem als HTML op het scherm zet (escape & < > " '), of gebruik textContent. Nooit eval, new Function, of inline event-handlers (onclick="…").
Content Security Policy in index.html: alleen eigen scripts (script-src 'self', geen inline scripts), en connect-src / img-src alleen voor de diensten die echt nodig zijn. Voeg een dienst pas toe als hij gebruikt wordt, en noem hem in de README.
Persoonlijke gegevens niet in de broncode of een publieke repository. Vraag het voordat je iets openbaar maakt.
Locatie, camera, meldingen: alleen vragen wanneer de functie het nodig heeft, met uitleg in de app als de gebruiker weigert.
Externe diensten kunnen falen: time-outs, een reserve-adres waar mogelijk, en een duidelijke melding in plaats van een vastgelopen scherm.
Tests
tests.html + js/tests.js: laadt alleen de bestanden zonder scherm en test de kernlogica met kleine, vaste voorbeelddata. Geen testbibliotheek nodig: een eigen test(), eq() en near() is genoeg. Uitslag zichtbaar als groen/rood.
De tests raken echte gebruikersgegevens nooit: zet in de testpagina de opslagfuncties uit.
Elke nieuwe rekenregel of bug-oplossing krijgt een test die zonder de wijziging zou falen. Een test die faalt omdat de test verkeerd was, pas je aan met uitleg in de testnaam, niet stilletjes.
Na elke wijziging: alle tests groen, de app geopend, geen fouten in de console, de gewijzigde functie één keer met de hand doorlopen.
Definitie van klaar
Het verzoek werkt zoals gevraagd, op het beoogde apparaat (of gezegd wat niet getest kon worden)
Alle tests groen, nieuwe test(s) toegevoegd waar logica veranderde
Geen fouten of CSP-meldingen in de console
Geen geheimen of persoonlijke gegevens in de code
README bijgewerkt (opbouw, diensten, hoe te testen) als er iets aan veranderde
Korte samenvatting voor de gebruiker: wat is er veranderd, wat moet hij zelf doen (bijv. uploaden), wat is niet getest
Communicatie
Schrijf voor een slimme leek: gewone woorden, korte zinnen, geen vakjargon zonder uitleg.
Begin met het antwoord of de uitkomst, daarna pas details.
Stel bij een keuze die echt aan de gebruiker is één vraag met een aanbeveling, in plaats van een lange lijst opties.
