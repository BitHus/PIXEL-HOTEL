# RESEARCH: HOW WE MODEL 3D ANIMALS, STATUES AND PROPS (researcher, 4 Dec 2026)

Owner 4 Dec: "many 3D models (cat, statues, animals, props) look bad". This study says WHY, what small-prop / cute-critter games and
low-poly artists do instead, compares four pipelines for us, and picks ONE pipeline per asset class, with a model brief template, a
review checklist and a first pilot (the cat and the fountain statue). Research only: no code changed.
Rules that still hold: original art only (CLAUDE.md 1, 13), Endesga 32 ramps (STYLE-GUIDE-FIVE R4), no world outline (R2), rounded (R8),
matte (R10), chunky (ART-FURNITURE-3D CH1-CH8), phone budget about 90k triangles per view, Blender headless OK (memory blender-headless-ok),
art generation only through Aseprite + PixelLab unless the owner asks (CLAUDE.md 14).
Scale used below: 1 unit = 1 cell; the doll is 1.36 units tall and about 12 % of a 780 px phone screen, so on a phone
**1 unit is about 65-70 CSS px** (0.03 unit = 2 px, 0.006 unit = under half a pixel).

## 1. WHAT IS WRONG TODAY (read from the code)

| Model | File | What the code does | Why it reads badly |
|---|---|---|---|
| Cat | client/src/three/cat/catModel.ts | ~30 separate meshes: a long box torso 0.26 x 0.2 x 0.44, a head box 0.25 wide, 4-sided cone ears, box legs, box tail, whiskers 0.09 x 0.006, ink box eyes 0.04, icosahedron (detail 1) haunches | REALISTIC proportions (body twice the head) where cute needs the reverse; PARTS FLOAT (box meets box, seams and gaps: the same "balls and squares, not even connected" complaint the owner made about the old avatar); FACETED pieces (4-sided cones, ico balls) next to soft boxes; sub-pixel whiskers and eye glints (CH1/CH6 broken); one flat tone per part, no form shading; ~30 draw calls for one animal |
| Fountain brewer statue | client/src/three/square/squareWorld3d.ts fountain() | stacked 6-sided cylinders (coat, chest, head), a rotated box arm, a 6-sided hat cone, a cloak cylinder squashed in z | a "robot of tubes": no head/body hierarchy, 6-sided facets on a piece seen big, arms are sticks glued on, oak/tan "bronze" reads as WOOD, no darker crevices so it reads as one flat lump against the sky |
| Crypt statue | client/src/three/crypt/cryptModels.ts case 'statue' | a box + a ball + a rod | not a figure at all: a post with a ball |
| Town dog, pigeons, bench cat | client/src/three/square/townCritters3d.ts | instanced hard unit boxes (body, head, tail) | sharp cubes next to rounded dolls; animal proportions not pushed; no eyes |
| Realm rabbits, frogs, birds, crabs | realm/realmCritters3d.ts + critterPlan.ts CRITTER_MODELS (boxBatch) | instanced hard boxes, <= 672 tris for all | same as above; fine for budget, weak for charm |
| Mobs (slimes, mites, bones) | mobs/mobKit.ts | chamfered parts, merged per joint, vertex colours, big eyes | the BEST we have: one look, few draw calls. Proof that "kit + bake + vertex colours" works; still disconnected parts |
| Furniture | models/chunky*.ts | rounded boxes, CH1-CH8 rules, rounds 1-5 | mostly fine now (rule-driven rounds fixed it); weak spots are organic parts (plush, carvings, trophies) |

Root causes, in order of damage:
1. **No shape language / wrong proportions.** Parts are placed by numbers, not designed from a silhouette; animals use real-world proportions.
2. **Disconnected parts.** Primitives touch or float; at phone size the seams read as "a pile of blocks", not one creature.
3. **Mixed faceting.** 4- and 6-sided cones/cylinders and detail-1 icosahedra next to smooth rounded boxes (R8 says no faceted balls).
4. **Sub-pixel detail** (whiskers, glints, thin rods) that disappears or flickers on a phone.
5. **Flat form.** One flat palette tone per part, no baked occlusion or gradient: rounded forms read flat under the soft tavern light.
6. **No review step for creatures.** Furniture has CH1-CH8 + before/after sheets; animals and statues had none.

## 2. WHAT WORKS ELSEWHERE (patterns, not assets)
Sources: low-poly character and animal guides (80.lv "The soul of low poly characters"; Polycount silhouette threads; J. S. Abbott low-poly animal
guide; Packt "Low Poly 3D Modeling in Blender" animal chapter), cube-pet packs (Kenney Cube Pets CC0, other "cube pets" / "voxel chibi pets" packs,
studied for proportions only), three.js toon / vertex-colour / outline threads. Cubic Castles pages could not be fetched (see RESEARCH-DEEP-CUBIC-CASTLES);
its pets (Doogs, Meemews, Ramms, Hoppers) are known only from snippets, so its pet look is [memory]: one block-like body, a big head, stub legs.

### 2.1 Shape language and silhouette
- **Silhouette first:** model against black-on-white until the outline alone says "cat", "brewer", "rabbit". Every polygon that does not change
  the outline or the face is a candidate to cut (Polycount, 80.lv).
- **Big forms before details:** head mass, body mass, limb placement; ears, tail, muzzle are SECONDARY, eyes TERTIARY.
- **One readable gesture per pose:** ear tilt, tail arc, raised mug. A statue's raised arm must stand clear of the body (air between arm and head).
- **Shape families:** soft/cute = circles and rounded squares; heavy/strong = squares; danger = triangles (mobs only).

### 2.2 Proportions (cube-pet / chibi rules, translated to our doll)
- HEAD = 45-55 % of the creature's total height and AT LEAST as wide as the body (our doll's head is already 37 % and wider than the torso).
- Body a short rounded box or bean, length <= 1.3 x the head width (a cat is NOT long).
- Legs stubby: 15-25 % of height, thick (>= 0.6 x the head-eye spacing), no knees; feet a little wider than the leg.
- Tail and ears oversized and simple: one fat curve or a rounded wedge, never thin.
- EYES: big, low on the face, wide apart (about 0.18-0.25 x head width each), ink with ONE white highlight dot of at least 0.025 units, placed
  top-left (our key light). Eyes + cheeks sell the expression (chibi guides). Nose / mouth optional, as a colour patch, not geometry.
- Statues follow the PEOPLE proportions (doll R9, three-head), pushed: bigger hat, bigger held object, wider base, so the statue reads as
  "one of our townsfolk, cast in bronze", not a realistic figure.

### 2.3 Rounded, connected, low-poly
- Rounded boxes / capsules with 2 segments, smooth normals, ONE consistent style per object (all soft, never soft + faceted).
- Connected skin: artists merge parts (boolean / remesh) so creatures are one surface; cheap games keep parts separate but OVERLAP them
  deeply (a head sunk 20-30 % into the body) so no seam or gap is ever visible.
- Hero curves at 10-16 sides; 6-sided only for far background pieces.

### 2.4 Colour, gradient, occlusion
- 2-3 tones per material from one ramp (CH3) plus ONE accent; a lighter belly / muzzle patch is the classic cute read.
- **Vertex colours instead of textures** for flat-colour styles: no UVs, one shared material, near-finished look (80.lv).
- **Baked AO into vertex colours** (or a simple height gradient: bottom 15-25 % one ramp step darker, top lighter) gives rounded forms volume
  under soft light at zero runtime cost. Three.js cannot bake at runtime; bake offline (Blender Cycles bake to a colour attribute) or compute a
  cheap per-vertex gradient / "cavity" term in code (mobKit-style bake step).
- Matte is right for animals (R10); statues may get a bronze ramp (oak -> gold highlights, forest/green verdigris in the AO crevices) at
  roughness ~0.6, metal 0.3.

### 2.5 Shading and outline
- MeshToonMaterial with a 3-step gradient is cheap and phone-friendly, but it would make creatures a different family from our MeshStandard
  furniture and the approved tavern light: NOT for us. Keep MeshStandard (R10) + baked vertex AO.
- Inverted-hull outlines: only as a signal (R2, mobKit HULL). Pets are ACTORS: they get the people fresnel rim (people/blocky/rim.ts) so they
  lift off the floor like the dolls.

### 2.6 Budget tricks
- One shared material with vertexColors per creature (or per layer: lit / glow), parts merged PER MOVING JOINT (mobKit pattern): a cat = about
  6-7 draw calls instead of ~30.
- Many copies (pigeons, rabbits, statues on a street): InstancedMesh of ONE merged geometry per kind with instance colour; poses by matrices.
- Decimate to the budget AFTER the shape is right; never model low to start with (you get boxes).

## 3. THE FOUR PIPELINES FOR US

| | (a) Hand-coded Three.js kit | (b) Blender headless scripts -> .glb | (c) Voxel (MagicaVoxel-style) -> greedy mesh | (d) AI 3D generators (Meshy, Tripo, Rodin...) |
|---|---|---|---|---|
| How | rb / sph / cyX / ex helpers (kit.ts, chunky*.ts, mobKit.ts), built at runtime | Python in art-src/blender/, primitives -> join -> voxel remesh -> smooth -> decimate -> colour regions -> bake AO to vertex colour -> named parts -> glb (proven: build_body.py -> body.glb, loaded in people/body3d.ts) | voxel grid authored in a GUI (MagicaVoxel) or as text in code -> VOXLoader / vox-to-gltf / own greedy mesher | text or image prompt -> dense textured mesh |
| Connected organic shapes | NO (parts only) | YES (one manifold skin, soft joins) | stair-stepped, no curves | yes, but messy topology |
| Matches our rounded doll + furniture look | yes for hard props | yes (same soft family as the body.glb) | NO: sharp cubes break R8; only the BLOCK family is cubic, and that bevel lives in the texture | style drifts per generation; would need heavy cleanup |
| Agent-friendly (no human GUI) | yes | yes (headless, reproducible, checked-in scripts) | voxel GUI needs a human; text grids are slow and coarse | needs a web account, credits, a human pick |
| Tris control | exact, counted in tests | decimate to a target number; count in a test after load | greedy meshing is low for boxes, high for round shapes | 10k-100k raw; retopo needed |
| Iteration | instant (dev gallery three-models.html) | ~10-30 s per run, then a sheet | slow | slow, random |
| Licence / original rule | ours | ours | ours (CC0 packs exist but we never use bought assets) | paid tier needed for commercial use (free tiers are public / non-commercial at Tripo, unclear at Meshy, watermarked at Rodin); training data unknown -> risk of look-alikes vs the original-only rule; also CLAUDE.md 14 allows no other art generation unless the owner asks |
| Verdict | KEEP for furniture, hard props, pedestals, instanced far critters | NEW PRIMARY for animals, pets, statues, any organic hero piece | NO as a pipeline; only an option for a future "block trophy" item family | NO (owner question if ever wanted; at most concept reference, and PixelLab already covers 2D concept) |

## 4. RECOMMENDATION: ONE PRIMARY PIPELINE PER ASSET CLASS

| Asset class | Primary pipeline | Budget (tris / draw calls) | Notes |
|---|---|---|---|
| ANIMALS + PETS (cat, dog, future pets, near critters) | (b) Blender "soft-skin" script -> glb with named rigid parts, one vertex-colour material | hero pet <= 1,200 / <= 7; small near critter <= 400 | parts named for the existing pose code (catPose drives groups; no skinning needed); fresnel rim like the dolls |
| FAR / MANY CRITTERS (town pigeons, realm rabbits, birds, frogs, crabs) | (b) one tiny merged glb per kind (<= 150 tris), drawn by the existing InstancedMesh / boxBatch | caps of LW6 / squareTris unchanged | swaps hard unit boxes for one soft chibi mesh per kind; poses stay matrix maths |
| STATUES + organic decor (fountain brewer, crypt guardian, trophies, carved pieces) | (b) Blender script -> ONE static mesh, stone or bronze ramp + baked AO in the vertex colours | hero statue <= 900 in the town (budget is full), <= 1,500 indoor/crypt / 1 call | pedestal and basin stay (a) code; statue proportions = our doll, pushed |
| FURNITURE + hard props | (a) the chunky kit (CH1-CH8), plus: merge per piece into one vertex-colour geometry, a cheap height gradient, no faceted hero parts | CH8 unchanged | organic sub-parts (plush toys, carved heads, mounted fish) may come from (b) glb parts |
| CHARACTERS (dolls, NPCs, guests) | UNCHANGED: blocky doll code kit (people/blocky), body.glb path stays the 4.10 option | as today | owner picked simple doll figures; the soft-skin kit shares its look so pets sit right next to them |
| MOBS | (a) mobKit (already baked, vertex coloured) | as today | later: borrow the vertex AO step |

### 4.1 Pipeline (b) checklist: the "soft-skin" Blender kit
Script: art-src/blender/softkit.py (shared helpers, from build_body.py) + one build_<id>.py per model; output client/src/assets/models/<id>.glb.
1. Coordinates in THREE units (y up, +z front, feet at y 0), helper bl() as in build_body.py; one shared `rbox / ball / capsule / wedge` set.
2. Block out the SILHOUETTE with 5-12 primitives; overlap joins by 20-30 % (head into body), never touch-only.
3. Per moving part (body+head, head, each leg, tail, ...) a separate object; static models = one object.
4. Voxel remesh (voxel 0.008-0.012) -> Smooth (2-4 iterations) -> Decimate (collapse) to the triangle target.
5. Colour regions: assign each source primitive a palette name BEFORE the remesh and transfer to the remeshed skin (Data Transfer, nearest face),
   or paint by simple volumes (belly = below y, muzzle = inside a box). Only Endesga 32 hexes from shared/src/palette.ts (export them to JSON once).
6. AO: Cycles bake type AO, target colour attribute (CPU, 32-64 samples), multiply into the region colour, clamp so the darkest result stays
   >= one ramp step below the base (no black, CH4). Statues: AO crevices also blend toward the verdigris / moss tone.
7. Eyes as their own small object ('eyes' node; ink + white highlight dot >= 0.025) so blink = scale y, exactly like today.
8. Export glb: +Y up, COLOR_0 vertex colours, no textures, no materials beyond one, apply modifiers, names kept; size target < 60 kB.
9. In three: load with the existing GLTFLoader path (core/boot.ts), swap materials for ONE shared MeshStandardMaterial({vertexColors, roughness
   0.85}) (bronze: 0.6 / metal 0.3), castShadow on the body only.
10. A vitest that loads the glb (node) and checks: triangle count <= budget, required node names present, bbox height within +-5 % of the brief.

### 4.2 Pipeline (a) upgrades (furniture, pedestals, far props)
- No faceted hero parts: cylinders >= 10 sides and icosahedra detail >= 2 (or `sph`) on anything a player sees near; 6-sided only far away.
- Merge each piece's meshes into one geometry with vertex colours per material tone (mobKit bake()), so a piece is 1-2 draw calls.
- Cheap gradient in the merge step: vertices in the bottom 20 % of the piece one ramp step darker (fake contact AO).
- Nothing under 0.03 units (2 px on a phone) except glow dots.

## 5. TEMPLATE: MODEL BRIEF (fill in before any model is built; paste in the task)
```
MODEL BRIEF: <id>  (class: pet | critter | statue | furniture | prop)
Where seen: <room / town / realm>, typical camera distance, phone size in px (height x width at default zoom)
Job in the game: <what the player does with it / why it exists>
ONE-LINE READ: "<a fat ginger cat loafing>"  (what the silhouette alone must say)
Gesture / pose: <tail curl up, ears forward>    Mood: <cosy, sleepy, proud>
Proportions (units): total h, head h/w (% of h), body l/w, leg h, eye size + spacing
Shape family: round | square | triangle;  faceting: smooth (default)
Palette: base ramp + steps (Endesga names), belly/patch tone, ONE accent, darkest allowed tone
Moving parts + pivot names (contract with code): root, torso, head, eyes, ...
Budget: tris, draw calls, glb kB;  instanced? (count)
Pipeline: (a) kit | (b) Blender soft-skin;  output path
Must NOT look like: <any existing game's character / mascot> (original only)
References: our own pieces it stands next to (doll, chair, barrel), mood words; never another game's asset
```

## 6. REVIEW CHECKLIST (artist runs it; a critic agent scores it; owner sees the sheet)
1. SILHOUETTE: black-on-white render at phone size (48 px and 120 px tall) from the default camera + front + side: the one-line read is obvious.
2. PROPORTIONS within the brief (+-10 %); head >= body width for animals; statue = doll proportions pushed.
3. CONNECTED: no visible seam or gap at any pose extreme (sit, walk swing, tail wave).
4. NO SUB-PIXEL detail: nothing under 0.03 units except glow dots; no whiskers as geometry.
5. ONE faceting style: smooth everywhere (no 4/6-sided hero parts, no detail-1 balls).
6. COLOUR: only palette ramps; 2-3 tones per material + 1 accent; darkest tone not ink/black; three-value check (R6) passes on its floor.
7. FORM reads: baked AO / gradient visible; light from top-left; eyes have the highlight on the lit side.
8. NEXT TO THE DOLL: sheet shows it beside a doll, a chair and a barrel at phone scale, day and tavern night; size feels right.
9. BUDGET: tris and draw calls under the brief (test), glb size, the place's tris cap test still passes (squareTris, LW6, perf3d).
10. CONTRACT: node names, facing +z, feet at y 0, pose code still works (cat3d tests).
11. ORIGINAL: does not resemble any known mascot or another game's pet; medieval-world check (ART-STYLE).
12. BEFORE / AFTER sheet in docs/art-sheets/<id>-r1.png; score >= 8/10 from the critic before it goes to the owner.

## 7. FIRST PILOT (two models, one week of artist time at most)
### P1 THE CAT (replaces the build in cat/catModel.ts; feeds 4.13 cat art, LF20 / N8 lap cat, 3.29 pet outings)
- Brief: "a round ginger tavern cat loafing", total height ~0.42 units at CAT_SCALE (about 28 px on a phone), head 0.30 wide = 50 % of height and
  wider than the body; body a bean 0.30 long; legs 0.08 high, thick; ears big soft wedges (not cones); tail one fat curve 0.06 thick with a cream
  tip; ginger orange base, rust stripes as 2-3 broad vertex-colour bands (not boxes), cream muzzle + belly, rose nose patch; eyes ink 0.05 with a
  white 0.025 highlight; no whisker geometry.
- Build: art-src/blender/softkit.py + build_cat.py -> client/src/assets/models/cat.glb with nodes root / torso / head / eyes / frontL / frontR /
  hindL / hindR / tail / tailTip (the CatParts contract), each a soft-skin part; catModel.ts becomes a loader that returns the same CatParts, so
  cat3d.ts and catPose.ts do not change; the invisible tap box stays.
- Pass: checklist 1-12, <= 1,200 tris, <= 7 draw calls, cat3d tests green, sheet docs/art-sheets/cat-r1.png (old vs new, loaf / sit / walk,
  next to a doll on a bench, tavern night).
### P2 THE FOUNTAIN BREWER STATUE (replaces the statue block in square/squareWorld3d.ts fountain())
- Brief: "a bronze brewer raising a foaming mug", 1.6 units tall on the bowl, doll proportions (head 37 %, wide hat brim = the silhouette's top),
  raised arm clear of the head with a big mug, other hand on a barrel, coat flaring to a wide base that sits INTO the bowl; bronze = oak base,
  gold / butter highlights on top faces, forest/green verdigris in baked AO crevices, roughness 0.6 metal 0.3; faces the first view.
- Build: build_statue_brewer.py -> statue_brewer.glb, ONE mesh, ONE material; basin, column and bowl stay code.
- Budget: the town phone window has NO room (squareTris 44.98k of 45k): the statue must be <= 900 tris AND the 6-sided cylinders it replaces must
  free at least as many (measure the old statue in the test first). If it cannot fit, the town worker frees triangles first (PLAN-TOWN-DISTRICTS
  seller LOD).
- Pass: checklist, squareTris.test green, sheet docs/art-sheets/statue-brewer-r1.png (day, night, phone distance, close).
### After the pilot (only if both pass the critic and the owner likes the sheet)
Town dog + pigeons + bench cat as tiny soft meshes on the instanced path; realm rabbits / frogs / birds / crabs; crypt guardian statue; plush
claw prizes and mounted trophies as (b) parts; kit hygiene round (no faceted hero parts) across chunky*.ts.

## 8. RISKS AND OPEN POINTS
- Blender 5.0 headless is installed ("C:/Program Files/Blender Foundation/Blender 5.0"); PC only. Cloud sessions cannot run it: glb files are
  committed, scripts reproduce them.
- Bake target name in the Blender 5 Python API (colour attribute vs vertex colours) must be checked on the first run; fallback = a scripted
  per-vertex cavity / height term (no Cycles).
- Vertex AO creates in-between colours: accepted as lighting (like the lit renderer already does), the BASE colours stay on palette.
- Icons: pets and statues baked for icons (fx/iconBake.ts) pick the new glb up automatically if the bake list points at the same builder.
- AI 3D (d) is parked: owner question only if a future need appears (licence: paid tier; original-only risk).

## Sources
- [The soul of low poly characters (80.lv)](https://80.lv/articles/the-soul-of-low-poly-characters/)
- [How do you model a low-poly animal in Blender 3D? (J. S. Abbott)](https://jsabbott.artstation.com/blog/7olL1/how-do-you-model-a-low-poly-animal-in-blender-3d)
- [Polycount silhouette discussion](https://polycount.com/discussion/comment/1852693)
- [Low Poly 3D Modeling in Blender, animal chapter (Packt)](https://www.oreilly.com/library/view/low-poly-3d/9781803245478/B18701_09.xhtml)
- [How to create a 3D chibi model (Tripo blog)](https://www.tripo3d.ai/blog/explore/3d-chibi-model)
- [Kenney-style Cube Pets packs (proportion study only)](https://superhivemarket.com/products/cube-pets-30-animated-low-poly-animals), [Cute 3D voxel animals](https://assetstore.unity.com/packages/3d/characters/animals/cute-3d-voxel-animals-139406)
- [Blender glTF exporter manual (vertex colours, AO)](https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html)
- [three.js VOXLoader](https://threejs.org/docs/pages/VOXLoader.html), [vox-to-gltf](https://npmjs.com/package/vox-to-gltf), [VoxLords greedy meshing](https://www.GitHub.com/Lallassu/VoxLords)
- [three.js: vertex colours with lighting info](https://discourse.threejs.org/t/vertex-colors-with-lighting-info/90690), [MeshToonMaterial shading](https://discourse.threejs.org/t/meshtoonmaterial-shading-contrast/21260), [Cartoon outline effect](https://medium.com/@joshmarinacci/cartoon-outline-effect-6c4e95545537)
- [Commercial use of AI 3D models (Tripo)](https://www.tripo3d.ai/blog/commercial-use-ai-3d-models), [Meshy commercial use help](https://intercom.help/meshy/en/articles/16102098-can-i-use-meshy-assets-commercially), [Free AI 3D generators 2026 overview](https://sorceress.games/blog/best-free-ai-3d-model-generator-honest-2026-picks)
