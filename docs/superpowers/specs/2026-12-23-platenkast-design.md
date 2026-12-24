# Ontwerp Platenkast

Datum: 23 december 2026

## Doel

Een webapp op het beginscherm van één iPhone waarmee één gebruiker door de eigen platencollectie bladert en kiest wat er op de platenspeler gaat. De collectie telt minder dan 100 platen en is nog nergens vastgelegd.

De app is geslaagd als de gebruiker:

- zonder internet door alle hoezen kan bladeren;
- op vier manieren tot een keuze komt: bladeren, filteren op labels, een willekeurige plaat, en platen die lang niet gedraaid zijn;
- een plaat kan toevoegen door op artiest of album te zoeken, zonder gegevens over te typen;
- de collectie kan terugzetten na verlies van de app of de telefoon.

De app is Nederlandstalig. "Platenkast" is de werknaam.

## Buiten de eerste versie

Barcodes scannen, verlanglijst, waardebepaling, koppeling met Discogs, synchronisatie tussen apparaten, accounts en meerdere gebruikers.

## Stijl

Het goedgekeurde voorbeeld staat in `ontwerp/index.html`. De hoes is het middelpunt en bepaalt de kleur van het scherm.

- **Kleur:** elke plaat heeft een veldkleur, een inktkleur en een vinylkleur. De app haalt ze uit de hoes: een levendige kleur die liever niet de hoofdkleur is, met tekst die altijd een contrast van minstens 4,5 heeft. Platen zonder hoes krijgen een vaste set die bij artiest en titel hoort.
- **Letters:** de titel rekt uit of krimpt tot hij de breedte vult. De artiestennaam loopt groot achter de hoezen langs.
- **Beweging:** hoezen vallen in de bak, kleuren vegen mee met de vinger, en het vinyl schuift uit de hoes en draait. Heeft de gebruiker "Verminder beweging" aanstaan, dan vervallen de animaties.

## Schermen

### Bak (startscherm)

- De hoezen staan achter elkaar als in een platenbak. Vegen haalt de voorste weg of terug.
- Onder de hoes staan titel, artiest, jaar en hoe lang geleden de plaat gedraaid is.
- **Tikken op de hoes** draait hem om. Op de achterkant staan de nummers, met de knoppen "Meer" en "Draai terug".
- **Filter:** bovenin staan "Alles", "Lang niet gedraaid" en alle gebruikte labels. Bij meerdere labels blijven alleen platen over die ze allemaal hebben. Het filter blijft staan zolang de app open is.
- **Volgorde:** standaard op artiest, waarbij "The", "De" en "Het" vooraan niet meetellen, en daarbinnen op jaar. Met "Lang niet gedraaid" staan eerst de nooit gedraaide platen, in volgorde van toevoegen, en daarna de oudste draaidatum vooraan.
- **Verras me:** bladert zichtbaar naar een willekeurige andere plaat binnen het filter. Bij minder dan twee platen staat de knop uit.
- **Deze draai ik:** legt de datum van vandaag vast; per plaat telt één draaibeurt per dag. De knop heet daarna "Toch niet gedraaid" en maakt het ongedaan. De plaat blijft op zijn plek tot het filter, de volgorde of de collectie wijzigt.
- **Sticker op de hoes:** "Draait nu" op de dag zelf, "Al 7 maanden stil" vanaf 150 dagen, en "Nog nooit gedraaid" als de plaat 30 dagen of langer in de collectie zit.
- **Lege toestand:** zonder platen verschijnen knoppen om een plaat toe te voegen of een reservekopie terug te zetten. Levert het filter niets op, dan verschijnt een knop om het te wissen.

### Muur

De knop linksboven wisselt tussen de bak en een muur met alle hoezen binnen het filter. Een hoes aantikken brengt de gebruiker terug naar die plaat in de bak. Onderaan staan "Plaat toevoegen" en "Instellingen".

### Plaat

- Blad over het scherm met hoes, artiest, jaar, labels, nummers en alle draaidatums.
- Alle velden en de hoes zijn aan te passen. Een draaidatum is te verwijderen.
- Verwijderen van de plaat vraagt om bevestiging en verwijdert ook de draaibeurten.

### Toevoegen

- **Nummers ophalen:** staat er nog geen nummer in het formulier, dan haalt deze knop ze alsnog op, ook bij een zelf ingevoerde of eerder bewaarde plaat. De app neemt alleen nummers over van een album waarvan titel en artiest overeenkomen.
- **Discogs:** heeft de gebruiker bij Instellingen een persoonlijke Discogs-code ingevuld, dan zoekt de app daar vanzelf als MusicBrainz niets vindt, en anders via een knop. De code staat alleen in `localStorage` en nooit in de reservekopie. Hoezen van Discogs worden getoond maar niet bewaard, omdat de voorwaarden dat niet toestaan; de gebruiker maakt zelf een foto.
- MusicBrainz weigert bij drukte veel verzoeken. De app probeert een verzoek daarom tot zes keer.

1. De gebruiker typt artiest, album of beide en ziet resultaten met hoes, artiest, titel en jaar.
2. Na het kiezen haalt de app de nummers, het genre en de hoes op.
3. De gebruiker kiest labels: bestaande, nieuwe of het voorgestelde genre. Een voorstel wordt pas een label als de gebruiker het aantikt.
4. De gebruiker slaat op.

Staat de plaat er niet bij, dan voert de gebruiker hem zelf in. Artiest en titel zijn verplicht; jaar, nummers, labels en een foto van de hoes zijn optioneel.

Bestaat er al een plaat met dezelfde artiest en titel, dan meldt de app dat en kan de gebruiker toch opslaan.

### Instellingen

- Reservekopie maken en terugzetten.
- Datum van de laatste reservekopie en het aantal platen.

### Installatiehulp

Een webapp op het beginscherm heeft op de iPhone een eigen opslag, los van Safari. Platen die in Safari zijn toegevoegd, verhuizen niet mee. Opent de gebruiker de app in Safari, dan toont de app daarom alleen uitleg over "Zet op beginscherm".

## Gegevens

Alles staat in IndexedDB op de telefoon.

**Plaat**

| Veld | Inhoud |
|---|---|
| `id` | unieke code |
| `artiest`, `titel` | tekst, verplicht |
| `jaar` | getal, optioneel |
| `nummers` | lijst met positie (bijvoorbeeld A1) en titel, mag leeg zijn |
| `labels` | lijst met tekst in kleine letters, zonder dubbele |
| `hoes` | afbeelding, optioneel, maximaal 1000 pixels breed of hoog |
| `kleuren` | veld, inkt en vinyl als hexkleur, ontbreekt zonder hoes |
| `musicbrainzId` | code van het album, optioneel |
| `toegevoegdOp` | datum en tijd |

**Draaibeurt:** `id`, `plaatId` en `datum` (lokale kalenderdag).

**Instellingen:** het moment van de laatste reservekopie, het aantal sindsdien toegevoegde platen en het moment waarop de herinnering is weggetikt.

Genre en stemming zijn allebei labels. Een label bestaat zolang minstens één plaat het heeft.

De app vraagt iOS om de opslag blijvend te bewaren. Dat verkleint de kans op opruimen door iOS, maar vervangt de reservekopie niet.

## Zoeken

Bron: MusicBrainz voor gegevens, Cover Art Archive voor hoezen. Beide zijn gratis en vragen geen account.

- Zoeken gebeurt op albumniveau, zodat één album niet als tientallen persingen verschijnt.
- Het jaar is het jaar waarin het album voor het eerst uitkwam.
- De nummers komen van een uitgave van dat album. De app kiest eerst een vinyluitgave, en daarbinnen de oudste.
- De app stuurt maximaal één verzoek per seconde naar MusicBrainz en zoekt pas als de gebruiker op zoeken tikt.
- Hoezen worden opgehaald en op de telefoon opgeslagen, zodat ze offline werken.

**Aanname om vroeg te controleren:** Safari mag de hoezen van de Cover Art Archive opslaan. Dat is vanuit de bouwomgeving niet te testen. Dit is dus het eerste om op de iPhone te controleren zodra de app online staat. De app werkt ook zonder: hij meldt dat de hoes niet is opgehaald en de gebruiker kan een foto maken. Lukt het structureel niet, dan worden eigen foto's de manier om hoezen toe te voegen, of kiezen we samen een andere bron.

## Reservekopie

- Eén bestand met platen, hoezen, draaibeurten en een versienummer.
- Bewaren gaat via het deelmenu van de iPhone, bijvoorbeeld naar iCloud Drive. De kopie telt pas als gemaakt wanneer het deelmenu is afgerond en niet geannuleerd.
- De app herinnert de gebruiker eraan bij 10 toegevoegde platen sinds de laatste kopie, of als de laatste kopie 30 dagen oud is. Is er nog geen kopie, dan tellen de dagen vanaf de eerste plaat. Een weggetikte herinnering komt na 7 dagen terug.
- Terugzetten vervangt de hele collectie. De app controleert eerst het bestand, toont hoeveel platen erin zitten en vraagt om bevestiging. Het vervangen gebeurt in één keer: mislukt het, dan blijft de oude collectie staan. Na het terugzetten begint de telling voor de herinnering opnieuw.

## Foutafhandeling

| Situatie | Gedrag |
|---|---|
| Geen internet of zoeken mislukt | Melding met "Opnieuw proberen" en "Zelf invoeren" |
| Geen resultaten | Melding met "Zelf invoeren" |
| Nummers ophalen mislukt | Plaat is zonder nummers op te slaan |
| Hoes ontbreekt of ophalen mislukt | Neutrale hoes met artiest en titel; op het scherm Plaat kan de gebruiker een foto toevoegen |
| Opslaan mislukt, bijvoorbeeld door een volle telefoon | Melding; het ingevulde blijft in beeld |
| Ongeldig of nieuwer reservebestand | Melding; de collectie blijft ongewijzigd |

## Techniek

TypeScript, React en Vite. Een service worker bewaart de app zelf op de telefoon, zodat hij offline opent. Een nieuwe versie wordt actief bij de volgende keer openen.

| Onderdeel | Taak | Gebruikt |
|---|---|---|
| `opslag` | platen, draaibeurten en instellingen lezen en schrijven | IndexedDB |
| `muziekdatabase` | albums zoeken, gegevens en hoezen ophalen | internet |
| `kiezen` | filteren, sorteren en een willekeurige plaat kiezen | niets, alleen rekenregels |
| `kleur` | kleuren uit een hoes kiezen | niets, behalve het uitlezen van de afbeelding |
| `reservekopie` | bestand maken, controleren en terugzetten, herinnering bepalen | `opslag` |
| `schermen` | tonen en bedienen | alle bovenstaande |

De app komt op GitHub Pages. Gratis gebruik daarvan vraagt een openbare repository. Daarin staat alleen de code; de collectie blijft op de telefoon.

## Testen

- **Automatisch:** `kiezen`, `kleur`, `opslag` en `reservekopie`, waaronder een kopie maken en terugzetten zonder verlies. `muziekdatabase` wordt getest met voorbeeldantwoorden.
- **Schermen:** de hoofdroutes in Chromium op iPhone-formaat: toevoegen, bladeren, filteren, draaien, reservekopie en offline openen.
- **Op de iPhone, door de gebruiker:** installeren, echt zoeken, hoezen opslaan, vegen, foto maken, en een reservekopie bewaren en terugzetten. Chromium gedraagt zich niet in alles als Safari, dus deze controle hoort bij de oplevering.
