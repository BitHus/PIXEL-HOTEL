// TESTER 19 DEC D #1 (the "ghost" body): on the land the own doll gets the cool X-ray silhouette (core/avatarXray3d.ts LAND_COLOR) wherever
// something nearer covers it. Standing in a ONE-block pit, the pit rim on the camera side covers only the legs and the lower body, so
// they turned flat pale cyan under a normal head. A shallow cover like that hides nothing that matters: the silhouette stays off when
// the camera-side cells beside the feet are solid at foot height but open at head height. Trees, lanterns, snow or a two-high wall in
// front keep it (unchanged). Pure: a solid lookup and the camera's ground direction in; no three.js here.

export interface FeetCell {
  x: number;
  y: number;
  z: number;
}

/** The step (-1, 0, 1) toward the camera along one axis; 0 when that axis is under ~22 degrees of the view direction. */
function stepToward(d: number, len: number): number {
  if (len <= 0 || Math.abs(d) < len * 0.38) return 0;
  return d > 0 ? 1 : -1;
}

/** True = the only cover between the camera and the doll is a one-block rim at foot height (a shallow pit, a single block in
 *  front): the X-ray silhouette would paint the legs and should stay off. `camDx` / `camDz` = camera position minus the feet. */
export function shallowCoverOnly(solid: (x: number, y: number, z: number) => boolean, feet: FeetCell, camDx: number, camDz: number): boolean {
  const len = Math.hypot(camDx, camDz);
  const sx = stepToward(camDx, len);
  const sz = stepToward(camDz, len);
  if (sx === 0 && sz === 0) return false; // the camera straight above: nothing at the side covers the doll
  const cells: Array<[number, number]> = [];
  if (sx !== 0) cells.push([feet.x + sx, feet.z]);
  if (sz !== 0) cells.push([feet.x, feet.z + sz]);
  if (sx !== 0 && sz !== 0) cells.push([feet.x + sx, feet.z + sz]);
  let rim = false;
  for (const [x, z] of cells) {
    if (solid(x, feet.y + 1, z)) return false; // head height covered too: keep the silhouette
    if (solid(x, feet.y, z)) rim = true;
  }
  return rim;
}
