// TOOLS 21 DEC (vault 03 Ontwerp 'Toolsysteem, spec', AREA-QUEUE TOOLS SPEC DONE): fishing, chopping a tree and starting a mine visit NEED
// the tool in its slot (Player.gear). The first tier (basic_rod, basic_axe, basic_pickaxe in forge.json) costs no bars: the player takes it
// once with one tap (api.forge). Blocks still break by fist. Pure rule: shared/src/toolNeed.ts.

/** Kill switch: false = no tool is needed anywhere (the game before 21 Dec). */
export const TOOLS_REQUIRED = true;

/** THE HAND (vault 03 Ontwerp 'Alles wat je draagt en gebruikt', package 1). true = fishing needs the rod IN THE HAND, chopping the axe, the
 *  mine door and woodland ore the pickaxe, the crypt door the sword (Player.equipped.hand; toolNeed.ts toolProblem). OFF until package 2
 *  brings the 'Hold rod' buttons and the sword at the crypt door; also the emergency brake afterwards. */
export const HAND_REQUIRED: boolean = false;
