// ST3-3 NAMEPLATES (docs/RESEARCH-NEXT-BUILDS-3DEC.md Q5; numbers are PROPOSALS, owner open). Lengths in build cells.

/** At most this many plates are drawn at once, nearest first. */
export const NAMEPLATE_MAX = 8;
/** Players: full alpha inside this distance, fading to 0 at NAMEPLATE_FADE_END. */
export const NAMEPLATE_FADE_START = 6;
export const NAMEPLATE_FADE_END = 12;
/** NPCs and guests in 'Near': a plate only inside this distance (approach) or for NAMEPLATE_TAP_MS after a tap on them. */
export const NAMEPLATE_NPC_NEAR = 3;
/** How long a tapped NPC keeps its plate (ms). */
export const NAMEPLATE_TAP_MS = 4000;
/** A chat bubble hides the speaker's plate for this long (ms), the bubble's own life. */
export const NAMEPLATE_TALK_MS = 4000;
/** The Settings > Controls modes; Near is the default. */
export const NAMEPLATE_MODES = ['near', 'all', 'off'] as const;
export type NameplateMode = (typeof NAMEPLATE_MODES)[number];
export const NAMEPLATE_DEFAULT_MODE: NameplateMode = 'near';
