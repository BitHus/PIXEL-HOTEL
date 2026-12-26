// TOOLS 21 DEC (vault 03 Ontwerp 'Toolsysteem, spec', AREA-QUEUE TOOLS SPEC DONE): fishing, chopping a tree and starting a mine visit NEED
// the tool in its slot (Player.gear). The first tier (basic_rod, basic_axe, basic_pickaxe in forge.json) costs no bars: the player takes it
// once with one tap (api.forge). Blocks still break by fist. Pure rule: shared/src/toolNeed.ts.

/** Kill switch: false = no tool is needed anywhere (the game before 21 Dec). */
export const TOOLS_REQUIRED = true;

/** THE HAND (vault 03 Ontwerp 'Alles wat je draagt en gebruikt', package 1). true = fishing needs the rod IN THE HAND, chopping the axe, the
 *  mine door and woodland ore the pickaxe, the crypt door the sword (Player.equipped.hand; toolNeed.ts toolProblem). ON since 26 Dec
 *  2026 (owner: 'je moet de tools gebruiken om hetgeen te doen wat je wil'); false is the emergency brake. The fist still breaks blocks and
 *  harvests; a block goes faster only with the fitting tool in the hand (toolClass.ts kitInHand). */
export const HAND_REQUIRED: boolean = true;
