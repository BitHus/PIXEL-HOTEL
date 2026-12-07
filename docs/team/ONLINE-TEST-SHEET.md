# ONLINE TEST SHEET (S0, docs/PLAN-ONLINE-TEST-2ACC.md; for the 2-5 named testers; owner D3 names them)
This is a TEST. Everything online can be switched off or reset by the team. No real money exists in the game.
OWNER 7 Dec LATE (newest, wins over this sheet): ONLINE IS IN THE NORMAL GAME at https://pocketbarrel.com (after the next deploy). Menu > Go online: create an account, agree to the house rules, choose a public name; then the castle square and the Grand Hotel entrance are shared with everyone, no switch. Two accounts need two devices, two browsers or a private window (one browser shares one session). NOTES ONLINE LIVE.
OWNER 7 Dec: OPEN TEST. No invite word and no tester step (server PB_OPEN=1, no PB_INVITE): make an account, claim a public name, join. Skip the invite word and step 3 below; this wins over "only testers get in".

## 1. Build link
- Test build: built with VITE_ONLINE_TEST=1 + VITE_CLOUD_SAVE=1 + VITE_SERVER_URL=https://server.pocketbarrel.com (the PC builds it; the
  live pocketbarrel.com build has NO online test code). Link: https://pocketbarrel.com/online-test/.
- Server check before every session: https://server.pocketbarrel.com/api/health answers `ok: true` and `flags` lists what is on.

## 2. Accounts (2 phones = A and B)
1. Menu > Account > Create account: a username, a password (8+), tick 13+, and the INVITE WORD (the manager sends it privately; never post it).
2. Claim a PUBLIC NAME in the Account panel (others see only this name, never the username).
3. Tell the manager the USERNAME. The admin runs on the VPS: `node --import tsx server/src/adminCli.ts tester <username> on`.
   Until then the Online tile says "Not in the test".
4. Flags the admin switches (no restart): `adminCli.ts flag PB_WS on`, `flag PB_PRESENCE on`; `flags` shows them; `flag <name> off` = kill switch.

## 3. What to try (S1 presence; see the checklist in the plan, section 3 S1)
- A enters the Square (or the Hotel); B enters: both see each other within 2 s, right look and name.
- A walks: B sees the same walk. A sits on a bench: B sees it; B taps the same bench: "Taken". A emotes: B sees it.
- A locks the phone for 1 minute: B sees A leave. A comes back: A is back at the entrance.
- Admin `flag PB_PRESENCE off`: both get "The square is closed" and stay in their own game.

## 4. Report a bug
- Write down: phone + browser, time (hh:mm), what you did, what you saw, what you expected. A screenshot if you can.
- Send it to the manager; it goes into docs/FIXLIST.md tagged ONLINE-TEST.
- Something unsafe (a rude name, someone following you, a message asking for contact details): report it at once; the admin can ban.

## 5. Safety rules for the test
Username + password only, no email, no real names, no contact details in names or chat; no private messages exist; only testers get in.
Delete your account any time: Menu > Account > Delete account (password again).
