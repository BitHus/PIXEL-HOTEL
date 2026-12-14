# PLAN DEUREN EN POORTEN (14 dec 2026)

Eigenaar 14 dec: "het hele deurensysteem kan beter, meer fantasie mag; Pixel Worlds en Growtopia hebben ook portalen en deuren."
Dit is alleen een ontwerp. Geen code veranderd. Alleen patronen van andere spellen, alle vormen en namen zijn van ons.
Schets: `docs/art-sheets/doors-14dec/sheet.png` (gemaakt met `e2e/_doors_sheet.mjs` + `e2e/_doors_sheet.html`, wegwerp, niet in het spel).
Alle getallen hieronder zijn voorstellen (EIGENAAR OPEN).

## 1. Hoe het nu werkt (gelezen in de code)

- Herberg-deuren (`shared/src/innDoors.ts`, `innDoors.json`): suite, taverne, tuin, kelder. Elke deur is dezelfde plankendeur in de achterwand met een rode mat (`client/src/three/room/doors3d.ts`). Alleen de kelderdeur heeft sinds 13 dec een eigen stenen boog.
- Voordeur taverne naar het plein (`game/tavernFrontDoor.ts`): alleen de deurzone, geen eigen beeld. Sinds T14-1 telt alleen waar een loop EINDIGT.
- Taverne naar het land: de "deur-duw" (`core/doorPush3d.ts`, 280 ms): het oude beeld zwaait weg als een deur. Geen zwart. Dit werkt goed en blijft de basis.
- Land: een deur terug naar de taverne (`realm/realmPortal.ts`) en het schachthuis met een mijndeur en een cryptedeur (`realm/shaftHousePlan.ts`).
- Plein: westweg naar het park, oostweg naar de kermis, gevels voor Grand Hotel en grote zaal. Park: zuidpoort terug.
- Grand Hotel: de lift met koperen knoppen, deuren met naamplaatjes op de gangen (open / dicht, server PB_DOORS).
- Verder reis je met de Werelden-knop (reiskaart binnen, stadskaart op het plein).
- Er bestaat al een speelgoed-deurblok op het land (D7, open / dicht tikken, met geluid).

Wat er mis is:
1. Bijna alle deuren zien er hetzelfde uit. Je ziet niet waar een deur heen gaat.
2. Je ziet slecht DAT iets een doorgang is (voordeur taverne: alleen een stuk vloer).
3. Doorgaan voelt als een schermwissel, niet als ergens binnengaan.
4. De speler kan zelf niets verbinden. Kamers en plekken op het land zijn alleen via de kaart te bereiken.

## 2. Drie regels voor alle deuren

- R1 BEDOELING (bouwt op het werk van de andere coder): een deur gaat alleen open als je hem bedoelt. Dat is: je tikt op de deur of zijn lichtmat en loopt erheen, of je houdt de stick 0,3 s tegen de deur aan. Eroverheen lopen doet niets. Aankomen op een mat doet niets.
- R2 EEN TAAL: elke doorgang heeft dezelfde drie tekens (hoofdstuk 5). Wie er een kent, kent ze allemaal.
- R3 ELKE PLEK EEN EIGEN DING: de vorm van de deur vertelt waar je heen gaat. Binnenkomen duurt onder 1 seconde, heeft een eigen geluid en nooit een zwart beeld.

## 3. Elke plek zijn eigen deur

Elke deur is een vast model, samengevoegd tot 1 of 2 tekenopdrachten plus 1 gloedkaart. Doel: hoogstens 1.000 driehoeken per deur. De schets haalt dat (getallen = gemeten in de schets).

| Nr | Deur | Van - naar | Hoe je binnengaat (onder 1 s) | Geluid | Driehoeken |
|---|---|---|---|---|---|
| 1 | KELDERLUIK: luik in de vloer, stenen rand, trap naar beneden, warm licht uit het gat | taverne - kelder | luik klapt open, je zakt de trap af, 0,6 s | houten bonk, holle stappen | ca. 560 |
| 2 | REUZENVAT: een liggend vat zo groot als een huisje, deurtje in de bodem, kraantje opzij | plein - jouw taverne | deurtje zwaait, je stapt het vat in, het kraantje drupt, 0,5 s | kurk-plop, deurkraak | ca. 510 |
| 3 | TUINBOOG: houten boog vol klimop en bloemen, laag hekje | taverne - jouw land / tuin | hekje klapt, blaadjes dwarrelen, zonlicht veegt over het beeld, 0,5 s | hekklik, een vogel | ca. 920 (kan naar 600) |
| 4 | MIJNKAR: kar op rails voor een gestutte tunnelmond | land (schachthuis) - mijn | je springt in de kar, hij rolt het donker in, vonkjes, 0,8 s | wielgeratel met echo | ca. 600 |
| 5 | RUNENRING: zeven staande stenen om een lichtende plaat | land / plein - crypte | runen lichten om de beurt op, je zakt in het licht, 0,9 s | lage gong, gefluister | ca. 760 |
| 6 | WEGSTEEN: kleine stenen boog met een gekleurd juweel en een sluier van licht | van de speler zelf (hoofdstuk 4) | de sluier trekt open, sterretjes, je stapt uit de tweeling, 0,6 s | belklank, per kleur een eigen toon | ca. 240 |

Meer ideeen, niet op de schets:
- SUITE (taverne - hotelkamer): een smalle wenteltrap met een touw-leuning en een slaapmuts-bordje; je loopt twee treden op en het beeld draait mee. ca. 500.
- PARK (plein - park): twee oude bomen die naar elkaar toe buigen als een poort, met een lantaarn eraan. ca. 700.
- KERMIS (plein - kermis): een gestreepte tentflap die opzij waait. ca. 400.
- GRAND HOTEL: een koperen draaideur die echt draait als je erdoor gaat. ca. 600.
- VISSTEIGER (later, groot land): een roeibootje aan een paal; je stapt in en het glijdt weg. ca. 450.
- TERUG NAAR HUIS vanuit mijn en crypte: dezelfde kar en dezelfde ring, maar omgekeerd afgespeeld (kar rolt het licht in, ring spuugt je uit). Geen extra model.

Het reuzenvat past bij de naam PocketBarrel en kan ons herkenningsbeeld worden (ook op het titelscherm en als app-icoon).

### De beweging (een klein bouwpakket, geen filmpje per deur)

Elke binnenkomst is dezelfde vier stappen, alleen de onderdelen verschillen:
1. De deur reageert (klep, hek, luik, runen): 0,15 tot 0,3 s, een draai of een kleurwissel van 1 onderdeel.
2. Het poppetje doet 1 van 3 bewegingen: instappen (stap vooruit en krimpen), afdalen (zakken) of inspringen (hupje).
3. De bestaande deur-duw wisselt het beeld (geen zwart), met een eigen veeg per deur: warm licht, blaadjes, vonken, blauw licht, sluierkleur.
4. Aan de andere kant komt het poppetje op dezelfde manier naar buiten, naast de bijbehorende deur, met het gezicht van de deur af.
"Minder beweging" in de instellingen: stap 1 en 2 vervallen, alleen de wissel (zoals nu).
Tijdens de 0,5 tot 0,9 s kan de speler niets fout doen: invoer wacht, gasten en klokken lopen gewoon door (het is alleen beeld).

## 4. Deuren van de speler

### 4a. WEGSTENEN (eigen kamers en eigen land, geen server nodig)

Het patroon uit Growtopia en Pixel Worlds: twee deuren koppelen = snel reizen in je eigen wereld. Onze versie:
- Een wegsteen is een gewoon ding (alles is een ding): een meubel van 1 vak in kamers, een blok op het land. Te maken bij het werkblok (voorstel: 4 steen + 1 juweel in de kleur), later ook te ruilen.
- KLEUR IS DE KOPPELING. Er zijn 5 kleuren (roze, blauw, goud, groen, paars). Twee geplaatste stenen van dezelfde kleur horen bij elkaar. Geen naam typen, geen menu, geen draadjes. Een kind van 13 snapt het in een tel.
- Staat er maar 1 steen van een kleur: de sluier is grijs en slaapt. Zet je de tweede neer: beide lichten op met een belklank. Dat moment is het hele uitleg.
- Hoogstens 1 paar per kleur, dus hoogstens 5 paren. Een derde steen van dezelfde kleur plaatsen wordt geweigerd met de zachte zoemer.
- Het bordje naast de steen toont vanzelf een plaatje van waar de tweeling staat (taverne, kelder, kamer, land, tuin).
- Regels: werkt alleen voor de eigenaar; gasten en tavernegasten lopen er niet door; niet met een vol dienblad (anders sla je het lopen met bier over); de aankomstplek moet vrij zijn, anders het dichtstbijzijnde vrije vak; nooit in de mijn of crypte (daar is lopen het spel).
- Waarom leuk: je bouwt je eigen kortere wegen (bed - bar, land - keuken), en op het land is een wegsteen boven op een toren of achter een parkoers een beloning die je zelf maakt.

### 4b. PRONKDEUREN (hoe je eigen ingang eruitziet)

- De speler kiest het UITERLIJK van zijn eigen vaste deuren: de voordeur van de taverne (het reuzenvat is de standaard), de deur naar het land, het luik.
- Deurvormen zijn dingen met een rang: gewone plankendeur (gewoon), ronde hobbitdeur, smeedijzeren hek (zeldzaam), glas-in-lood deur, boomstamdeur (zeer zeldzaam), sterrenpoort (legendarisch, met langzaam draaiende sterren). Zeldzaam moet er zeldzaam uitzien.
- Geen invloed op geld of gasten. Het is pronken, net als kleren.

### 4c. NAAMDEUREN naar andere spelers (server, later)

- Een naamdeur is een ding dat je in je kamer of op je land zet en aan EEN openbare naam koppelt door die speler te kiezen uit je bezoekerslijst (niet typen, dus geen spelfouten en geen gokken op namen).
- De deur toont het hoofd van die speler op het bordje (zijn hoed en kleur), zoals de naamplaatjes in het Grand Hotel. Is zijn kamer open: de mat gloeit. Dicht: een hangslot, de mat is uit.
- Erdoor gaan = hetzelfde bezoek als nu via de gang, met dezelfde regels (PB_DOORS open / dicht, dempen, melden).
- Veilig: je kunt alleen een deur NAAR iemand zetten, nooit iemand naar jou toe trekken. De ander ziet in zijn eigen instellingen "anderen mogen een deur naar mijn kamer hebben" (standaard aan zolang de kamer open is). Geen korte codes waarmee vreemden binnenwarpen (dat ging mis in Growtopia).
- Later: een DEURENGANG op je land, een rij naamdeuren naar vrienden en winkels. Dat is de eerste stap naar handelsplekken van spelers.

## 5. "Hier kun je door" zien op een telefoon, zonder tekst

Vier tekens, altijd dezelfde, van ver naar dichtbij:

1. LICHT VALT NAAR BUITEN. Uit elke doorgang komt licht in de kleur van de plek erachter: warm goud (binnen), zonnegeel (buiten), ijsblauw (crypte), de paarkleur (wegsteen). Een muur geeft nooit licht, een doorgang altijd. Dit zie je al op 8 vakken afstand.
2. DE LICHTMAT. Voor elke doorgang ligt een zachte lichtvlek met drie pijlpunten die een voor een oplichten, naar de deur toe (een rustige golf, 1,2 s). Dit vervangt de rode mat. Het is ook het tikdoel: minstens 44 px, en een tik op de mat is de bedoeling uit R1.
3. HET PLAATJESBORD. Een houten bordje met 1 plaatje van de bestemming: pul, vat, blad, houweel, schedel, bed, vis, huisje. Zelfde bordjes als op de reiskaart, zodat kaart en wereld dezelfde taal spreken.
4. DE DEUR WORDT WAKKER. Kom je binnen 2 vakken: de deur beweegt een klein beetje (het luik tilt 10 graden, het hekje wiebelt, een rune knippert, de kar schommelt) en er klinkt heel zacht zijn geluid. Dat zegt "ik ben te gebruiken" zonder pijl of woord.

Dicht of nog niet open (trapsgewijs ontdekken, kamer op slot): geen licht, geen pijlen, de deur is echt dicht en er hangt een hangslot of er staan planken voor. Tik erop = de zachte zoemer en het bestaande kaartje dat zegt wat je nodig hebt.
De gids hoeft dan nooit meer "loop naar de deur" uit te leggen: de pijl van de gids wijst naar de lichtmat.
Kleurenblind: het teken is de vorm (pijlpunten + licht), niet de kleur. Bij wegstenen heeft elke kleur ook een eigen teken in het juweel (ruit, rondje, ster, druppel, maan).

## 6. Stukken, grootte, wat ze nodig hebben

Budget nu: elke plek blijft onder 120 tekenopdrachten en 90.000 driehoeken. Alle deuren van een plek samen: hoogstens +3.000 driehoeken en +6 tekenopdrachten.

| Stuk | Wat | Grootte | SAVE | Server | Driehoeken |
|---|---|---|---|---|---|
| D1 | DE TAAL: lichtmat met pijlen + licht uit de deur + plaatjesbord op ALLE bestaande deuren; de rode mat weg; tikdoel 44 px. Bouwt op de bedoelingsregel. | S | nee | nee | +30 per deur (mat, gloed, bord) |
| D2 | REUZENVAT als voordeur van de taverne, binnen en op het plein, met binnenkomst en geluid. Gids-stap "plein" wijst naar de mat. | M | nee | nee | ca. 510 x 2 |
| D3 | BEWEGING: het bouwpakket uit hoofdstuk 3 (deur reageert, instappen / afdalen / inspringen, veeg per deur) boven op de deur-duw; "minder beweging" slaat het over. | M | nee | nee | 0 |
| D4 | KELDERLUIK en TUINBOOG (vervangen de keldersteenboog en de tuindeur; het luik ligt op de deurplek voor de achterwand, zelfde vakken). | M | nee | nee | ca. 560 + 600 |
| D5 | MIJNKAR en RUNENRING bij het schachthuis op het land, met "wakker worden" en de omgekeerde terugkomst. | M | nee | nee | ca. 600 + 760 |
| D6 | WEGSTENEN: 5 kleuren, meubel + landblok, recept, regels in shared/ (paar per kleur, aankomstplek, niet met dienblad), tests. | L | nee, als het een gewoon meubel en een gewoon blok is (paar = zelfde soort, geen nieuw veld); wel een nieuwe regel in de handel later | nee | ca. 240 per steen, hoogstens 10 |
| D7 | PRONKDEUREN: 5 deurvormen als dingen, 1 keuzeveld per vaste deur. | M | ja, klein (Player.doorLooks, of optioneel veld zonder bump zoals Player.staged) | nee | elk hoogstens 800 |
| D8 | NAAMDEUREN naar andere spelers. | L | ja (de koppeling aan een naam) | ja: nieuwe servervlag, toestemming van de ander, zelfde bezoekregels | ca. 400 |
| D9 | PARK-bomenpoort, kermistent, draaideur Grand Hotel, wenteltrap suite. | M | nee | nee | 400 tot 700 elk |

### Wat ik eerst zou bouwen

D1, dan D2, dan D3. Samen ongeveer 2 tot 3 werkdagen voor 1 coder en 1 tekenaar, geen SAVE-bump, geen server.
- D1 lost het echte probleem van nieuwe spelers op (zij weten niet waar ze heen kunnen) en hangt direct aan de bedoelingsregel die nu gemaakt wordt.
- D2 geeft het spel een gezicht: je loopt je eigen vat in.
- D3 maakt van een schermwissel een binnenkomst.
Daarna D6 (wegstenen): dat is het stuk waar de eigenaar om vroeg (portalen zoals in Growtopia en Pixel Worlds) en het kan zonder server.

### Risico's

- Het kelderluik ligt op de vloer voor de achterwand: tavernegasten en meubels mogen er niet op. De deurplek is nu al vrij (innDoors), dus geen regel verandert, alleen het beeld.
- De lichtmat mag niet lijken op de gids-pijl. De gids-pijl is groot en stuitert, de mat is plat en rustig.
- Wegstenen maken het lopen korter: daarom niet met een vol dienblad en niet in de mijn of crypte.
- Elke nieuwe deur wordt op 360 en 412 px breed bekeken, dag en nacht, voor hij aan gaat.

## 7. Vragen voor de eigenaar

1. Reuzenvat als voordeur van elke taverne: ja? (Later te ruilen voor een pronkdeur.)
2. Kelder: het luik in de vloer, of de stenen boog van 13 dec houden?
3. Wegstenen: 5 paren genoeg? Mogen ze ook van kamer naar land, of alleen binnen 1 plek?
4. Wegsteen niet met een vol dienblad: akkoord, of mag het juist wel?
5. Crypte: runenring op je eigen land (bij het schachthuis), op het plein, of allebei?
6. Naamdeuren naar andere spelers: nu al inplannen na de wegstenen, of wachten op de handel?
7. Pronkdeuren: uit pakjes en van het werkblok, of alleen te verdienen (roem, trofeeen)?
