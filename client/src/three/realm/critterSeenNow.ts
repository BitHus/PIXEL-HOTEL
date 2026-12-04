// LW6 -> LW13 HOOK: the critter kinds DRAWN IN VIEW since the last read, for readers outside the realm lane (the Book of the Land's
// sightings, client/src/three/game/landSightings3d.ts). realmCritters3d.ts notes a kind when it draws one; the reader takes the set.
// Look only: nothing here is a rule or a save.
const shown = new Set<string>();

/** realmCritters3d.ts only: a critter of this kind was drawn in view this frame. */
export function noteCritterShown(kind: string): void {
  shown.add(kind);
}

/** The kinds drawn since the last call (the set is emptied). */
export function takeCrittersShown(): string[] {
  const out = [...shown];
  shown.clear();
  return out;
}
