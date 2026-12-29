// ONE switch for the blocky characters (Q13, 30 Nov: variant B approved). false = the old Blender body (people/figure3d.ts + rig3d.ts).
export const BLOCKY_CHARACTERS = true;
/** The doll the game uses: 'A' to 'E' (blocky/proportions.ts), 'off' = the old three-head. No imports in this file: the build reads it too
 *  (vite.config.ts: doll E's cloth picture is in the offline copy only while E is the live doll). */
export type DollChoice = 'A' | 'B' | 'C' | 'D' | 'E' | 'off';
export const BLOCKY_DOLL_VARIANT: DollChoice = 'E';
