// STAGED DISCOVERY (owner 8 Dec "fewer things but more fun", docs/PLAN-NEXT-8DEC.md job 2): a NEW player sees the tavern, the castle square,
// their hotel room and going online; every other place and side feature arrives one at a time as a "New" card (shared/src/staging.ts, the
// ladder in shared/data/staging.json). Nothing is deleted: a locked thing is only hidden from the Menu, the Travel map and the guide.

/** Kill switch: false = everything open for everyone (the old game). The client also turns it off with ?stage=0 (e2e, testers). */
export const STAGING_ENABLED = true;
