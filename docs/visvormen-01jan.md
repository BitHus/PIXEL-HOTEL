# Vangsten op 1 januari

## Vlakke ogen, 2 januari lokaal

De geschilderde pupil lag op een hoekige uitstulping van de kop. Gemeten op de oude piek, ten opzichte van de lijn tussen de huid 4% van de vislengte ervoor en erachter, op gelijke hoogte. Alle maten zijn percentages van de vislengte.

| Vis | Vóór 1405 (c59579391) | Na 1405 en 1430 | Nu |
|---|---:|---:|---:|
| Mudfin | 5,17 | 5,56 | 1,01 |
| Pebble perch | 4,42 | 4,68 | 0,48 |
| Flint bass | 4,58 | 4,98 | 1,08 |

De bredere kop uit 1405 versterkte de bestaande bult. De aanpassing van de huidtekening in 1430 liet de bult staan. Nu strijkt `settleEye` de punten rond de iris glad, ook bij de kleinere modellen van kraam en rookrek. Grondel en grotvis houden hun eigen kopvorm. Bij tijdelijke en springende vissen volgen de gekleurde oogvlakken de driehoeken van de wang. Op `Beelden/vissen-ogen2-01jan.png` is oud de stand van 183918faa.

## Ogen en vorm, lokale hercontrole

De huid werd op de kop teruggevouwen tot over de geschilderde iris. Daardoor kon dezelfde pupil nogmaals op het voorhoofd verschijnen. De geladen vis krijgt geen extra losse ogen. De tijdelijke vis en de kleine sprong hebben een eigen paar ogen en geen huidfoto.

`eyes.json` geeft per bron de plaats van de iris op een raster van 500 bij 200 en de straal in horizontale eenheden. `round.mjs` houdt de vouwranden buiten de iris, ook op de vereenvoudigde modellen in de kraam. De grondel heeft in de brontekening een stukje van het verre oog boven de snuit. De zwaardvis had al een dubbele projectie voor het ronder maken. De grotvis kreeg twee bleke ogen. Bij Big tipper meet de test de plek van het brillenglas. De bril blijft dicht. `round.mjs` slaat Big tipper helemaal over. Controleer met `node art-src/fish-30dec/check-tipper.mjs` of het model, het ontwerpblad en beide pictogrammen bij herbouw gelijk blijven aan `claude/bundel-30dec`.

De vergelijking met c59579391 is minder groot dan de kleurverschillen doen vermoeden. Van opzij veranderden alleen Stripe pike, Glass sturgeon, Lodestone gar, Squire swordfish, Dune goby, Moss catfish en Stormwhisker van vorm. Bij 34 andere vissen veranderde alleen de diepte. Bij Bumble angelfish, Bootfish en Cask carp verschoof zelfs het verst verplaatste punt hooguit 0,75% van de lichaamslengte. Big tipper houdt zijn oorspronkelijke vorm, belichting en ogen.

Het blad `Beelden/vissen-ogen-01jan.png` vergelijkt het oorspronkelijke model met de nieuwe versie. De vijf koppen daarnaast tonen dezelfde nieuwe vis. Bij recht bovenaanzicht kan de kop de ogen aan weerszijden afdekken.

Bronnen op c59579391 zijn `shared/data/fish.json`, de modellen in `client/src/assets/models/fish` en de aanroepen in `client/src/three`. Er zijn 42 vissen en 10 voorwerpen. Er staat geen platvis in de vangstlijst.

## Waar de vis verschijnt

| Plek | Oude weergave |
|---|---|
| Meer, bos, strand, eigen water | `lakePlay3d` gebruikt `fishLeap3d`. Tijdens het gevecht springt een algemeen donker ovaal met staart. Bij de landing vliegt het eigen model naar de hand. |
| In de hand | `catchShow3d.buildFish3d` gebruikt de GLB van de soort. De vis hangt aan zijn bek of ligt boven het hoofd. De maat verandert op alle assen gelijk. Tijdens laden of bij uitval springen de zes lichaamsvormen van `fishCharms3d` in. |
| Wateroppervlak | `fishWater3d`, `fishSpots3d` en `realm/pondFish3d` tekenen platte schaduwen als aanwijzing. Zeldzame soorten aan de lijn krijgen een eigen omtrek. `realmFishJumps3d` tekent de vrije sprong met drie blokjes in twee soortkleuren. The Old One in het park heeft een eigen rond model. |
| Visboek, gevallen vis, vitrine | `fishViewer3d` gebruikt de GLB in kleur, schaduw of goud. `dropShapes` en `showcase3d` gebruiken hetzelfde model of de tijdelijke vis. |
| Aquarium | `fishShowTank3d` voegt per vis de onderdelen samen. `fishSwimMat` buigt lijf en staart tijdens zwemmen. `aquariums` verkleint de hele vis voor de kom, gewone bak, zuil, patrijspoort en lange bak. |
| Vangstwand en wandtrofee | `room/mountedFish` drukt de verborgen achterkant tegen de plank. De voorzijde houdt de verhoudingen. Het losse meubel `mounted_fish` in `chunky4` gebruikt de gestreepte snoek. |
| Plein en strand | `fishStall3d` laadt één apart bestand. In `build_fish_stall.py` zitten vereenvoudigde modellen van lantern_carp, sunspot_bream, pebble_perch, copper_trout, silver_dace, stripe_pike, northlight_char en glowgill op ijs, haken, weegschaal en in de emmer. De rookhut gebruikt de silver_dace uit datzelfde bestand. Het rookrek in `racks` gebruikt apart `small/silver_dace`. |
| Keuken en decor | `dishParts3d`, `dishModels3d`, `chopScene3d` en `panScene3d` tonen bereide vis of ingrediënten. De koppen en staarten in het aasvat (`shoreCraft`), beeldjes (`trophies`, `keepsakes`, `parkWinter3d`) en de geschilderde vis op het steigerbord (`pierBoard3d`) zijn losse decoraties. |

## Wat is aangepast

De 42 bestaande soortmodellen behouden hun eigen vinnen, staart en tekening. In `art-src/fish-30dec/round.mjs` verandert bij 41 soorten de doorsnede langs het lijf. De snoek krijgt een langere, lagere bek en een slankere romp. De aal houdt zijn bochten, de meervallen en grondel krijgen een bredere, lagere kop. De tekening volgt nu de afstanden over de huid. Beide flanken delen dezelfde aanpassingen. De belichting laat meer ronding zien.

Het visboek, de landing, de hand, de bakken, de wand en de vitrine gebruiken de aangepaste bestanden. De vis draait bij het tonen iets naar de camera. Ook het kleine model op het rookrek is aangepast. De ingebakken vissen van de kraam en de rookhut behouden hun vereenvoudigde vormen. Hun kleurcoördinaten volgen de nieuwe modellen. De sprongen gebruiken een lichte versie van de zes bestaande lichaamsvormen. Big tipper houdt ook bij de sprong en in de hand de houding uit de bundel. Schaduwen op het water blijven schaduwen.

De tien voorwerpen staan nu als eigen model in de handen en op de vitrineplank. De kaart en de pixeliconen blijven gelijk.

## Meting per soort

Geen van de 42 oude modellen is een plat vlak. Alle 42 hebben lokaal uitgerekte tekening. De breedte is de totale diepte inclusief vinnen als percentage van de lengte. De derde kolom geeft aan op hoeveel procent van het oppervlak de textuur minstens driemaal zo sterk is uitgerekt in de ene richting als in de andere. Bij de gestreepte snoek is dat ruim een kwart. De cijfers omvatten ook kleine vinnen en effen kleuren, waar vervorming minder opvalt.

Gemeten per driehoek met de verhouding tussen de grootste en kleinste singuliere waarde van de afbeelding van het vlak van de driehoek naar de uv-coördinaten in pixels van de ingebedde WebP. Gewogen naar 3D-oppervlakte en afgerond op hele procenten. De belichting vlakt het reliëf verder af doordat `evenSides` de normalen naar boven kantelt.

| Vis | Breedte (%) | Oppervlak met ≥3× rek oud (%) | Breedte nieuw (%) | ≥3× rek nieuw (%) |
|---|---:|---:|---:|---:|
| bark_chub | 30 | 26 | 33 | 0 |
| big_tipper | 41 | 22 | 41 | 22 |
| bootfish | 38 | 23 | 38 | 0 |
| bumble_angelfish | 26 | 9 | 27 | 0 |
| cask_carp | 48 | 34 | 49 | 1 |
| clover_tench | 33 | 24 | 37 | 0 |
| copper_trout | 29 | 26 | 31 | 0 |
| dragonfin | 34 | 12 | 35 | 0 |
| drizzle_darter | 19 | 28 | 21 | 0 |
| dune_goby | 38 | 14 | 42 | 1 |
| ember_shiner | 35 | 10 | 35 | 0 |
| fernback_trout | 26 | 25 | 28 | 0 |
| flint_bass | 34 | 24 | 37 | 0 |
| frostfin_char | 34 | 13 | 34 | 0 |
| glass_sturgeon | 28 | 20 | 29 | 0 |
| glowgill | 33 | 15 | 37 | 0 |
| grotto_blindfish | 54 | 22 | 60 | 2 |
| icebell_minnow | 23 | 26 | 26 | 0 |
| knightfin | 34 | 17 | 36 | 0 |
| lantern_carp | 34 | 10 | 35 | 0 |
| lodestone_gar | 28 | 19 | 30 | 0 |
| mirage_koi | 34 | 9 | 35 | 0 |
| mistveil_roach | 27 | 28 | 31 | 0 |
| moonscale_eel | 31 | 10 | 26 | 0 |
| moss_catfish | 39 | 13 | 44 | 0 |
| mudfin | 30 | 20 | 32 | 0 |
| nightsky_betta | 34 | 12 | 35 | 0 |
| northlight_char | 24 | 22 | 27 | 0 |
| old_king_barbel | 28 | 34 | 32 | 0 |
| pearl_angler | 34 | 9 | 37 | 0 |
| pebble_perch | 31 | 23 | 33 | 0 |
| pincushion_puffer | 72 | 24 | 75 | 0 |
| pond_loach | 21 | 27 | 25 | 0 |
| rainbow_wrasse | 34 | 23 | 37 | 0 |
| reed_minnow | 22 | 28 | 24 | 0 |
| sandglass_carp | 29 | 19 | 32 | 0 |
| silver_dace | 26 | 28 | 28 | 0 |
| squire_swordfish | 20 | 10 | 22 | 0 |
| stormwhisker | 39 | 11 | 43 | 0 |
| stripe_pike | 22 | 26 | 20 | 0 |
| sunspot_bream | 34 | 19 | 37 | 0 |
| veil_ghostfish | 34 | 18 | 38 | 0 |

## Andere vangsten

De tien voorwerpen zijn old_boot, driftwood, shell, glass_bottle, pearl, sunken_crown, cork_float, rusty_key, message_bottle en seaglass_heart. Ze krijgen een kaart. Ze springen niet uit het water en komen niet als vis in de hand. Alleen een rechtstreekse aanroep van de oude visbouwer, zoals bij de modelinspectie, gaf ze ten onrechte de vorm van een mudfin. De aparte Drowned Star heeft een eigen geslepen 3D-model. Een schatkist heeft een vierkante schaduw.
