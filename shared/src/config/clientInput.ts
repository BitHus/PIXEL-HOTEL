// ---------- Network (section 11) ----------
export const CHAT_MAX_LENGTH = 120;
export const RATE_LIMIT_PER_SECOND = 10;

// ---------- Client camera input (step 2) ----------
/** Wheel: target zoom is multiplied by exp(-deltaY * WHEEL_ZOOM_SPEED). One notch is ~100 px. */
export const WHEEL_ZOOM_SPEED = 0.0015;
/** Wheel zoom glides to its target; time constant in ms (smaller = snappier). */
export const ZOOM_EASE_MS = 60;
/** When a zoom gesture ends, the zoom eases to the nearest integer (or overview) zoom in this many ms. */
export const ZOOM_SETTLE_MS = 150;
/** The wheel has no end event: a wheel gesture ends after this many ms without a wheel event. */
export const WHEEL_GESTURE_END_MS = 200;
/** Floor textures are seamless squares of this size, in px. */
export const FLOOR_TEXTURE_SIZE = 64;
/** A press is a tap (click/walk) only if it moved less than this many screen px... */
export const TAP_MAX_MOVE_PX = 8;
/** ...and was held less than this many ms. Otherwise it is a drag (pan). */
export const TAP_MAX_MS = 300;
/** A press held this long without moving is a long press (opens the item menu, step 4b). */
export const LONG_PRESS_MS = 500;
/** 3.15b EUI5: an item slot or row held still this long opens its item card (the tip). BAG 10 DEC (owner: phone = hold about a second): 450. */
export const ITEM_TIP_MS = 450;
/** BAG 10 DEC: the hold fill on a held item slot starts after this many ms (a quick tap never flashes it). */
export const ITEM_TIP_FILL_DELAY_MS = 120;

// ---------- Debug tools (step 3) ----------
/** Blockers mode: drawn rectangles smaller than this (px, either side) are dropped. */
export const DEBUG_BLOCKER_MIN_PX = 4;
/** Opacity of the blocked nav cell overlay. */
export const DEBUG_NAV_OVERLAY_ALPHA = 0.18;

// ---------- Furniture in the client (step 4) ----------
/** Opacity of the build mode ghost. */
export const GHOST_ALPHA = 0.75;

// ---------- Sitting and lying (step 5b) ----------
/** A seat's approach point counts as reached if the walk ends this close (px) to it. */
export const APPROACH_REACH_PX = 16;
/** Two approach routes within this many px of each other count as equal: the one nearer the tap wins. */
export const APPROACH_TIE_PX = 8;
/** On arrival the avatar slides onto the seat in this many ms (no pathfinding). */
export const SEAT_SLIDE_MS = 150;
/** Lying: from the middle of the body to the middle of the head, floor px. */
export const LIE_HEAD_PX = 23;

// ---------- Placing and the item menu (step 4b) ----------
/** Gap between the item (or ghost) and the floating menu or button bar above it, screen px. */
export const MENU_GAP_PX = 8;
/** Screen edge margin the floating menus keep, px. */
export const MENU_EDGE_PX = 8;
/** A refused rotate shakes the item for this many ms... */
export const SHAKE_MS = 300;
/** ...this many world px to each side. */
export const SHAKE_PX = 2;

// ---------- Tap forgiveness (owner 18 Nov, shared/src/tapPick.ts) ----------
/** A tap that misses everything picks the nearest thing within this many screen px of its drawn bounds (a finger is less exact than a mouse). */
export const TAP_TOLERANCE_PX = { touch: 28, mouse: 20 } as const;
/** A thing counts as at least this big for a tap (touch: a 44 px box; mouse: a bit smaller), screen px. */
export const TAP_MIN_SIZE_PX = { touch: 44, mouse: 28 } as const;
/** MISCLICK-PROOF (owner 19 Nov): the Settings toggle 'Big tap targets' (on by default on touch): a finger radius of 40 px and at least a 56 px box. */
export const TAP_BIG_PX = { tolerance: 40, minSize: 56 } as const;
/** Priority when targets overlap (higher first): ready/urgent (a guest with an order, a ready stove or barrel, the taps while a pour waits), machines, seats, other. */
export const INTERACT_PRIORITY = { urgent: 3, machine: 2, counter: 1.5, seat: 1, other: 0 } as const;
/** SERVE 17 DEC (tester 17 Dec): the piece the tutorial guide marks now beats every other target under the same tap (3D tapForgive3d.ts). */
export const GUIDE_TAP_PRIORITY = INTERACT_PRIORITY.urgent + 1;
/** SERVE 17 DEC: a tap within this many screen px of the guide's doorstep ring (the garden door) walks through that door, whatever stands beside it. */
export const GUIDE_DOOR_TAP_PX = { touch: 40, mouse: 28 } as const;
/** The E key and the phone CONTEXT BUTTON use the nearest usable thing within this many world px of the avatar's feet (2.5 cells). */
export const INTERACT_REACH_PX = 80;
/** The confirm ring shown after a pick, ms. */
export const INTERACT_CONFIRM_MS = 150;
/** Touch: a press on a usable thing that slid past TAP_MAX_MOVE_PX but is released still on it within this many ms is still a tap (sliding off cancels). */
export const INTERACT_SLIDE_TAP_MS = 600;

// ---------- Camera intro (step 5, section 4) ----------
/** When a room opens: wait this long at the overview zoom... */
export const INTRO_WAIT_MS = 600;
/** ...then zoom in over this long, centered on the avatar... */
export const INTRO_ZOOM_MS = 800;
/** ...to the settled zoom nearest to this many real screen px per art px. */
export const INTRO_DEVICE_PX_PER_ART_PX = 3;

// ---------- HUD declutter (docs/PLAN-UI-DECLUTTER.md) ----------
/** The info panel, side buttons and hotbar fade after this many ms without a tap or a change (gold, toast). */
export const HUD_FADE_AFTER_MS = 3000;
/** Opacity of the faded HUD (a tap or a change brings it back to 1). */
export const HUD_FADE_ALPHA = 0.25;
/** The first-steps card shows only after this many ms standing idle (no tap, no walk, no panel). */
export const GUIDE_IDLE_MS = 4000;
/** How often the client re-checks the idle rules (ms). */
export const HUD_IDLE_TICK_MS = 250;
/** R16 GUIDE TRAIL: footstep dots from the avatar to the guide's world target, every this many world px along the path. */
export const GUIDE_TRAIL_SPACING_PX = 12;
/** The first dot sits this far from the avatar's feet (not under the avatar), and the last stops this far before the target. */
export const GUIDE_TRAIL_SKIP_PX = 14;
/** The dots fade out over the last this-many px before the target, and the whole trail fades as the remaining path drops under it (arrival). */
export const GUIDE_TRAIL_FADE_PX = 40;
/** The stepped pulse: one bright dot runs along the trail, one dot further every this many ms. */
export const GUIDE_TRAIL_PULSE_MS = 140;
/** A trail never shows more dots than this (a long path shows its first part). */
export const GUIDE_TRAIL_MAX_DOTS = 40;
/** R16 CAMERA PEEK: after standing still this long, the camera eases toward a guide target that is outside the free area. */
export const GUIDE_PEEK_DELAY_MS = 900;
/** The peek eases with this time constant (ms), out and back; never a jump. */
export const GUIDE_PEEK_TAU_MS = 260;
/** The peek keeps the target and the avatar at least this many screen px inside the free area. */
export const GUIDE_PEEK_MARGIN_PX = 56;

// ---------- WG3 SEAMLESS DOOR (docs/PLAN-WORLD-GAMEPLAY.md 1.4; client feel only) ----------
/** The push-through between the tavern and the land: the old view swings away and dissolves over this long (ms); never a black frame. */
export const DOOR_PUSH_MS = 280;
/** The land is prepared (terrain meshed, shaders compiled) once the avatar walks within this many cells of the tavern's land door. */
export const DOOR_PRELOAD_CELLS = 8;
/** The music crossfade through that door (ms); other place changes keep the long fade. */
export const DOOR_SOUND_FADE_MS = 400;

// ---------- I4 PHOTO MODE "MY PLACE" (docs/NOTES.md I4 PHOTO MODE; client only, nothing is uploaded) ----------
/** A shot renders at this many times the CSS size (device pixels are not used: the same file on every phone)... */
export const PHOTO_SCALE = 2;
/** ... but never past this many px on the long side (a 4K desktop window would otherwise make a huge file). */
export const PHOTO_MAX_SIDE = 4096;
/** The newest snapshots kept on this device (IndexedDB); the 13th pushes the oldest out. */
export const PHOTO_KEEP = 12;
/** The wide preset zooms out to this share of the current zoom, the close preset zooms in by this factor. */
export const PHOTO_WIDE_ZOOM = 0.6;
export const PHOTO_CLOSE_ZOOM = 1.7;
