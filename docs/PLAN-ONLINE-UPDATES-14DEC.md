# PLAN 14 DEC: online, updates en spel (onderzoek, nog niets gebouwd)

Vraag van de eigenaar (14 dec): "het hele online-systeem is nog niet perfect, en het update-systeem; kijk waar nodig hoe andere games het doen". Later erbij: "kijk ook naar het spel zelf en hoe het in ons spel zou gaan".
Gelezen: client/src/three/online, client/src/api (cloud*), client/src/pwa, server/src (http, saves, ws/hub), tools/deploy.sh, .github/workflows/deploy-pocketbarrel.yml, docs/OPS.md, PLAN-ONLINE, NOTES ONLINE LIVE, FIXLIST, KEUZE-14DEC, PLAN-DEPTH-14DEC.
Niets gedraaid, geen browser, geen VPS. Alleen code gelezen. Regelnummers gelden voor de stand van 14 dec.
Maat: S = één sessie, M = twee, L = drie of meer. EIGENAAR = jij kiest.

## Kort

- Online WERKT. Het zwakke deel is wat een speler ziet als iets misgaat. Een telefoon die even weg is, een tweede apparaat, een herstart van de server: het spel zegt dan niets of iets verkeerds.
- Het grootste gevaar voor saves: het spel kijkt bij het starten NIET of de cloud een nieuwere save heeft. Wie op twee apparaten speelt, speelt op een oude save door en krijgt later een keuzescherm.
- Updates komen veilig binnen: niemand krijgt nieuwe code onder een lopend spel. Maar het chipje "New version" zegt niet wat er nieuw is, en er is geen ondergrens: een heel oude tab blijft eeuwig doorspelen.

## A. ONLINE: zwakke plekken (meest gevoeld eerst)

1. **Geen pull bij het starten (save tussen apparaten).** De cloud-save gaat alleen OMHOOG (client/src/api/cloudAutoSync.ts:2, :96-98). Ophalen gebeurt alleen bij inloggen of de knop Sync now (client/src/ui/accountPanel.ts:158, :169). Speel je op je pc en daarna op je telefoon, dan speelt de telefoon op de oude save. Bij de eerste wijziging komt er een toast "open Menu > Account en kies Sync now", en dan moet je kiezen tussen twee saves die allebei echt spel bevatten. Alle andere games met cloud halen eerst op en vragen alleen bij echte botsing.
2. **Keuzescherm toont alleen twee tijden.** client/src/ui/saveConflictDialog.ts:49-50: "This device" en "The cloud" met een datum. Geen niveau, munten of renown. Een speler kan zo niet kiezen. Google Play Games raadt aan beide versies duidelijk te tonen en de speler te laten kiezen.
3. **De telefoon komt terug uit de achtergrond en ziet spoken.** Valt de verbinding weg, dan blijven de andere spelers bevroren staan. De lijst wordt alleen geleegd bij `space_closed` of `replaced` (client/src/three/online/presence.ts:89-91). Opnieuw verbinden wacht op een vaste trap van 1, 2, 5, 10 en 30 s (shared/src/net/live.ts:36). Er is geen haast bij terugkomen in beeld of bij de browsergebeurtenis `online` (client/src/three/online/liveSocket.ts:202-219, nergens een `online`-luisteraar). Op een telefoon is dat het gewone geval: de app gaat even weg, de server sluit na 60 s stilte, en terug in beeld duurt het tot 30 s voordat je anderen weer ziet.
4. **Chatten tijdens herverbinden verdwijnt zonder woord.** Je eigen bubbel verschijnt, maar de regel gaat niet weg als de socket niet klaar is (client/src/three/online/liveChat3d.ts:51). Je denkt dat je iets zei.
5. **Nergens zie je of je online bent.** De status staat alleen in de Online-kaart (client/src/three/online/onlineSpace.ts:196). Op het plein zie je niet of je "verbinden...", "weg" of "online" bent. Growtopia en Pixel Worlds laten verbinden en herverbinden altijd zien.
6. **Tweede apparaat = het eerste blijft voor altijd offline.** `replaced` is definitief (liveSocket.ts:34, onlineTile3d.ts:310 `heldFor`). Ga je van pc naar telefoon en daarna terug naar de pc, dan komt de pc pas na herladen weer online. Je krijgt één toast "Online in another tab or on another device now" en daarna niets meer. Beter: de laatste die iets doet, wint. Een tik op "Hier verder spelen" pakt het terug.
7. **Twee namen.** Eerst een gebruikersnaam en wachtwoord (Account), daarna nog een "public name" (client/src/three/online/publicNameCard3d.ts). Dat zijn drie schermen voordat je iemand ziet: toast, Account, naamkaart. Growtopia: één naam. EIGENAAR (privacy: de inlognaam blijft geheim, en daarom is het nu zo).
8. **Wachtwoord kwijt = weg.** Er is geen e-mail (vaste regel) en de herstelcode bestaat alleen voor gastaccounts, die UIT staan (client/src/three/core/cloud3d.ts:27, VITE_GUEST_ACCOUNTS). Herstel kan alleen via jou (adminCli). Growtopia herstelt alleen via e-mail. Een eenmalige herstelcode is voor ons de enige weg. EIGENAAR.
9. **Zonder account is het spel alleen in deze browser.** Browserdata wissen of een nieuwe telefoon = alles kwijt. De gastaccounts zijn gebouwd maar staan uit (vraag 13+, OWNER OPEN in OPS). EIGENAAR.
10. **De laatste save bij het wegklikken kan verloren gaan.** Bij `pagehide` gebeurt een gewone fetch zonder `keepalive` (client/src/api/cloudSave.ts:147, cloud3d.ts:122-125). Een telefoon kan die afbreken. Er gaat niets verloren op het toestel, maar de cloud loopt dan achter. Klein.
11. **Server-herstart (elke serverdeploy) gooit iedereen eruit zonder woord.** `closeAll` doet `terminate` op elke socket, zonder bericht (server/src/ws/hub.ts:376-380). Alle clients komen na precies 1 s tegelijk terug, zonder spreiding. Chatgeschiedenis en aanwezigheid zitten in het geheugen en zijn weg. Nu klein (weinig spelers). Bij groei is dit een golf.
12. **Kamerbezoek bij een andere versie.** "That room cannot be shown in this version" (client/src/three/online/visit3d.ts:101). De gast zou eigenlijk moeten herladen, maar dat zegt niemand.
13. Goed, en houden: de gift-logica met "exactly once" (NOTES L20 GIFTS), de foutteksten voor de cloud (client/src/ui/accountText.ts), dat de server nieuwere saves nooit overschrijft (server/src/saves.ts:49), WATCH, de kill switches per vlag via /api/health.

## B. UPDATES: hoe het nu gaat

1. Je pusht naar main. GitHub Pages bouwt solo. pocketbarrel.com krijgt het pas bij `tools/deploy.sh` vanaf de pc: de automatische workflow staat klaar, maar de 3 geheimen ontbreken (PINNED).
2. Gaat de save-versie omhoog, dan moet de server eerst. Het script controleert dat (tools/deploy.sh:20-31). De oude client blijft gewoon werken. Een nieuwe client tegen een oude server krijgt "Server is updating" en probeert het elke 10 min opnieuw.
3. De service worker (client/src/pwa/sw.ts) zet de nieuwe versie klaar en WACHT. Er verschijnt een chip "New version" met Reload of Later (client/src/pwa/pwaClient.ts:113-134). Een open spel zoekt alleen opnieuw als je na 30 min terugkomt in beeld (pwaClient.ts:20, :155-159).
4. De update-brieven van Quill komen per datum en zitten in de code (shared/src/updateLetter.ts). Je ziet de nieuwe brief dus pas na het herladen.

## B. UPDATES: zwakke plekken (meest gevoeld eerst)

1. **De chip zegt niet wat er nieuw is.** "New version" plus Reload. Na Later blijft er alleen een regel in Instellingen over (pwaClient.ts:122-134). Er is geen reden om te herladen, terwijl de brief van Quill juist die reden is. Andere games: patch notes of nieuwsbord bij de update.
2. **Er is geen ondergrens.** LIVE_PROTOCOL_VERSION staat op 1 en is nooit verhoogd (shared/src/net/live.ts:16). De server weigert alleen `v < 1` (server/src/ws/hub.ts:129, :215) en de HTTP-API kijkt nergens naar de versie van de client. Een tab die al dagen open staat (een geïnstalleerde app blijft dagen open) mag alles blijven doen. Gaat er ooit iets kapot, dan kun je oude clients niet netjes "herlaad graag" laten zien. Andere games (Growtopia, Warcraft Rumble) controleren de clientversie bij het inloggen en sturen naar de update.
3. **Het uploaden van de client is niet atomair.** `tar xzf` direct in /var/www/html (tools/deploy.sh:72-73). Een speler die precies op dat moment laadt, kan een nieuwe index.html krijgen terwijl de bestanden daarachter nog niet klaar zijn: een wit scherm of een opstartfout. Het venster is kort, maar het kan bij elke deploy gebeuren.
4. **De auto-deploy mist serverwijzigingen.** De workflow kijkt alleen naar `HEAD~1..HEAD` en alleen naar `server/` (.github/workflows/deploy-pocketbarrel.yml:71). Een push met meerdere commits, of een wijziging alleen in `shared/` (protocol, saveregels), zet de server niet mee. Ook maakt de workflow geen DB-backup, terwijl tools/ops/ship.sh dat wel doet. Belangrijk zodra de geheimen erin staan.
5. **Een herstart van de server tijdens het spelen.** Zie A11. Er is geen "server start opnieuw, even geduld". Roblox en andere games melden onderhoud vooraf.
6. **Geen versienummer zichtbaar.** Alleen in "Copy a problem report" (client/src/three/core/crashGuard3d.ts:18-21). Een speler of tester kan niet zeggen welke versie hij heeft. Klein, maar het helpt bij elke melding.
7. Klein: er is geen `vite:preloadError`-vanger. Nu laadt bijna alles in één bundel, dus pas nodig als er losse chunks komen. Vite raadt het aan: herladen, met een beveiliging tegen een herlaadlus.

## Wat anderen doen (bronnen)

- Growtopia: je speelt meteen als gast, de voortgang staat alleen op dit toestel. Daarna een GrowID, nu via Google, Apple of Ubisoft, de oude GrowIDs met naam en wachtwoord. Herstel gaat alleen via e-mail. Speelt een gast verder op een toestel met een account, dan kies je één profiel en het andere is weg. https://growtopiawiki.com/w/Account , https://ubisoft-mobile.helpshift.com/hc/en/26-growtopia/faq/2187-how-do-i-log-in-to-growtopia-google-apple-id-or-grow-id
- Growtopia: één account op meerdere toestellen, met gedeelde voortgang. Bij storingen: "kijk eerst op de site of Twitter". https://ubisoft-mobile.helpshift.com/hc/en/26-growtopia/faq/971
- Growtopia: toegang tot een wereld zie je aan een sleutelgat in kleur (groen = eigenaar, rood = geen toegang). https://growtopiawiki.com/w/World_Lock
- Pixel Worlds: personeel vraagt nooit je wachtwoord. Nieuwe accounts gingen tijdelijk dicht door bots. https://socialfirstgames.theymes.com/hc/en/pixel-worlds/articles/game-rules-2
- Google Play Games: een botsing tussen saves zie je bij het openen. Toon beide versies duidelijk en laat de speler kiezen. https://developer.android.com/games/pgs/android/saved-games
- Steam Cloud: een keuzescherm Cloud of Lokaal met tijden. Spelen zonder internet is de gewone oorzaak. https://help.steampowered.com/faqs/view/68D2-35AB-09A9-7678
- Opnieuw verbinden: een oplopende wachttijd is niet genoeg. Voeg toeval toe ("full jitter"), anders komt iedereen tegelijk terug. https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/
- Versie-controle: "your game version is not the same as the servers" = de server checkt de clientversie bij het inloggen. https://us.support.blizzard.com/en/article/352825
- Habbo: de oude en de nieuwe client liepen een jaar naast elkaar (Flash en Unity), en de oude kwam zelfs terug als losse app omdat de nieuwe nog niet goed genoeg was. Les: zet de oude pas uit als de nieuwe echt klaar is. https://help.habbo.com/hc/en-us/articles/360021200079-How-to-use-the-downloadable-AIR-client
- Travellers Rest: patch notes als Steam-nieuws, automatisch opslaan bij slapen, en later een automatische reservekopie van de save. https://steamdb.info/patchnotes/14262433
- Service worker: de nieuwe versie wacht, "nieuwe versie, herladen?", en pas na ja skipWaiting. Dit doen wij al precies zo. https://developer.chrome.com/docs/workbox/handling-service-worker-updates , https://web.dev/articles/service-worker-lifecycle
- Vite: `vite:preloadError` voor een oude tab die bestanden mist, herladen met een beveiliging tegen een lus, HTML met no-cache. https://vite.dev/guide/build
- Saveschema: eerst uitbreiden (de server leest oud en nieuw), dan omzetten, dan pas het oude weghalen. https://www.prisma.io/docs/guides/data-migration
- Niet gevonden of niet te openen: de precieze teksten van Growtopia en Pixel Worlds voor "update nodig", "elders ingelogd" en "onderhoud". Ook het account- en updateverloop van Cubic Castles.

## Plakken, gerangschikt op wat de speler merkt

| # | Plak | Maat | Server | SAVE | Risico |
|---|------|------|--------|------|--------|
| O1 | **Ophalen bij starten en terugkomen.** Bij het opstarten en bij terug in beeld (na > 1 min): `/api/save/meta`. Is alleen de cloud veranderd (planSync 'download'), dan een kaart "Je hebt verder gespeeld op een ander apparaat. Laden?" (één tik, herladen). Botsing = O2. Nooit stil overschrijven. | S-M | nee | nee | laag (bestaande regels planSync en resolve) |
| O2 | **Keuzescherm met inhoud.** Per kant: niveau, renown-rang, munten, aantal items, "laatst gespeeld 2 uur geleden". De client leest de cloudsave al bij ophalen; voor de lokale kant de eigen save. | S | nee | nee | laag |
| O3 | **Online-lampje en eerlijk herverbinden.** Een klein stipje bij de spelerchip (groen online, geel verbinden, grijs alleen). Terug in beeld of `online`-gebeurtenis = meteen opnieuw verbinden (wachttijd terug op 0). Volle jitter in backoffMs. Valt de verbinding weg, dan worden de anderen na 5 s doorzichtig en na 20 s weg (geen bevroren spoken). Chat terwijl je niet verbonden bent: de bubbel in grijs, met "niet verstuurd". | S-M | nee (jitter alleen client) | nee | laag |
| U1 | **De update zegt wat er nieuw is.** Bouw de titel van de nieuwste brief in een klein `version.json` naast sw.js. De chip wordt "Nieuw: <titel> - Herladen". Na het herladen opent de brief van Quill vanzelf (die bestaat al). Later = de chip komt terug bij de volgende plaatswissel, hooguit eens per uur. Nooit tijdens een run, een giet-actie of een open paneel. | S | nee | nee | laag |
| U2 | **Atomaire deploy en een betere auto-deploy.** deploy.sh: eerst assets/ uploaden, index.html, sw.js en manifest als laatste (of uitpakken in een map en die omwisselen). Workflow: vergelijk met de LIVE serverversie (een build-id in /api/health) in plaats van HEAD~1, tel `shared/` mee, en maak eerst een DB-backup zoals ship.sh. | S | health krijgt een build-id | nee | laag; de VPS-stap doet de eigenaar of de pc |
| U3 | **Ondergrens voor de clientversie.** De server kent `minClient` (env, standaard 0). Socket-hello en de HTTP-API sturen het mee. Een client eronder krijgt een kaart "Er is een nieuwe versie nodig voor online. Je spel is veilig op dit toestel. [Herladen]". Solo blijft altijd spelen. Dit is jouw rem voor later, eerst bouwen en op 0 laten. | M | ja (eerst de server) | nee | middel (verkeerd ingesteld = iedereen offline; vandaar standaard 0 en een kill switch) |
| O4 | **Laatste wint tussen apparaten.** `replaced` is niet meer definitief. Het oude apparaat toont "Online op een ander apparaat. [Hier verder]". Een tik verbindt opnieuw (en dan wordt het andere `replaced`). | S | nee | nee | laag (geen lus: alleen op een tik) |
| U4 | **Netjes herstarten.** Bij SIGTERM stuurt de server eerst `{t:'restart'}`. De client toont "Server start opnieuw, even geduld" en wacht 3 tot 8 s (willekeurig) voordat hij terugkomt. Optioneel: een onderhoudsbericht vooraf via een vlag (PB_NOTICE met een tekst), dat als lint op het plein verschijnt. | S-M | ja | nee | laag |
| O5 | **Eén naam.** De openbare naam is standaard de accountnaam (één veld, "anders" kan nog). Dat scheelt een scherm. | S | nee | nee | laag; EIGENAAR (privacy) |
| O6 | **Herstelcode voor gewone accounts.** Bij aanmaken eenmalig een code tonen ("schrijf op"). De code bestaat al voor gasten (GUEST_PATHS.recover). | M | ja, DB-migratie | nee | middel (code tonen = privacytekst bijwerken); EIGENAAR |
| O7 | **Gastaccounts aan.** Gebouwd en uit. Iedereen heeft dan een cloud-reserve zonder te registreren. | S (vlaggen + test) | env-vlag | nee | middel (13+-regel, opslag); EIGENAAR |
| U5 | Klein samen: versie zichtbaar in Instellingen > App, `keepalive` op de laatste upload bij wegklikken (als die onder 64 kB past, anders een losse "dirty"-markering bij de volgende start), visit3d "andere versie: herlaad" in plaats van "cannot be shown", `vite:preloadError` herladen met een lus-beveiliging. | S | nee | nee | laag |

Eerst bouwen: **O1 + O2** (één plak: saves tussen apparaten), dan **O3** (online voelt stabiel op de telefoon), dan **U1 + U2** (updates die je ziet en een veilige deploy).
U3, U4 en O4 daarna. O5 tot en met O7 wachten op jou.

## Vragen aan de eigenaar (online en updates)

1. **Eén naam (O5)?** De openbare naam is standaard gelijk aan de inlognaam. Nadeel: anderen zien dan de helft van je inloggegevens. Advies: ja, met de knop "andere naam" erbij.
2. **Herstelcode voor gewone accounts (O6)?** Zonder e-mail is dit de enige manier om zelf weer binnen te komen. Advies: ja.
3. **Gastaccounts aan (O7)?** Dan heeft iedereen een cloud-reserve. Eerst de 13+-vraag beslissen: bij de start of pas bij de upgrade.
4. **Herladen voor updates:** alleen aanbieden (zoals nu, maar met de titel erbij), of mag een oude versie online geweigerd worden (U3)? Advies: U3 bouwen, op 0 laten en alleen gebruiken als iets echt breekt.
5. **De 3 GitHub-geheimen voor de auto-deploy:** pas na U2 (anders mist hij serverwijzigingen en maakt hij geen backup).

## C. SPEL: wat andere games minuut voor minuut leuk maakt

Alleen wat NIET al in KEUZE-14DEC, PLAN-DEPTH-14DEC of de oude RESEARCH-stukken staat. Geen gokken, geen echt geld, geen nieuw kernsysteem, geen lijstjes.
Al gedekt en daarom niet herhaald: vis die anders vecht (D3), hot spots en perfecte ruk, aquarium en records, parkour met medailles, mijn-geode, kluis en ladderhint (die bestaat al: config/mine.ts:174-178), schrijn en vallen in de crypte, deur, bal en kampvuur, stamgasten die opengaan, pronkplank.

### Wat de anderen doen (kort, met bron)

- Stardew: tijdens het binnenhalen verschijnt soms een schatkist. Houd je die ook in je balk, dan krijg je hem erbij. Spanning binnen een rustig spel. De maker zegt wel: vissen begon te moeilijk, daarom kwam er een oefenhengel. https://www.pcgamer.com/games/life-sim/a-lot-of-people-hate-it-but-i-think-its-fun-eric-barone-backs-stardew-valleys-fishing-minigame-but-does-admit-that-it-starts-too-hard (de kist zelf: wiki niet te openen, niet nagelopen)
- Stardew-mijn: elke 5 verdiepingen een lift, zodat een korte trip toch telt. https://stardewvalleywiki.com/The_Mines
- Growtopia-vissen: een verkeerde tik of bewegen kost je aas. Gewicht in lbs, en een trofee aan de muur. https://growtopiawiki.com/w/Fishing
- Travellers Rest: lastige gasten zet je zelf de deur uit. Dat is een van de dingen die de taverne levend maken. https://store.steampowered.com/app/1139980/Travellers_Rest/
- Habbo: spellen die spelers in hun eigen kamer bouwen uit meubels: Falling Furni (de laatste die terug is, ligt eruit), Battle Banzai en Freeze met timer- en tegelmeubels, Wobble Squabble. Meubels die een spel zijn, trokken het meest. https://habbox.com/all-articles/special-report-history-of-pre-made-habbo-games-e-g-freeze
- Animal Crossing: bij een vriend op bezoek zie je iets dat je zelf wilt hebben. Dat is de sterkste motor om terug te komen. https://www.gamedeveloper.com/design/the-quiet-genius-of-i-animal-crossing-new-leaf-i-
- Waarschuwing (Growtopia, Pixel Worlds): "drop games" en "trust trades" zijn de grote oplichtersval. Een drop party mag dus alleen door de eigenaar van de kamer, gratis, en nooit "geef eerst". https://www.treyexgaming.com/pixel-worlds-beginner-guide/

### De ideeën, met hoe het in onze code gaat

**G1. Schat in het water (vissen).** Tijdens het binnenhalen glinstert er soms (1 op 8) iets naast de vis. Zit het glinsterding ook 1 s in je vangvak, dan haal je er een flesje of kistje bij: aas, een zaad of een klein decorstuk, nooit munten. Waarom leuk: bij elke vangst een keuze ("ga ik ervoor?") en een verrassing. Code: shared/src/fishing.ts (step: een tweede doel in de reel-fase, het pure toeval komt van rng), config/lakeside.ts (kans, duur), shared/data/fish.json of een klein treasure-tabelletje, client ui/fishBar.ts (het glinsterding), game/lakePlay3d.ts (pop + geluid). De buit via de ledger, reden 'fish'. Maat S-M. Geen SAVE, geen server.

**G2. Ruziezoeker eruit (taverne).** Soms (hooguit eens per 15 min, nooit in het eerste uur) wordt een gast luidruchtig: hij staat op, zwaait met zijn kroes, en andere gasten kijken boos. Tik en houd hem vast: je avatar loopt hem naar de deur, de zaal juicht, en het huis krijgt cheer en renown. Laat je hem staan, dan vertrekt na een tijdje één tafel zonder te bestellen. Waarom leuk: een echt moment in de zaal waar jij handelt, in plaats van alleen schenken. Travellers Rest heeft het. Code: shared/data/guestKinds.json (soort 'rowdy'), shared/src/guests.ts (status rowdy + tijd, puur), config (kans, cooldown), houseCheer.ts (beloning), client tavern/guests3d.ts + tavernLife3d.ts (pose, boze blikken, uitleiden), npcLines.json (regels). Het rowdy-veld is optioneel in TavernState, dus geen SAVE-bump. Maat M. Geen server.

**G3. Valvloer op een gedeelde klok (speelblok).** Een nieuw speelblok: een tegel die in een vast ritme wankelt, valt en terugkomt. Leg je er een veld van neer, dan heb je een "blijf staan"-spel, of een parkourstuk dat telt. Het ritme komt uit de tijd plus de plek van de tegel (puur). Online zien bezoekers in je kamer dus precies dezelfde vallende tegels zonder dat er iets over het net gaat: de presence kent de servertijd al (presence.ts offset). Wie valt, belandt een laag lager. Waarom leuk: Habbo's Falling Furni, maar dan in je eigen kamer, samen te spelen zonder serverwerk. Code: shared/src/toyBlocks.ts (toyUse 'fall', faseVan(t, c, r)), shared/data/blocks.json (nieuw blok, rare), toyWalkLevel (gevallen = geen staanplek), client blocks/blocks3d.ts (wankel- en valanimatie), game/stickWalk3d.ts (van de tegel zakken). Maat M. Geen SAVE (alleen een nieuw blok-id), geen server.

**G4. Mijnlift elke 5 diepten.** Ben je ooit op diepte 5 geweest, dan kun je bij de ingang kiezen: "Begin bij 1" of "Begin bij 5". Waarom leuk: een korte trip naar het goede erts telt, en "nog één diepte" wordt een echte keuze in plaats van elke keer van voren af aan. Code: config/mine.ts (MINE_LIFT_EVERY 5), een optioneel veld `mineDeepest` in Player (geen bump; ontbreekt = 1), mineApi of dungeonApi (start-diepte, gecontroleerd tegen mineDeepest), client mine/ (twee knoppen op de "Enter this?"-kaart). Maat S. Geen server.

**G5. "Wat is dat?" in andermans kamer.** Houd je vinger op een meubel in een bezochte kamer (die vasthoud-kaart bestaat al, 450 ms), dan zegt de kaart naam, rang en "Waar te krijgen": kraam X, het pakket, maken in de werkplaats, de crypte, de klauw. Waarom leuk: je ziet iets moois bij een ander en weet meteen waar je het haalt. Dat is de Animal Crossing-motor, en het maakt pronken nuttig. Code: een pure functie `itemSource(typeId)` in shared/src (leest catalog, stalls, recipes, loot.json, claw-prijzen), client online/visit3d.ts + de bestaande itemkaart (game-inspect) met één regel erbij. Maat S. Geen SAVE, geen server.

### Scherper maken van wat al gepland staat (geen nieuwe plakken)

- D3 (vis vecht anders): de eerste vijf vangsten van een nieuwe speler zijn altijd makkelijk (Stardew-les: "begon te moeilijk"). Een mis met aas aan de haak kost dat aas (Growtopia). Zonder aas blijft een mis gratis.
- D7 (bal) en G3: samen zijn ze het begin van Habbo-spellen in je eigen kamer. Geen scorebord of timermeubel bouwen voordat er echt bezoekers zijn.
- Later handel en drop party: alleen de eigenaar van de kamer laat vallen, gratis, nooit een "geef eerst"-ruil. Schrijf dat nu in PLAN-TRADE, dan vergeet niemand het.

### De beste vijf om te bouwen (spel)

1. **G1 Schat in het water** (S-M): elke vangst een kleine gok met skill, geen geld.
2. **G2 Ruziezoeker eruit** (M): de taverne is het hart, en dit is een echte actie daar.
3. **G5 "Wat is dat?"** (S): goedkoop, en het maakt online pronken meteen nuttig.
4. **G4 Mijnlift** (S): de mijn krijgt een keuze, en korte trips tellen.
5. **G3 Valvloer** (M): het eerste spel dat je samen in je kamer speelt, zonder serverwerk.

Vragen aan de eigenaar (spel): G2, mag een gast "boos weglopen" als je niets doet, of alleen een beloning en nooit een straf? Advies: een kleine straf (één tafel weg), anders is het geen moment. G4: lift bij 5 alleen, of ook bij 10?
