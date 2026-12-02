# AUDIT 2 DEC 2026: owner wishes vs code (read-only audit)

Basis: HEAD 0aae9aa = origin/main (LIVE build e3867b3; 0aae9aa is docs only). Nothing unpushed. Working tree: 258 modified + ~100 untracked files (other workers, NOT committed, NOT deployed).
Sources read: memory/*.md (all), docs/OWNER-DECISIONS.md, FIXLIST (all open items), ROADMAP (all waves), WHAT-TO-TRY, NEWS top, pixel-hotel-team/WORKERS-RESUME.md, Desktop: "Extra info voor Pocketbarrel.txt", "manager new roadmap.txt", "icons, text, ui ... submenus.txt".
Checked against code with git grep on HEAD (= live) and on the tree. Visual items that need a screen are marked "needs tester".

Status keys: LIVE = in HEAD and deployed. TREE = done in the working tree only (uncommitted, not live). PARTIAL. NOT DONE. NOT FILED = owner wish or study not in ROADMAP. CONTRA = code contradicts the wish. OWNER = waiting on an owner answer.

## 1. THE FIVE "I SAID THIS YESTERDAY" ITEMS (memory hud-owner-rules-hard, owner-feel-1dec)
| wish | source | status | evidence | action | size |
|---|---|---|---|---|---|
| No rotate left/right buttons, compass only | owner 2 Dec | TREE | HEAD client/src/three/core/rotateControl3d.ts:1-3 still "turn left, COMPASS, turn right"; tree version = compass only | commit + deploy; update CLAUDE.md 3D HUD line (still describes turn buttons) | S |
| No light / Lantern Eye / magnifier buttons | owner 1+2 Dec | LIVE | f6101e0; shared/src/config/tavernDeep.ts:137,139 both flags false | none (keep flags false) | - |
| No permanent dashed stick ring | owner 2 Dec | TREE | tree core/stick3d.css end: `.st3d-rest {display:none}`; HEAD still shows it | commit + deploy | S |
| Right column minimal (owner: compass + Worlds + Shop + Build; emotes etc. in a submenu) | owner-feel-1dec 2 Dec evening | TREE, and DIFFERS | HEAD core/hud.ts:162-166 = Worlds, Catalog, Build + emote disc on top (game/emotes3d.ts:1,24) + 3-disc rotate pill. Tree hud.ts drops Catalog too (column = Worlds + Build; Catalog = coin pill + Menu tile) | confirm with owner: he listed Shop in the column; commit | S |
| No heavy black icon outlines | owner 2 Dec | TREE | art-src/ui-icons/r8-outline.mjs, family.mjs OUTLINE_STYLE 'lit'; 71 changed PNGs in client/src/assets/ui/icons + item PNGs, all uncommitted; sheet docs/art-sheets/icons-r8-outline.png untracked | owner sees the sheet, commit + deploy | S |

## 2. CONTROLS, HUD, CHAT (owner 30 Nov - 2 Dec)
| wish | source | status | evidence | action | size |
|---|---|---|---|---|---|
| ONE consistent joystick ("sometimes a joystick, sometimes not makes no sense") | owner-feel-1dec | NOT DONE | core/moveMode.ts:15-17 defaultMode = Joystick in landscape, Both in portrait (still orientation-based); CLAUDE.md INPUT says the same | same mode in both orientations (RESEARCH-CONTROLS-CAMERA Q1 REC YES) | S |
| Joystick "randomly appearing" -> redo stick UX | owner 2 Dec evening | NOT DONE (paused before code) | docs/PLAN-1B.md:373-378 PAUSE NOTE: floating stick spawns under ANY left-zone tap; a tap on a guest in the lower left walks instead of serving | build the fixed stick (stickPad.ts, Settings Fixed/Floating/Off) | M |
| Chat only for ONLINE players; no chat bar offline; NPC lines NOT in the chat | owner-feel-1dec (1 Dec later), RESEARCH-CHAT-UI "OWNER DECISION 1 Dec" | CONTRA | game/tavernHud3d.ts:72 posts guest talk to chatBus as kind 'guest'; core/chatBus.ts:2 documents it; chat drawer + peek mount offline (core/chatWire3d.ts:41) | hide chat drawer/peek while offline, stop posting guest lines (bubbles only) | S |
| Actions submenu / right-column cluster | WORKERS-RESUME OPEN, FIXLIST line 1 | PARTIAL (TREE) | emotes moved to a Menu tile in tree main.ts; "plan only, NOTES HUD SHIFT FIX" | finish + commit | S |
| UI compact per screen size, less on screen, submenus | Desktop "icons, text, ui..." + "Still too much text on phone" | PARTIAL | many layout fixes LIVE (FIXLIST TESTER 2 DEC); 360 px hotbar cells ~40 px (<44), Lv chip touches OPEN sign at 360 px (fix in TREE hud3d.css @media 420) | finish the 360 px pass; one tester pass at 360x780 | S-M |
| Tap = whole-screen hitbox for pouring | Desktop "manager new roadmap" | LIVE | three/tavern/pour3d.ts:2 "a press ANYWHERE pours"; one gauge (pour3d.ts:3) | none | - |
| Punch / chill toggle next to hotbar | same | LIVE | game/punchToggle3d.ts, bag3d.ts:4 | none | - |
| World rotates on touch | owner-feel-1dec | LIVE | core/yawCtl.ts, twist; ROADMAP 1.13 | owner feel check | - |
| Wear clothes on tap (no Wear button) | Desktop "manager new roadmap" | LIVE | three/charMaker/avatar3d.ts:2 "every pick saved ... at once" | none | - |
| Inventory slides up / chat slides down / trade window | inventory-chat-trade | PARTIAL | drawers LIVE (2.19); trade rules only, TRADE_ENABLED=false (shared/src/config/trade.ts:5) | trade = EC7 (server) | L |

## 3. ART AND CHARACTERS (owner 30 Nov - 2 Dec: "art is top priority above feature work")
| wish | source | status | evidence | action | size |
|---|---|---|---|---|---|
| Beer + all drink/dish icons "really good" | owner 2 Dec evening | PARTIAL: root ale LIVE, other 57 TREE | 8efef41 (4 icons); 58 r7 PNGs + ~30 cask-tier PNGs untracked in client/src/assets/sprites/icons; sheet drinks-food-r7b.png untracked | owner sees sheet, commit | S |
| Pickaxe looks like a scythe | owner 2 Dec | LIVE | 7f405f7 | none | - |
| Doll eyebrows; dolls need polish | owner 2 Dec | PARTIAL | c846c60 brows LIVE; doll polish backlog in NOTES; people/blocky/* modified in tree | finish polish, sheet | M |
| Doors glitched on walls / forest | owner 2 Dec | LIVE (part) | e3867b3; FIXLIST line 2 open: landing doorway gap, realm doors not checked | tester check realm doors | S |
| 3D ITEM + FURNITURE art "must be much better", priority above features | art-and-icons-quality-first (2 Dec update) | NOT FILED | no ROADMAP line for a furniture/item model quality pass (A2 covers icons + facades only); NEXT 10 is all features | add an art wave at the top of NEXT 10 (candidate sheets per piece) | L |
| Tavern floor ugly | Desktop "manager new roadmap" | NOT DONE | ROADMAP 4.12 [ ] | do 4.12 | S |
| Avatar / axe / sword icons | same | LIVE (R5) | NEWS ICONS R5 | none | - |
| Walk animation janky, subtle + smooth | Desktop "Extra info" | needs tester | no item in ROADMAP/FIXLIST for the 3D walk cycle | tester look; file if still janky | S |
| Style lock sheet (one icon family) | uniform-icons-style, Q32 | OWNER | ROADMAP 4.4, 4.5, 4.11 all wait on Q32 | ask Q32 with the R8 sheet | - |
| PixelLab budget: real balance ~300, not 1600 | pixellab-1600-credits CORRECTION | OWNER (not confirmed told) | memory note only | tell the owner | - |

## 4. TAVERN, TUTORIAL, LOOPS
| wish | source | status | evidence | action | size |
|---|---|---|---|---|---|
| Tutorial redo, 0-100, highlight each next step, visible until done | hud-icons-tutorial-redo, one-world-direction, Desktop | PARTIAL | guide v2 live, but 15 of 26 steps are `available:false` (shared/data/guideV2.json: punch, seeds, splice, build, land ...); live guide = walk, pour, brew, cook, prices, fishing, spend, decorate, cellar, mine, crypt. My realm exists now, the punch/seed steps are still off | re-enable punch/seed/splice steps in the realm; 2.3 "ends at tomorrow's door" | M |
| FIXLIST RUN 3D-5 #1 tutorial dead end | FIXLIST:61 `[ ]` | LIVE fix (DP1) but list not ticked | ROADMAP DP1 [x] | tick FIXLIST | - |
| Mine: rare gems that splice into gem blocks (topaz, ruby) | Desktop "manager new roadmap"; ROADMAP-2D-ARCHIVE OB-6 | NOT DONE, NOT FILED | no topaz/ruby in shared/data (mineBlocks.json ids end at diamond); not in ROADMAP | file as a W/3.x line | M |
| Mine: random events, lasers, hologram exit portal | same | PARTIAL / changed | caves + mobs + cave-ins LIVE (shared/src/dungeon/caveGen.ts:7,382); exit = ladder under a rock (decision 55 by manager); no lasers / events | file "mine events" line or mark rejected with why | M |
| Mine punching smooth | same | needs tester | J4 feel done in 2D; 3D cave rocks not judged | tester | S |
| Music boring, sounds like a text file | same | NOT DONE (owner to listen) | ROADMAP OB-9 [ ] | owner listens; new music pass | M |
| Fish: visible shadows, each fish fights differently | Q35 | OWNER | OWNER-DECISIONS 35 open | ask | - |
| Midwinter Lights thin (starts 15 Dec, skip if not ready by 8 Dec) | Q25/Q41 | NOT DONE, DATE-BOUND | ROADMAP 2.12 [ ] | decide today: build or skip | M |
| Riddle orders, loud singer, whole round (NEXT 10 #5, #6) | ROADMAP | TREE (in progress) | untracked shared/src/riddle.ts, notables.ts, song.ts, wholeRound.ts, visitors.ts | finish or park; do not leave in tree | M |
| Coin chips, trip line, item card, economy gates (NEXT 10 #3,4,9,10) | ROADMAP | TREE | untracked shared/src/balanceFaucets.ts, tripLine.ts, client/src/three/fx/moneyChips.ts, ui/itemTip.ts | check, commit, deploy | S |

## 5. ECONOMY AND ONLINE (owner 29 Nov - 2 Dec)
| wish | source | status | evidence | action | size |
|---|---|---|---|---|---|
| LIMITED numbered legendaries bought with GOLD | game-goes-3d (29 Nov) | NOT FILED | only docs/PLAN-3D-ECONOMY.md:37,40; no ROADMAP line | add EC line (server-gated) | M |
| Diamond Barrel Club membership (hard coins) | same | NOT FILED | PLAN-3D-ECONOMY.md:41 only (ROADMAP 5.10 is player house clubs, a different thing) | add EC line | M |
| Couple-themed furniture | same | NOT FILED / NOT DONE | no couple pieces in shared/data/furniture | add content line | S-M |
| Gold as physical pieces | same + 2 Dec | PARTIAL (off) | EC6 goldFurni.ts built, gold hidden | waits EC1 | - |
| Pack price follows the economy | items-tradeable | NOT DONE (server) | EC8 [ ] | after EC1 | M |
| All items tradeable | items-tradeable | NOT DONE (server) | EC1/EC7 [ ] | server work | L |

## 6. OPS AND GIT HYGIENE
| item | source | status | evidence | action | size |
|---|---|---|---|---|---|
| Continuous push + deploy, "do not let finished work pile up in the tree" | push-and-deploy (2 Dec) | CONTRA | 258 modified + ~100 untracked files, incl. 4 NEXT-10 items marked DONE | integrate per job (verify:snapshot, commit by file list, deploy) | S |
| VPS security updates + server redeploy | ROADMAP 1.10 | NOT DONE | [ ] | do it | S |
| Ops checklist (registrar verification) | ROADMAP 1.14 | NOT DONE (owner login) | [ ] | owner | S |
| Unmerged origin/claude/inn-1b (15 Nov, 2D T1 work) | git | OBSOLETE | taps/register/kitchen are in main | delete branch + PIXEL-HOTEL-rebased worktree | S |
| origin/ccr-a01be8d6-olf1v6 (13 Nov Pages URL) | git | OBSOLETE | main already uses the right path | delete | S |
| Dependabot tsx 4.23.15, vitest 5.1.2 | git | APPLIED | package.json:39,41 | close the PRs | S |
| Dependabot @types/node 26, Pages actions (configure-pages 6, upload-pages-artifact 5, deploy-pages 5) | git | OPEN (skipped on purpose) | .github/workflows/deploy.yml:31,32,44 still v5/v3/v4 | do the Pages bump while watching a deploy | S |
| Old worktrees (PIXEL-HOTEL-r6b, -r6c, -r7, -rebased, -test), 2 stashes, local branch worktree-agent-a077dbc09be647aba | git | LEFTOVER | git worktree list | clean up | S |
| CLAUDE.md under 250 lines | CLAUDE.md 14 | CONTRA | 337 lines | trim | S |

## 7. RESEARCH NOT FILED IN THE ROADMAP
| study | status | evidence | action |
|---|---|---|---|
| RESEARCH-CONTROLS-CAMERA (stick hysteresis, finger ownership, controls settings, left-hand swap, same stick both orientations) | NOT FILED | 0 mentions in ROADMAP / BUILD-ORDER; WORKERS-RESUME says "controls backlog section 7" | file as one controls line (pairs with the stick redo) |
| RESEARCH-INVENTORY-HUD (thumb-zone map, HALF snap, HUD zones, hud-scale) | NOT FILED | 0 mentions; WORKERS-RESUME "HUD zones slices 3,4,7,8" | file as one HUD-zones line |
| RESEARCH-CHAT-UI (chat bar slices + owner decision "online only") | NOT FILED | 0 mentions; the owner decision is contradicted by code (section 2) | file; slice 1 = hide chat offline |
| RESEARCH-ICON-STYLE | untracked file | docs/RESEARCH-ICON-STYLE.md not in git | commit with R8 |
| Others (DEEP-*, MEDIA-*, GAP-*, FIVE-GAPS, DEPTH, CODE-PERF ...) | filed by id (ROADMAP + PLAN-BUILD-ORDER waves D-*, F-*) | - | none |

## 8. OWNER QUESTIONS STILL OPEN THAT BLOCK WORK
Q32 one look / style lock (blocks 4.4, 4.5, 4.11 and the item icon redo); Q41 Midwinter (date: decide by 8 Dec); Q39/Q40 phone quality + light pool (flags OFF until S24 numbers); Q36 commission caps; Q84/Q85 trials (owner must play); Q97 who reads reports (blocks O6, FPW5, 5.9); Q46-48, Q100-124 (recommendations exist; "doe je advies" would unlock them); right-column Shop yes/no (section 1).

## TOP 15 GAPS (ordered by owner pain)
1. The four repeated HUD complaints (rotate buttons, stick ring, right column, black icon outlines) are fixed only in the uncommitted tree; LIVE still has them. Commit + deploy today, check on a 360x780 shot.
2. Stick UX: floating stick still spawns under any left-zone tap (also steals taps on guests); the fixed-stick redesign is paused before code (PLAN-1B PAUSE NOTE).
3. Stick mode still depends on orientation (moveMode.ts:15-17), which the owner called nonsense on 1 Dec.
4. Chat contradicts the owner: guest lines go into the chat log (tavernHud3d.ts:72) and the chat drawer shows offline; owner said chat = online players only.
5. Finished work piles up in the tree (4 NEXT-10 items marked DONE in docs, 57 drink/dish icons, R8 icons), against the 2 Dec "continuous deploy" rule.
6. 3D item/furniture art quality (owner: top priority, above features) has no ROADMAP line; NEXT 10 is features only.
7. 57 of 58 drink/dish icons (the "very big thing") are not live.
8. Right column: the tree removes the Catalog/Shop button, but the owner listed "compass + Worlds + Shop + Build". Confirm before deploy.
9. Tutorial: 15 of 26 steps still hidden although My realm exists; no punch/seed/splice teaching; 2.3 open.
10. Midwinter Lights (date-bound: decide by 8 Dec, starts 15 Dec) not started.
11. Mine wishes not filed: rare gems -> topaz/ruby gem blocks, random events/lasers; owner's random portal exit was replaced by a ladder without an owner OK on record.
12. Three HUD/controls/chat studies were never filed into the ROADMAP, which is why the owner's HUD complaints kept slipping.
13. Music still "boring" (OB-9) and tavern floor still ugly (4.12): both owner complaints, both [ ].
14. 29 Nov wishes not filed: LIMITED numbered legendaries, Diamond Barrel Club, couple furniture.
15. Ops: VPS updates/redeploy (1.10) open; WHAT-TO-TRY is stale for the owner's next play session (see mismatches).

## DOC / CLAIM MISMATCHES
- ROADMAP + NEWS (tree) mark EC3/EC4, 2.26, 3.1, 3.15b DONE; their code is untracked (shared/src/balanceFaucets.ts, tripLine.ts, client/src/three/fx/moneyChips.ts, client/src/ui/itemTip.ts): not committed, not live.
- WHAT-TO-TRY item 3 "Press V (Lantern Eye)": V does nothing now (lanternEye3d is not set up when LANTERN_EYE_BUTTON_ENABLED=false, tavernLife3d.ts:143). Item 12 "Emote button": moving to a Menu tile. Item 9 icons: superseded by R8.
- CLAUDE.md 3D HUD line: "rotate control ... turn left / compass / turn right" and "corner stack Worlds / Catalog / Build" (both wrong after the tree change; rotate part is already against the owner); CLAUDE.md 3D STICK "auto: phone landscape Joystick" is the behaviour the owner rejected. CLAUDE.md is 337 lines (limit 250).
- FIXLIST RUN 3D-5 #1 tutorial dead end still `[ ]`, ROADMAP DP1 `[x]`.
- FIXLIST REVIEW 2 DEC item 6 "the rotate buttons / Z / C still turn": rotate buttons are being removed.
- FIXLIST TESTER 2 DEC EVENING #1 (first view) is "CHECKED by reading, not redone" while ROADMAP 1.9d is `[x]`; TESTER 2 DEC #9 (camera after realm) = ROADMAP 1.11 `[ ]`.
- 12 FIXLIST items say "FIXED ... not seen" (32 "FIXED 2 Dec" in total): fixed in code, never checked on a screen.
- WORKERS-RESUME header says "Updated 30 Nov" but holds 2 Dec state; its MAIN SPLIT "waiting for the merge" is merged (main.ts 323 lines, frameLoop3d.ts).
- memory pixellab-1600-credits: owner believes 1600 credits, real ~300; no record the owner was told.
