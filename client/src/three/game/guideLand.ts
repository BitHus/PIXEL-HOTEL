// LAND MARKS: the guide step the realm should mark now (guide chapter "Your land"). progress3d.ts sets it every frame (the current doable
// step's id while the player is in the realm, no run and no panel is open; else null) with "a seed is in the bag"; realm/realm3d.ts reads
// it and puts the 3D mark on the right block, drop or plant (realm/guideMarkPlan.ts picks it). A plain module value like guidePin.ts:
// no rules, nothing stored.
let step: string | null = null;
let seed = false;

export function setGuideLandStep(id: string | null, hasSeed: boolean): void {
  step = id;
  seed = hasSeed;
}

export function guideLandStep(): { step: string | null; hasSeed: boolean } {
  return { step, hasSeed: seed };
}
