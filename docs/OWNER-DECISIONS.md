# OWNER-BESLISSINGEN (30 nov 2026, 1 lijst, kort antwoord)


## 29 Dec 2026 (owner): fish can be sold, bait can be bought
- Owner: "er moet ook een manier komen om de vissen gewoon te verkopen zoals in pixelworlds" and "daar koop je bait, vis je. en dan kan je weer nieuwe bait halen en heb je winst".
- FOR FISH ONLY this replaces the 13 Dec rule "no selling of items to a trader". Every other item stays as it was: not for sale.
- The fishmonger stands by the pond in the town park. Kind and size set the price; the price shows before you sell and a sale asks once. A rare fish and your record size stay out of 'Sell all' and ask in their own words. Records in the Fish Book stay.
- A bare hook always works, so nobody needs gems to fish. The gems that used to drop with a catch moved for the most part into the sale.
- Numbers: shared/src/config/fishMarket.ts, shared/data/fishBaits.json; gate: balanceFishMarket.test.ts; table: npm run simulate.
- Rare finds (owner 29 Dec: 'af en toe krijg je zeldzame items en daar kan je dan viskleding of rods mee kopen'; a treasure 'maar 1 in de 1000 worpen'): merrow scales trade for clothes and the Merrow rod; the Drowned Star (1 in 1000 catches, whatever the gear) becomes the best rod or 600 gems, asked twice. Not bound; trade between players is not built. Data: shared/data/fishFinds.json, fishTrades.json.

## 27 Dec 2026 (owner): highest level 100, and what the high levels bring
- The highest player level is 100 (was 30). Levels 1 to 30 keep their xp; past 30 each step is 10 xp bigger than the one before, hp and skill points come once per 5 levels. No SAVE bump.
- From level 40: skip the cook, tap and cut games. NOT BUILT YET.
- Level 50: the first helper (serving). NOT BUILT YET.
- Level 60: the second helper (tap and cook). NOT BUILT YET.
- Level 100: a wearable. NOT BUILT YET.

## 24 Dec 2026: the player doll becomes variant D
Owner chose D from Desktop\Bladen\doll-keuze.png: rounded-cube head as now, slightly taller, separate arms and real boots, so clothing shows better. Still no hair, no eyebrows, never naked; clothing ids never change; every clothing piece must fit. Replaces "the dolls stay as they are".

## 23 december (eigenaar, in de chat): geen huisjes op je land
- Eigenaar: "ik wil geen huisjes op your land". Op je land staat alleen wat de speler zelf bouwt, plus de natuur.
- Keuze van de manager bij de uitwerking: het schachthuisje wordt een open mijnmond in de grond (lage rand, ladder, lantaarntje) en een stenen trap omlaag voor de crypt. De herberggevel op oudere landen wordt een laag tuinhek. Geen muren, geen dak.
- Blijft: elke weg naar binnen en terug, de beschermde stukken grond, alles wat de speler bouwde. Geen SAVE-stap.

## Aanvulling 22 december, later (manager)
- Herberglus: halen (loot, boeren, vissen, mijnen, vechten), koken op meerdere fornuizen, brouwen, rijpen in de kelder, buffet bij de bar bijvullen, eruit halen op max of eerder, verkopen aan gasten.
- Start: 1 of 2 tafels, weinig klanten. Alles verdienen, kopen, craften of upgraden. Ver genoeg = personeel inhuren, dan niet meer zelf barman/bediening.
- Poppetjes blijven klein en zoals ze zijn. Stijlbeelden staan ook in de Game-vault: Beelden/stijl-referenties.
- Wachtrij na het lopende werk: loop1 (buffet, rijpwaren, overzicht), woods1, story1 (kikker), staff1.
- Vault: 03 Ontwerp 'De herberglus', 'Spelen per onderdeel', 'Verhaal met de kikker'.


## 22 december (eigenaar, in de chat)
- Manager beslist al het ontwerp; het moet zijn als de vijf games.
- Uiterlijk: Travellers Rest, in 3D, eigen kunst. Blokken: Cubic Castles, Growtopia, Pixel Worlds.
- Herberg start met 1 tafel en stoel; speler bouwt hem zelf vol; personeel inhuren later; gezellig en persoonlijk.
- Tutorial = verhaal met de kikker; huisdier een eigen lijn.


17 dec 2026. PocketBarrel vormt een geheel. Nieuwe gebieden gebruiken dezelfde speler, camera, besturing, tas en snelbalk. Houd de gekozen kijkhoek vast. Test de heen- en terugweg vanaf de herberg via het plein met muis en aanraakscherm, inclusief draaien en de tas openen en sluiten.

BESLIST (owner, 30 nov late): "Doe bij elke vraag wat je aanraadt." Alle 30 vragen zijn dus beantwoord met de AANRADER; de owner mag later per nummer wijzigen. Het getal blijft een voorstel dat in config staat en te tunen is. Vraag 24 (echt geld) = nee, niets bouwen. Vraag 23 = pas verhandelbaar na de server.

Antwoord met het nummer + ja / nee / een getal, bv. "1 ja, 2 nee, 9 3". De manager raadt overal aan wat bij AANRADER staat.
Volgorde: wat het meeste blokkeert eerst. Alle getallen zijn voorstellen tot jij ja zegt.
Bron = het document met de volledige uitleg.

## A. TAVERNE (K1, blokkeert de grootste stap)
1. Menu-variatie (+1 gem per verkoop per extra gerecht boven 2, max +3) EN zitplek-comfort (+1 gezellig, +2 mooi), samen max 1/5 van de prijs? AANRADER: ja. Ontgrendelt: K1 slice 1 en 2. Bron: PLAN-TAVERN-DEEP vragen 1, 2, 4, 5.
2. Oude veiligheidsgrens "gasten max 85% van gasten + dungeon-geld" optrekken naar 88%? AANRADER: ja (de nieuwe 45%-regel blijft). Ontgrendelt: slice 1 en 2 zonder rode balance-test. Bron: PLAN-TAVERN-DEEP vraag 3.
3. Tavernenacht: 6 min dubbele gasten, laatste ronde, om de 20 min, GEEN extra geld? AANRADER: ja. Ontgrendelt: slice 3 (volgende vrije SAVE). Bron: PLAN-TAVERN-DEEP 6, 7; PLAN-NEXT-SLICES 1.
4. Renown: 6 rangen zonder geldprijs, gastlimiet 8 naar 9 (rang 3) en 10 (rang 5) als telefoons soepel blijven, rangcadeaus zijn echte (later verhandelbare) items? AANRADER: ja. Ontgrendelt: slice 4 (daarna 5 en 6). Bron: PLAN-TAVERN-DEEP 8, 9, 13; PLAN-NEXT-SLICES 2.
5. Opdrachtenbord: 3 verzoeken, geen deadline, +20%, dagcap in gems 20 / 50 / 70 per speler-niveau? AANRADER: ja, caps 20/50/70. Ontgrendelt: slice 5. Bron: PLAN-TAVERN-DEEP 10.
6. Weekverlangens (3 weken vooruit zichtbaar, +15% op het gewilde gerecht)? AANRADER: ja. Ontgrendelt: slice 6 (geen save). Bron: PLAN-TAVERN-DEEP 11.
7. Recepten met een vrij ingredient (5 stuks, beter ingredient = iets meer waard, geen rang nodig)? AANRADER: ja. Ontgrendelt: slice 7 (gespliceerde gewassen krijgen nut). Bron: PLAN-TAVERN-DEEP 12.

## B. BEDIENING EN MONSTERS (blokkeert het aansluiten van de nieuwe mobs)
8. Telefoon: linker zwevende stick = alleen lopen, rechterkant = alleen handelen, overal (kamers, wereld, crypt, mijn)? Tik op lege vloer loopt NIET in telefoon-liggend, WEL in staand en op PC. AANRADER: ja. Ontgrendelt: stick als standaard (voxel.html bestaat, door jou nog niet geprobeerd). Bron: PLAN-CONTROLS-MOBS 1, 2.
9. Dodge-roll (knop / Space, 250 ms veilig) en langere waarschuwingen (900 / 650 / 450 ms) met rode vloermarkering, VOOR nieuwe monsters? AANRADER: ja. Bron: PLAN-CONTROLS-MOBS 3.
10. Aanvalsknop richt op de dichtstbijzijnde vijand en HOUDEN herhaalt op het wapen-tempo (nu: 1 klap per tik)? AANRADER: ja, ja. Bron: PLAN-CONTROLS-MOBS 4.
11. Geen springknop voorlopig (stapjes van 1 blok gaan vanzelf)? AANRADER: ja, tot parkour echt gebouwd wordt. Bron: PLAN-CONTROLS-MOBS 5.
12. Monsterlijst 10 crypt + 5 mijn, eerste slice = Twin Ooze + Wickling in ronde 1 (namen en getallen mag jij wijzigen)? AANRADER: ja. Bron: PLAN-CONTROLS-MOBS 6.
13. Blokkerige karakters: variant B (aanbevolen) en de blokkerige monsters OK om aan te sluiten? Sheets in Desktop/PocketBarrel-styletest/blocky en blocky-mobs. AANRADER: ja, B. Ontgrendelt: wiring van figuur en mobs. Bron: WORKERS-RESUME STATE en NEXT 3.

## C. HUD, ICONEN, TUTORIAL (blokkeert PC-artist en coder C2)
14. Stylelock-sheet (docs/art-sheets/ui-icons-stylelock.png) goedkeuren? AANRADER: kijk en zeg ja of wat anders. Ontgrendelt: ALLE icoon-werk (Build, Worlds, gereedschap). Bron: ICON-AUDIT, WORKERS-RESUME.
15. EEN icoonfamilie voor HUD + gereedschap + alle 219 item-icoontjes (eerst een code-pass naar 2 px rand op 1 testsheet, PixelLab alleen als dat tegenvalt, ~320 generaties), of twee families? AANRADER: een familie via code-pass. Bron: ICON-AUDIT sectie 6.
16. Tutorial: stappen 1-4 verplicht maar overslaanbaar, rest vrije volgorde met vaste Gids-knop; dorstige reiziger bij stap 5-6 betaalt de eerste gems; ongeveer 100 gems cadeau in totaal? AANRADER: ja, ja, ja. Bron: PLAN-HUD-TUTORIAL-REDO sectie 6, PLAN-ONE-WORLD 8.2.
17. Details van de coder (C2): reiziger = nieuwe stap of gebeurtenis in stap 5? Startzaden voor wie 1-4 overslaat? Tellen overgeslagen stappen mee in de procentbalk (nu max 92%)? AANRADER: gebeurtenis in stap 5, ja startzaden, ja tellen mee tot 100. Bron: WORKERS-RESUME C2 QUESTIONS.

## D. EEN WERELD (PLAN-ONE-WORLD, blokkeert B4 en B5)
18. Boerderij en meer worden deel van je realm; taverne, kelder en thuis blijven kamers waar je binnenloopt (hybride)? AANRADER: ja. Bron: PLAN-ONE-WORLD 8.1.
19. Nieuw spel begint met 0 gems en lege tas; realm start 24 x 24, land kopen met gems tot 64 x 64, 8 graven, 8 bouwen? AANRADER: ja (getallen later aan te passen). Bron: PLAN-ONE-WORLD 8.2, 8.3.
20. Lava doet een beetje pijn; je herrijst thuis en verliest niets? AANRADER: ja. Bron: PLAN-ONE-WORLD 8.4.
21. Camera: vaste hoek, blokken voor je weggesneden, PC rechts-slepen draait? AANRADER: ja. Bron: PLAN-ONE-WORLD 8.5.

## E. ECONOMIE, SERVER, VEILIGHEID (blokkeert alles wat online is)
22. Basiszaden-pakket: prijs als REM (omhoog bij overvloed, omlaag bij schaarste), max 5% per week, 170 tot 340 gems? AANRADER: ja, de richting. Bron: ROADMAP K5, PLAN-3D-ECONOMY.
23. Items die je in solo-spel verdiende: later verhandelbaar of niet (saves zijn te bewerken)? AANRADER: pas verhandelbaar na de server (heruitgifte door de server), tot dan niet. Bron: ROADMAP K5, WORKERS-RESUME OWNER OPEN.
24. Veiligheidsregels (CLAUDE.md 13) herschrijven voor spelers ontmoeten: goud voor echt geld mag niet, gelimiteerde legendaries, 13+ vinkje is geen leeftijdscontrole? AANRADER: nee op echt geld, de rest later beslissen; nu niets bouwen. Bron: ROADMAP K5 SAFETY DECISIONS.
25. Midwinter Lights (start 15 dec): dunne versie (lantaarn-decor, 1 recept, 1 aandenken) of wachten tot volgend jaar? AANRADER: dunne versie, anders niets. Bron: RESEARCH-EVENTS, ROADMAP EVENTS.

## F. KLEINE GETALLEN EN NIEUWE SLICES
26. Inschenken: POUR_FULL_MS 1000 ms (was 1400) goed? AANRADER: ja. Bron: ROADMAP OB-1.
27. Gasten aan de bar (BAR_GUESTS) blijven uit (config zegt uit sinds 19 nov, CLAUDE.md zegt aan)? AANRADER: laat uit, CLAUDE.md corrigeren. Bron: PLAN-TAVERN-DEEP sectie 0.
28. Eerste speelgoedblokken: liedblok, veerkussen, bel, lantaarn, en NOOIT dobbel- of kansspel? AANRADER: ja. Ontgrendelt: blokken die iets doen. Bron: PLAN-NEXT-SLICES 3.
29. Opslagkisten in 3 maten (12 / 24 / 48 plekken) en een zadenlade (alleen zaden, 16 soorten), alleen leeg op te pakken? AANRADER: ja. Ontgrendelt: kisten en zadenladen, voor de item-aantallen groeien. Bron: PLAN-NEXT-SLICES 4.
30. Raadselbestelling: ongeveer 1 op 8 gasten, een foute keuze wordt gewoon tegen normale prijs geserveerd, goede keuze +25% fooi? AANRADER: ja. Ontgrendelt: GP2 raadselorders. Bron: PLAN-NEXT-SLICES 5.

NIET MEER OPEN (al beslist): zaden vermenigvuldigen (optie B gebouwd, jij delegeerde), gems = dagelijks geld, alles verhandelbaar.
Onduidelijk: "candy-meubelwaarden" (WORKERS-RESUME OWNER OPEN) staat nergens uitgewerkt; de manager vraagt het pas als het blokkeert.

## G. NIEUW (1 dec, open; antwoord met nummer + ja / nee / getal)
31. Tutorial: eerst binnen ongeveer 3 minuten een drankje tappen, pas daarna de zaden-splice-stappen? AANRADER: ja. Bron: RESEARCH-DEPTH 3.
32. Een uniforme stijl: wereld = vlakke paletkleuren en ronde blokken, UI/iconen = pixel met 2 px rand; iconen deels gerenderd uit onze 3D-modellen, deels getekend (0 PixelLab)? AANRADER: ja, maar je ziet eerst een testsheet van 40 iconen voor het vastzetten. Bron: RESEARCH-ART-UNIFORM.
33. Crypt ronde 2 aanzetten (3 verdiepingen, meer vijanden, mimic, boss) zodra ontwijken er is? AANRADER: ja. Bron: RESEARCH-DEPTH 2.
34. Mijn: lift naar diepte 4 en 7, en overgebleven erts maakt tavernemeubels (alleen mooi, niet te verkopen)? AANRADER: ja. Bron: RESEARCH-DEPTH 5, 6.
35. Vissen: zichtbare visschaduwen om te kiezen, elke vis vecht anders, en visgerechten op krijtbord en opdrachtenbord (wijzigt vraag 5 en 6)? AANRADER: ja, in kleine stappen. Bron: RESEARCH-DEPTH 7, 8, 12.
36. LET OP, wijzigt jouw "ja" op vraag 5: dagcap opdrachtenbord is gebouwd als 12 / 25 / 30 gems, omdat 20 / 50 / 70 de veiligheidsgrens (gastgeld max 50%) brak. AANRADER: 12 / 25 / 30 houden en na speeltests bekijken. Alternatief: opdrachten als eigen geldbron tellen, dan past 20 / 50 / 70. Nadeel nu: op level 1-2 past maar 1 root ale per dag.

## H. UIT DE BOUWVOLGORDE (1 dec, open; docs/PLAN-BUILD-ORDER.md)
37. Eerste mijnbezoek: erts binnen een paar blokken van de start, 1 xp per 10 gegraven blokken, portaal-hint vanaf het begin? AANRADER: ja (getallen in config, later bij te stellen). Bron: FIXLIST RUN 3D-4 #9.
38. Geheugen: maximaal ongeveer 32 verschillende gastlooks tegelijk in het geheugen (de oudste wordt opnieuw gebouwd als die terugkomt)? AANRADER: ja, je ziet geen verschil. Bron: RESEARCH-CODE-PERF 2.
39. Telefoon: standaard iets lagere resolutie (1,5x) en zachtere schaduw, plus een stand "Laag" zonder schaduwen? AANRADER: ja, pas na een meting op jouw S24. Bron: RESEARCH-CODE-PERF 7.
40. Licht: maximaal 4-6 echte lampen, de rest nep-gloed; dit kan de goedgekeurde warme sfeer iets veranderen? AANRADER: ja, maar eerst voor/na-screenshots naast elkaar. Bron: RESEARCH-CODE-PERF 5, RESEARCH-ART-UNIFORM 8.
41. Midwinter Lights (vraag 25 = dun): feestgerecht blijft daarna gewoon te koop voor gems (geen eventmunt), een paar gasten in feestkleding, een uit-knop; overslaan als het niet voor 8 dec klaar is? AANRADER: ja. Bron: ROADMAP EVENTS, RESEARCH-FIVE-GAPS-B 4, 5.
42. Aandenkens: een plank/muur met vaste decor-beloningen voor de eerste overwinning op elk monster, vis-mijlpalen (3/6/10/15/18 soorten) en prestatie-sterren (elke 5 sterren een stuk); geen geld, geen kracht? AANRADER: ja. Bron: RESEARCH-DEPTH 14, 15, RESEARCH-FIVE-GAPS-A 7.
43. Tapkoppen (bij de metaalwerk-vraag 34): alleen uiterlijk; meer tapruimte is een aparte getallenvraag later? AANRADER: ja, alleen uiterlijk. Bron: RESEARCH-FIVE-GAPS-B 8.
44. Dagtaken: 1 keer per dag een van de 3 ruilen voor een andere met dezelfde beloning, geen reeks? AANRADER: ja. Bron: RESEARCH-FIVE-GAPS-B 11.
45. Bewaar-markering op tasstapels: eerst laten nakijken of iets zeldzaams per ongeluk kan opgaan, alleen bouwen als dat zo is? AANRADER: ja. Bron: RESEARCH-FIVE-GAPS-A 8.
46. "Wat het voedt" als harde regel: geen nieuwe zij-activiteit zonder benoemd nut voor de taverne, en de tester meet hoeveel tijd een nieuwe speler in de taverne zit? AANRADER: ja. Bron: RESEARCH-FIVE-GAPS-B 1.
47. Geen-kansprijzen-regel in CLAUDE.md 13 zetten voor latere spelers-evenementen (vaardigheid, jury of hetzelfde cadeau voor iedereen; geen inleg)? AANRADER: ja. Bron: RESEARCH-FIVE-GAPS-B 15.
48. Bezoek (later, server): kamers standaard prive; open / deurbel / dicht; dichte kamers nooit in lijsten; bezoekers kunnen NOOIT iets uit kisten, taps, voorraad, fornuis of vaten halen, wat hun bouwrecht ook is? AANRADER: ja. Bron: RESEARCH-FIVE-GAPS-A 10, -B 14.

## I. BESLIST 1 dec avond (owner: "doe je advies" = alle AANRADERS 49-54)
49. Grijpmachine (docs/PLAN-FUN-MINIGAMES.md): een beurt kost TAVERNEMUNTJES die je verdient (nachtkaart, opdrachten, renown-rangen) + 3 gratis beurten per dag, NOOIT gems? AANRADER: ja (vaardigheid, geen gokken; vaste regel CLAUDE.md 13).
50. Grijpmachine-prijzen = alleen schattige decor (knuffels, mini-mokken, vlaggetjes, speelgoedblokken), met rang, zichtbaar voordat je speelt, geen gems of uitrusting? AANRADER: ja.
51. Daarna ook Mokkentoren en Tonnenbowlen (alleen score) als kleine spelletjes? AANRADER: ja.
52. Blokken krijgen een eigen vrije blokkenwereld (je realm, zoals /voxel.html maar opgeslagen en in het spel): op elke kant plaatsen, hoger dan 3, lopen en hoppen op blokken, een springknop; taverne en hotel blijven kamers met een deur (docs/PLAN-BLOCKS-CUBIC.md)? AANRADER: ja. LET OP: verandert de vaste regel "blokken alleen in kamers, max 3" (CLAUDE.md 5).
53. Blokken IN de taverne/hotel: houden (max 3, als decor) of weghalen zodra de realm er is? AANRADER: voorlopig houden, beslissen na B1.
54. Twee snelle verbeteringen nu al in de kamers: exacte blok-ghost (ook trappen) + betere blokgeluiden en barststadia? AANRADER: ja.

## J. BESLIST (1 dec avond, owner: "doe wat het beste is voor de hele game"): de mijn
55. Owner: "de mijn moet anders, zonder hele blokken; werkt niet goed in isometrisch". AANRADER: GROTVLOEREN: open grotkamers met losse rotsen/ertsknollen op de vloer die je kapot slaat (de oude rotsmijn-regels newMineRun bestaan nog), lage donkere randen in plaats van hoge muren, de ladder naar beneden zit onder een rots, diepte per verdieping (+ lift 3.5). Alternatief B: zijaanzicht (2D doorsnede) alleen in de mijn. Graven in blokken komt in je eigen realm (B1). BESLIST: GROTVLOEREN (A).
56-59 (uit RESEARCH-BLOCK-FEEL, 1 dec; beslist door de manager volgens "doe je advies", owner kan terugdraaien): 56 randstop automatisch bij bouwen i.p.v. sluipknop = ja; 57 blokken tussen camera en jou vervagen (B4 samen met B2) = ja; 58 realm klein starten en laten groeien (probeer 24 x 24, 16 omhoog, 8 omlaag) = ja; 59 instelling "Snel breken" (x2) op telefoon = ja.
60. Grijpmachine-prijzen verhandelbaar? Jij zei eerder "alle items verhandelbaar". Het onderzoek (RESEARCH-FUN-MINIGAMES) raadt gebonden aan, omdat een verhandelbare prijs uit een machine strenger wordt bekeken (loot box). Omdat bij ons VAARDIGHEID beslist en je met verdiende munten speelt, is verhandelbaar waarschijnlijk ok. AANRADER: voorlopig gebonden tot de server bestaat, dan opnieuw bekijken. BESLIST: gebonden voor nu.
61-63 (manager, volgens "doe je advies"): 61 legendary prijs alleen in een speciale stapel na een Book-mijlpaal = ja; 62 gasten mogen voor de show spelen (alleen cosmetisch) = ja; 63 munten max 20, verlopen niet; grijpzone per rang 0.55 / 0.45 / 0.35 / 0.28 vak, +0.05 na 2 missers (zichtbaar gemeld) = proberen.
64-66 (RESEARCH-DEEP-HABBO, beslist door de manager volgens "doe je advies"): 64 cogworks-limieten 12 stukken / 16 koppelingen per kamer, vaste woordenlijst, geen vrije tekst, nooit items of geld = ja; 65 gehoste avonden: prijs alleen een plaquette + badge = ja; 66 "staff picks"-bord alleen door een mens gekozen, pas als er een moderator is = ja (later).
67-69 (RESEARCH-DEEP-CUBIC-CASTLES, manager volgens "doe je advies"): 67 realm groeit door taverne-renown + een gem-prijs (voorstel 32 = 300, 40 = 800, 48 = 2000, 64 = 5000 gems; eerst door npm run simulate en de balanstests, cijfers mogen nog schuiven) = ja; 68 obstakels duwen maar doen nooit pijn, parkoursbanen geven alleen een trofee = ja; 69 thema-weken met bezoekerssterren en hetzelfde bedankje voor iedereen, pas als bezoek bestaat = ja.
70-72 (RESEARCH-DEEP-PIXEL-WORLDS, manager volgens "doe je advies"): 70 crypt-zegels als moeilijkheidsladder, tier 3 hooguit ~1,4x tier 0, nooit gems als toegang = ja; 71 huisdier-uitstapjes met echte ingrediënten, begrensd op ~een kwart crypte-uur, nooit verzorgklusjes = ja; 72 "Sealed Stones": een willekeurige uitkomst tegen een forge-prijs is betaald toeval en botst met CLAUDE.md 13 (alleen packs) = NEE, alleen als volledig vaste uitkomst (bijv. de steen toont vooraf wat erin zit).
73-75 (RESEARCH-DEEP-TRAVELLERS-REST, manager): 73 seizoenen per kalendermaand, alleen kleur + één seizoenstrek, niets verloopt = ja; 74 hulpjes met een grappig trekje (paar seconden trager, kost nooit geld, ontslaan gratis) = ja; 75 receptpagina's: bestaande gerechten BLIJVEN open (niets afpakken), pagina's openen alleen NIEUWE varianten = zo bouwen.
76-78 (RESEARCH-DEEP-GROWTOPIA, manager): 76 diepere zaadlijnen groeien iets langer (+15% per generatie, max x1,9) = ja; 77 compost uit keukenresten (eenmalig 25% groeivoorsprong per plant) = ja; 78 waystones en raamuitzichten alleen via doelen, nooit in een pack = ja.
79-83 (PLAN-WAVE-C vragen, manager volgens "doe je advies"): 79 pers + molen (90 gems, nieuwe gerechten betalen als andere van hun rang) en level-keuzes op 4/8/12/16/20/24 (station, receptpagina of kleding, nooit punten) = ja; 80 meezingen met een gast: 1 gem fooi + 3 renown per gast aan die tafel = ja; 81 één hulpje vanaf renown-rang 2, 2 gems per bijvulling, max ~10% van gastinkomen, nooit tappen/serveren = ja (fee via balanstest); 82 haard: 1 hout = 10 min, stoelen binnen 4 vakjes +4 comfort, weer alleen uiterlijk = ja; 83 drie kleine regelwijzigingen (bel geeft de langst wachtende gast 8 s extra geduld, één keer; gasten mogen een cogworks-stapplaat raken (alleen geluid/licht); rariteitenkast houdt 3 items buiten de tas) = ja.

## K. BESLIST 1 dec nacht (owner: "84 t/m 88 ja, doe je advies"; elk eerst als proefje achter een schakelaar, de owner kiest na het spelen)
84. BESTURING per plek: taverne = tikken op gasten en dingen (geen stick in beeld); blokkenwereld, mijn en crypte = stick + 1 grote actieknop. Jij speelt beide 10 minuten en kiest.
85. START: beginnen achter je eigen bar in een armoedige taverne (eerste biertje binnen 1 minuut); je land met blokken en zaden als beloning na de eerste avond.
86. OMVANG: eerst 3 dingen diep en soepel (taverne, je land, laten zien aan anderen); de rest van de vijf games is een voorraadlijst; hooguit 3 nieuwe systemen per maand.
87. GELD: het dagelijkse geld "munten" noemen in plaats van "gems" (zelfde getallen), goud verborgen tot ruilen bestaat, geen aparte grijpmachine-muntjes (gratis beurten per dag en per taverne-avond).
88. EEN WERELD: de taverne staat op je land (deur uit = je blokkenwereld), blokken verdwijnen uit taverne en hotel (terug in je tas), de boerderij verhuist naar je land, mijn + crypte later één afdaling.
89-91 (RESEARCH-DEEP-AUDIO-ONBOARDING, manager volgens "doe je advies"): 89 badgeplank met nieuw save-veld, alleen xp, geen gems = ja; 90 de tutorial geeft één echt meubel (stoel + kaars) bovenop de gems = ja; 91 aantal gasten stuurt het geroezemoes van de kamer = ja.
92-93 (RESEARCH-DEEP-UI, manager volgens "doe je advies"): 92 bouwmodus: een palet-balk in plaats van de hotbar (Cubic Castles-stijl), eerst als proefje = ja; 93 linkshandige spiegel-instelling = later (na de drawers).
94-96 (RESEARCH-DEEP-ART, manager volgens "doe je advies"; stijlkeuzes blijven bij de owner, dit zijn proefjes): 94 gedragen aura's en sporen als statussymbool, alleen cosmetisch, verdiend in het spel, nooit voor geld (SAVE-bump) = ja, na de deeltjes-kit; 95 langzame dag/nacht voor ramen en de realm, het tavernebinnen blijft zoals het nu is = ja; 96 Effecten Vol op PC, Licht op telefoon, nooit camerashake binnen de taverne = ja.
97-99 (RESEARCH-DEEP-EVENTS-SOCIAL, manager volgens "doe je advies"): 97 eerst alleen de solo-items EE1-EE7 bouwen; vrienden/showcase/open huis pas als er een vaste lezer van meldingen is (vraag aan de owner blijft: ben jij dat?); 98 een festival-jaarstempel mag uniek blijven zolang elk item verdienbaar blijft = ja; 99 vrienden-cadeaukaart: één vaste, niet-verhandelbare per dag, geen reeks, pas na EE12 = ja.

## L. NIEUW 2 dec (open; uit COMBO-FEASIBILITY, PLAN-WORLD-BLEND, RESEARCH-GAP-*, NEWS; antwoord met nummer + ja / nee / getal). Lijst in docs/ROADMAP.md onderaan.
100. Mood-pariteit: een balanstest dat taverne, boerderij, mijn, crypte en meer ongeveer evenveel per uur betalen? AANRADER: ja. Bron: COMBO-FEASIBILITY vraag 3.
101. Serverwerk (bezoek, ruilen) pas starten als je land en de speelgoedblokken solo goed spelen? AANRADER: ja. Bron: COMBO-FEASIBILITY vraag 5.
102. Geen PvP, geen rijdieren, geen verzorgingsmeters voor huisdieren, voorgoed? AANRADER: ja. Bron: COMBO-FEASIBILITY vraag 9.
103. Meer: de meer-trip blijft, plus een kleine vijver bij je taverne die ook vist; de meer-trip pas later weg? AANRADER: ja. Bron: PLAN-WORLD-BLEND O1.
104. Betaalde boerderij-upgrades (200 / 600) terug als de boerderij naar je land verhuist? AANRADER: ja. Bron: PLAN-WORLD-BLEND O2.
105. Binnenkant van je taverne blijft dicht voor bezoekers; zij zien je land en de voorkant? AANRADER: ja, voorlopig. Bron: PLAN-WORLD-BLEND O3.
106. Nieuw spel houdt 100 munten en de kleine starttas (bar-start), niet 0 en leeg (vervangt vraag 19)? AANRADER: ja. Bron: PLAN-WORLD-BLEND O4.
107. De tavernegevel op je land staat vast (eromheen bouwen, niet erin), later te versieren? AANRADER: ja. Bron: PLAN-WORLD-BLEND O5.
108. De hotelsuite blijft achter de suitedeur van de taverne (later "boven")? AANRADER: ja. Bron: PLAN-WORLD-BLEND O6.
109. Eén wereld pas standaard na een testerronde en jouw eigen 10 minuten? AANRADER: ja. Bron: PLAN-WORLD-BLEND O7.
110. Menubord met plekken (start 4, +1 per renown-rang, max 10 drank / 12 gerechten)? AANRADER: ja. Bron: RESEARCH-GAP-TR-CUBIC-HABBO 2.
111. Cocktailtafel (twee drankjes mengen) + kan-standaard, getallen via balanstest? AANRADER: ja. Bron: idem 7.
112. Kippenren die zelf eieren legt, ZONDER verzorgingsmeters? AANRADER: ja. Bron: idem 8.
113. Gastenbed: je hotelkamer verhuren aan reizigers (na de kleinere taverne-items)? AANRADER: ja, later. Bron: idem 11.
114. Plattegrond-schets (vrij vakjes toevoegen aan de hotelkamer, raakt vaste regel CLAUDE.md 5)? AANRADER: nee, je land dekt vrij bouwen. Bron: idem 15.
115. Rondje van de zaak ook voor bezoekers (online)? AANRADER: ja. Bron: RESEARCH-GAP-GROWTOPIA-PIXELWORLDS GX1.
116. Kermisweekend: kaartjes per weekend uit overbodige spullen, prijzen op SCORE (geen geluk)? AANRADER: ja. Bron: idem GX8.
117. Rondreizende marskramer: prijzen van zijn 3 vaste spullen (gem-afvoer, balanstest)? AANRADER: ja, getallen via simulate. Bron: idem GX10.
118. Uitdagingsuur (2 uur, schuift rond de klok, ook later nog te spelen voor de basisbeloning)? AANRADER: ja. Bron: idem GX12.
119. Haard-legende: 20 stappen vanaf een hoog level, uniek onverhandelbaar stuk? AANRADER: ja. Bron: idem GX13.
120. Vriendensteen (deelcode, starter-mok + aandenken voor beiden), pas na moderatie? AANRADER: ja. Bron: idem GX14.
121. Kamerbaas-knoppen (wegsturen 10 min, ban 1 uur / 1 dag / voorgoed, bezoekerslimiet)? AANRADER: ja. Bron: RESEARCH-DEEP-HABBO H2-1.
122. Ruilpas: pas ruilen na accountleeftijd of renown + 1 opdracht + veiligheidskaart gelezen? AANRADER: ja (getallen later). Bron: idem H2-4.
123. Waarschuwingstijden monsters: slijm 900, skelet/mimic 650, Botkoning 900 ms (NEWS 1 dec)? AANRADER: ja. Bron: NEWS Q9-Q11.
124. Volle blokken blijven beklimbaar zonder trap? AANRADER: ja. Bron: NEWS STYLE slice 7.
Nog open van eerder: 31-48 (deel G en H; 31, 37, 38 zijn intussen gebouwd zoals aangeraden), 84 en 85 (kies na het spelen), 97 (wie leest meldingen).

## L2 (2 Dec, owner): "what you said is all correct"
Accepted the manager's opinion: no big walkable map; small hub first (tavern front W2, Travel map H1, Grand Hotel lobby offline with Townsfolk H2-H3), live lobby only after the server owns items + testers; measure phone performance before bigger steps. The detailed OV1-OV9 / O1-O7 questions keep their recommended answers (YES) unless the owner says otherwise.

## L3 (3 Dec, owner): CASTLE SQUARE MARKET
"Uiteindelijk is het beter om alleen een shop voor bepaalde dingen te hebben, en een npc die zaden verkoopt in een marktje. We moeten uiteindelijk een kasteelplein hebben waar allemaal kraampjes staan, zoals Pixel Worlds en Travellers Rest dat doen."
Addition (same day): the shop in the menu then holds only packs (or a few other special things); everything else is sold at the stalls.
Decision: the hub becomes a CASTLE SQUARE with market STALLS run by NPC sellers (seeds, furniture, cloth, tools ...) instead of one big catalog for everything; a shop only for some things. Patterns only (Pixel Worlds shops/NPC stalls, Travellers Rest market), original names and art. Plan: docs/PLAN-CASTLE-SQUARE.md (designer); it fits PLAN-OVERWORLD's small hub (the square is the hub, the Grand Hotel stands on it).
Added 3 Dec (owner): "Dan is de shop minder vol. Bijvoorbeeld alleen packs of andere dingen." Decision: the in-menu Shop keeps only packs (+ a Find-it search, later the gold rows); everything else is bought at the stalls. Open questions CQ1-CQ5 (advice yes / yes / yes / later / yes): PLAN-CASTLE-SQUARE 6.

## L4 (3 Dec, owner): LIMITED EVENT ITEMS, TRADEABLE
Quote: "Er mogen wel limited events zijn die je kan ruilen. Zo is het juist leuk om te verzamelen."
Decision: events MAY have LIMITED pieces (only during that event, not repeated) and they are TRADEABLE between players (once the server owns items, like all items, 30 Nov). This replaces the research advice "missed is never lost / Back Room / untradeable event pieces" (RESEARCH-EVENTS-3DEC.md rule 2, EV3-11): the Back Room then only offers the NON-limited part of an old event.
Boundary that stays (CLAUDE.md 13, unchanged): limited pieces are EARNED IN PLAY (event quests, crafting, drops); never a limited pack, sale or gem/money offer, no countdown that pushes buying. Until trading is live, limited pieces simply stay in the bag. Each limited piece shows its event and year (e.g. "Midwinter Lights 2026") in the Book.

## L5 (3 Dec, owner): MIDWINTER LIGHTS YES
Quote: "Ja midwinter lights is leuk."
Decision: EV3-1 Midwinter Lights runs 15 Dec 2026 - 5 Jan 2027 (docs/RESEARCH-EVENTS-3DEC.md), with the season look ST3-1 + ST3-2 (snow on top faces, lantern light, outside only; indoor light rig untouched). Per L4 it has a few LIMITED pieces (earned in play only, marked "Midwinter Lights 2026", tradeable once trading is live). Behind a kill switch; the square part only if CS1 has landed.

## L6 (3 Dec, owner delegated: "Kies jij maar bij die vragen"), manager's picks
- Giant tree crown: GREEN (deep green like the other crowns, a few warm highlights); gold stays free for rare/special things later.
- Lava pit by the realm door: a SAFE ZONE of 12 cells around the realm door/spawn: no lava there in gen 1 (move/fill the pit) and gen 2 (already only at the far vent).
- Jump / Punch buttons: stay where they are (HUD owner rules: no layout change); the roof fade already cleared the view at spawn. Revisit only if a tester finds a real blocked tap.
- Midwinter numbers (snow 0.72, 5 serves, 1 bough per tree, cider 10 min / 5 mugs): keep as built; tune after the tester.

L7 (owner 3 Dec): "No limits on buying things": the CS3 stall day cap is OFF (SQUARE_DAY_CAP_ENABLED false); the Catalog has none either. I2d (owner 3 Dec): the guide card stays open until the first pour.

## L8 (3 Dec, owner): NO MULTI-BLOCK TOOLS
Decision: tools hit ONE block. Better tools need fewer hits, never a wider area. SWEEP_ENABLED and HOE_ENABLED are false (shared/src/config/sweep.ts); the wide hoe is retired.

## L9 (3 Dec, owner): EVENT TICKETS ARE A BAG ITEM
Decision: an event ticket is a plain item in the bag: no wallet, no visible earn cap. The limit is the event shop's stock + price, a hidden kill switch and a gate test.

## L10 (3 Dec, owner): BUYING MOVES TO A CASTLE SQUARE
Decision: NPC stalls on a castle square (docs/PLAN-CASTLE-SQUARE.md), behind a flag that is off (?square=1 to try). Builds on L3.

## L11 (3 Dec, owner): QUILL LETTERS NEVER EARLY
Decision: Quill update letters never arrive before their date.

## L12 (3 Dec, owner): TAVERN DEPTH BATCH EXISTS
Built (NOTES sections HOUSE CHEER + PACKED HOUSE, AISLE CHECK, BOOK COUNTS + FIELD NOTES, TAVERN CALENDAR WALL): house cheer, packed house, aisle check, Book counts, tavern calendar. Display/advice only, no new money faucet, no SAVE bump.

## L13 (3 Dec late, owner): THE SQUARE IS ON, FOR EVERY SAVE, AND BECOMES A BIG TOWN
- The castle square is the default start (CASTLE_SQUARE_ENABLED true); existing saves open on it too (once per page load; ?square=0 turns it off; ?start=bar keeps the bar).
- It grows into a BIG TOWN MAP like the Travellers Rest town hub (fountain plaza, streets, houses, south wall, a parchment town map with building pins). The Worlds Travel map (circles/pins) stays for when you are inside a room, house or the tavern. Patterns only, original art. Plan: docs/PLAN-TOWN-MAP.md (worker writing it).

## L14 (3 Dec late, owner): A CARNIVAL GROUNDS NEXT TO THE TOWN, OPEN AT SET TIMES (later)
- The minigames (darts, claw, bests board, cellar rats style rounds, pastimes) eventually live at a carnival / fair place just outside the town, reached from a town exit, open only at certain times (for example evenings and weekends, by the shared day clock, same for everyone).
- Guardrails (CLAUDE.md 13, 9): opening hours are a place feature, never a timed or limited SALE or offer; no real money; no new gem or gold faucet (tickets/tokens only as the claw already does); closed = the gate shows when it opens. Plan after the big town map: docs/PLAN-TOWN-MAP.md gets a CARNIVAL exit.
- L14b (owner, same day): CARNIVAL TICKETS. Playing a carnival game costs a CARNIVAL TICKET, a plain bag item (like the event ticket, L9: no wallet, tradeable later). Tickets are EARNED BY QUESTS (and the board/errands), so the games never hand out rewards on their own; the games give fun, bests and cosmetic prizes only, no gems or gold. The hidden limit = quest supply + a kill switch + a gate test (same pattern as event tickets).
- L14c (owner, same day, PROPOSAL until answered): a carnival ticket game can give a RANDOM PRIZE: gems, furniture, clothes, or a very rare small PET that follows you. This changes L14b (no gem prizes) and touches CLAUDE.md 13 (the one random thing is a pack) and the claw rule (never gems). Manager's advice: allow it under the PACK FAIRNESS RULES: odds shown before you play, a ticket is earned in play (quests), never bought with money, duplicates become spares, no timers or limited offers; prizes pay from a table (rank first, then item, like packs); GEMS only as small amounts (a few gems, tuned by caveSim/balanceFaucets so the ticket supply from quests keeps the total under the gem-income gates); the follower pet is legendary-rank, one of a few original tiny companions, cosmetic only (follows, no stats), from a pure prize table in shared/src/carnivalPrizes.ts. Needs the owner's yes before it is built.
- L14d (owner answers 3 Dec late): THE HEART is running the tavern; carnival open every evening 18:00-23:00 + all weekend; the rare follower pet is tradeable like all items. L14c random prizes (small gems, furniture, clothes, rare tiny pet) are the owner's wish, built under the pack fairness rules above. Whole picture: docs/PLAN-WHOLE-GAME.md.

## L15 (3 Dec late, owner): AN APP, FROM THE SITE FIRST, LATER THE PLAY STORE
- Eventually an installable app. Order: (1) the site as an installable PWA (manifest, icons, service worker for the shell, offline-friendly, add-to-home-screen prompt in Settings), (2) later Google Play via a Trusted Web Activity wrapper of the same site (Bubblewrap; Capacitor only if native features are needed), so there is ONE codebase. Windows app stays later (CLAUDE.md 2).
- Play Store needs: privacy policy page, data-safety form (accounts: username + password only, no email), age rating (13+, CLAUDE.md 13), no real-money purchases (matches the rules), a signing key held by the owner, a 512 px icon + feature graphic. Owner does the Play Console account (one-time fee) and key; workers prepare everything else.
- L15b (owner, same day): STEAM too, one day, but only WHEN THE GAME IS COMPLETE. Not before. Likely route: the same web build wrapped as a Windows/desktop app (Electron or Tauri; CLAUDE.md 2 already says Windows app later) plus the Steamworks account, store page, trailer and achievements. Nothing to build now; do not let it steer current work.

## L16 (4 Dec, owner, phone): THE TOWN NEEDS DISTRICTS AND SPACE
- Some parts need more room. The MARKET is its own district, separate from the rest of the town (own plaza, stalls in clear rows with wide lanes). Lively but also CLEAR and SPACIOUS (not crowded). Plan: docs/PLAN-TOWN-DISTRICTS.md (designer worker), build after the three town polish workers (roofs, outskirts, night life) are merged.
- L16 references (owner 4 Dec, again sent as pictures; patterns only, never copy): docs/owner-shots/4dec-ref-street-wall.jpg (a street along a battlement wall: wide lanes, laundry line between houses, stacked goods and a barrel at the house front, plain readable cobbles, room around each building) and docs/owner-shots/4dec-ref-town-map.jpg (the parchment town map: streets and districts, shop pins with a trade icon on a small stall, a fountain plaza in the middle, an exit arrow at each gate, a red 'you are here' ring). Use them for district spacing and for the town map panel.

## L17 (4 Dec, owner): THE FARM IS NEGLECTED
- "The FARM part of the game is also very neglected, that must be in the docs too." Audit + plan: docs/PLAN-FARM-REVIVAL-4DEC.md, ROADMAP FARM REVIVAL FV. Open questions FV-Q1..Q7 (recommended YES each): one farm on the land; watering optional + rain waters; crop quality pays in dishes / renown, never gems; giant pumpkin + sunmelon; grains + town mill; one crop per season, greenhouse later; own crop cap.

## OWNER ANSWERS 4 DEC 2026 (evening, to the manager's list of 33 questions; recommendations accepted unless noted)
- ACCEPTED as recommended: online D1-D5, trade worlds Q1-Q11 (incl. the tavern is NOT a trade place), events EF-Q1-Q6 (Lantern Hearts replaces Two Mug Week; surplus-for-tickets NOT NOW), crypt NW-Q1, Q3, Q4, Q5, starter seeds, claw stays as built (tune after owner play), workers may build everything recommended without asking again, SQ-Q1 / SQ-Q2 as recommended.
- CHANGED: NW-Q2 co-op runs start with 2 players (not 3), a starting game.
- WATERING (Q3): owner unsure it is fun; keep it light and optional, shaped as a WATERING CAN item/tool (a gieter) with a nice splash, not a chore; small numbers, no penalty for not watering.

## L18 (7 Dec, owner): TODAY'S CRYPT YES (RT-Q1, docs/RESEARCH-RETURN-D2D7-7DEC.md RT2)
- One DAILY crypt run per UTC day besides the random run: the same seed for every player, ONE twist shown at the door; the first clear of the day gives a CRYPT SHARD toward fixed crypt decor; missing a day loses nothing (no streaks, nothing expires); no gems and no gold as the reward. It REPLACES the 2-hour Challenge Hour (ROADMAP 3.32 / Q118: dropped, never built).
- Built 7 Dec (coder): shared/src/dungeon/dailyTwists.ts + dailyRun.ts, data shared/data/dailyTwists.json (4 twists), config/dailyCrypt.ts (kill switch DAILY_CRYPT_ENABLED). OWNER OPEN: shards per clear (1), the ladder prices (Shard lantern 3, Shard reliquary 7, Shard obelisk 14), the twist list.

## L19 (7 Dec, owner "ja"): EVERYTHING IS AN ITEM + LEGENDARY BLOCKS
- Build docs/PLAN-EVERYTHING-ITEM.md with ALL SIX recommendations: every clothing piece is an item (bound underclothes, nobody loses anything); deed hats tradeable, trophies and claw prizes bound; gear becomes bag items; floor and wall styles become a pattern scroll (tradeable until used); new clothes in outfit sets with a rank outline rule + back / hand / face / shoes slots; pack odds: hair and tunic out, Common 80 / 20, Rare 70 / 25 / 5.
- Add one or two LEGENDARY BLOCKS (today the pack's ultra rare is always the cinder block and no legendary block exists). Odds and sources for them: propose before shipping.
- Start after the usage reset. CLAUDE.md sections 5, 8, 9, 10c change as each slice is built (plan section 8).

Also asked of the manager on 7 Dec (all in ROADMAP "AFTER THE RESET"): water looks, tutorial redo, Grand Hotel more attention, rare things must look rare, block seeds as varied single seeds, food and block seeds apart.
STILL OPEN (not answered): Lake and Woods becomes the town park (L2e), with the shared big catch event. -> answered 8 Dec, L20.

## L20 (8 Dec, owner): GIFTS, BIG CATCH IN A PARK, WATCHING THE SQUARE
- GIFTS like Habbo: YES, but a gift goes to the OTHER PLAYER (they receive it); the giver can NEVER place it in their room (anti-trolling). Proposed limits stand: common things only, never coins or gold, 1 per day, the receiver can switch gifts off. The receiver decides whether to open, keep or place it.
- BIG CATCH shared fishing + the lake moves into a TOWN PARK next to the square (L2e): YES; everyone who took part gets the same keepsake.
- A player without an account may SEE the others on the square (read-only: no name, no chat, invisible): YES.

## L21 (13 Dec, owner): NO PRICE SETTING, AND THE TUTORIAL TEACHES TURNING
- Price setting goes ENTIRELY (10 Dec "no set prices yet", 13 Dec "no, that must go completely"): no price buttons or price editing anywhere (the Menu panel shows the price as information), no GameAPI path that changes a price (setMenuEntry takes on/off only), every sale at the default price (the baseValue); saves with custom prices sell at the default (the stored field is ignored, no SAVE bump). The guide's prices step, the dear / cheap menu remarks and the old guide's "set prices" text are gone. Choosing WHAT is on the menu stays.
- The first seconds teach BOTH tap to walk AND turning the view: a guide step right after the walk (phone: twist with two fingers; PC: right-drag or Z / C), ticked by a real turn of about 30 degrees, never blocking (it gives way when a guest waits, away from the tavern, or after 20 s); existing runs past the walk never see it.

## L22 (22 Dec, owner): RULES CLEANUP, PUBLISHING, BLENDER
- Owner "ja doe al die dingen voor 5.6": short and current CLAUDE.md, role files on opus, and everywhere the same rule: push and deploy only after the owner's yes, once per bundle.
- Owner: Blender (headless scripts) is approved by default, no need to ask.
- Owner "kies zelf bij deze vragen". The five below are the MANAGER'S CHOICE on his request; he may change them:
  1. 3D colours: Endesga 32 stays the base palette; in-between shades are allowed for 3D materials and light. Pixel icons stay strict.
  2. Indoor lighting: the approved look stays the reference; small changes are allowed with a before / after sheet.
  3. The money word on screen is "gems". Remaining "coins" texts: ROADMAP R21-WORD-1.
  4. Blender headless belongs to the art tools (see above).
  5. SAVE and GameAPI changes: allowed without asking when there is a tested migration and nothing can be lost, always reported. Ask first when saves could be lost or the live server is affected in a risky way. Deploying still needs the owner's yes.

## L23 (29 Dec, owner): LOOKS, FISH SALES, THE BIG TOWN, WORKING
- NO flat text signboards: remove them and show places by shape and props.
- ICONS: the old pixel icon style is "perfect". Never a 3D render as an icon; icons must be clearly distinct.
- FISH MAY BE SOLD to the fishmonger (fish only; replaces "no selling to a trader" for fish), with a bait loop and rare finds. CLAUDE.md section 9 still has the old line.
- Fishing rods on icons: long, straight, sturdy, the same pole across tiers.
- Castle, square and market become ONE big roomy map like the woods (Travellers Rest), walking out of the castle and a part outside the walls included. The current models are beautiful and stay; the problem is that it feels cramped, like rooms. Show the design before building.
- Approved: the castle proposal, the hotel proposal, all three bone walls, the polished crypt floor. Rejected: the vendor coin-pouch icon and the first fish stall; fish on the stall must be our own fish.
- Meshy may be spent down to 500, on the most important things. Codex always has 4 tasks, web research too (all aspects of the five games, Pixel Worlds fishing clothes).
- The manager manages the whole project; finished work is collected into one big bundle and shipped when finished and checked.
