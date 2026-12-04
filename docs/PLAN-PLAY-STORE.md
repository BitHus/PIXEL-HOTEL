# PLAN: PLAY STORE (A2, owner L15) - prep done 4 Dec 2026, nothing submitted

Route: the live site https://pocketbarrel.com wrapped as a Trusted Web Activity (TWA) built with Bubblewrap. ONE codebase: the Android app shows the same website full screen; a deploy of the site updates the app's content without a new store upload.
Status: everything that needs no owner account is prepared (this plan, `client/public/privacy.html`, the `client/public/.well-known/assetlinks.json` TEMPLATE, listing texts, checklist in docs/OPS.md PLAY STORE). Nothing here was run: no Bubblewrap build, no Play Console. Marks: [V] = read on an official page on 4 Dec 2026 (URL given), [U] = NOT verified today (from memory or a page that could not be read; check before relying on it).

## 0. OWNER TODO (in this order)
1. DECIDE the package name (permanent, can never change after the first upload). Proposal: `com.pocketbarrel.app` (already in the assetlinks template; change both if you pick another).
2. PLAY CONSOLE ACCOUNT: https://play.google.com/console/signup . One-time fee US$25, you must be 18+, Google may ask for a government ID and a credit card in your legal name [V1]. Choose PERSONAL (an organization account needs a D-U-N-S number [V2]).
   - PRIVACY NOTE FOR YOU: a personal account shows on Google Play your developer name, your LEGAL NAME, your country and your developer e-mail address [V2]. (The full address is shown only if you monetize; we do not.) Make a separate e-mail address for this (it also goes into privacy.html).
3. IDENTITY + DEVICE CHECK: verify legal name and address (from the Google payments profile), contact e-mail and phone by one-time code [V2], and verify access to a real Android device with the Play Console mobile app (personal accounts, before publishing) [V1].
4. SIGNING KEY on the PC (section 2, step 4): Bubblewrap makes it; it becomes the UPLOAD key. Keep the keystore file and both passwords in your password manager plus one offline copy. NEVER in the repo, never in a cloud session, never in chat.
5. FILL IN privacy.html: the dashed `[OWNER: ...]` fields (name or studio, country, contact e-mail, host, log retention), then deploy. Check https://pocketbarrel.com/privacy.html .
6. TESTERS: at least 12 people with a Google account who stay opted in to the closed test for 14 days in a row [V3] (ask 15 or more: one who leaves does not count). This is the "small private test" of CLAUDE.md 13.
7. In the Play Console fill the forms with the drafts from sections 5 to 7 (data safety, content rating, target audience, listing). Read section 4 OPEN POINTS first: three of them are your call (alcohol in the rating, account deletion in the app, the look and children).
8. After the 14 days: apply for production access (questions about the test, the game and readiness [V3]).

## 1. WHAT A TWA IS (and what follows from it)
- The app is a small Android shell that opens https://pocketbarrel.com/ in the phone's browser engine without the address bar. The proof that app and site belong together is Digital Asset Links: a file on the site (`/.well-known/assetlinks.json`) names the app's package and signing fingerprint, and the app names the site [V4]. If the proof fails the game still opens, but as a Custom Tab WITH an address bar [V4].
- SAVES: the TWA uses the browser's storage of the origin pocketbarrel.com, so a player who already plays in Chrome on that phone keeps the same local save in the app [U]. If the phone's TWA browser is not Chrome, it is that browser's storage [U].
- ORIGIN: the TWA origin is ONLY `https://pocketbarrel.com` (apex). `www` redirects (301) to the apex, fine. The GitHub Pages copy (https://bithus.github.io/PIXEL-HOTEL/) is NOT the TWA origin: its copy of assetlinks.json sits under /PIXEL-HOTEL/.well-known/, which is not the site root, proves nothing and is harmless. Preview folders (/preview/<branch>/.well-known/) likewise.
- UPDATES: site deploys reach the app at once (same rules as the browser: PWA update chip). A new Play upload is needed only for shell changes: icon, name, colours, target API level, Bubblewrap update.
- The manifest was NOT changed: Bubblewrap reads name, short_name, colours, display, orientation and the 512 + maskable icons from `client/public/manifest.webmanifest` as it is. Relative `start_url: "./"` resolves to `/` on the apex.
- The service worker is still opt-in (PWA_WORKER_ON false). A TWA opens without one, but offline start then does not work and `bubblewrap build` may warn in its PWA check [U]. Turn the worker on (owner/manager decision after the PC look) before the store release.

## 2. BUBBLEWRAP ON THE PC, STEP BY STEP
Commands marked [V4] are on the official quick start; flags and sub-commands marked [U] are from the Bubblewrap README as remembered (GitHub refused the fetch today): run `bubblewrap help` to confirm.
Work in a folder OUTSIDE the repo, e.g. `C:\pb-twa\` (Windows) or `~/pb-twa/`. The Android project and the keystore live there, not in git.

1. Needs: Node.js (have it), a phone with USB debugging or an emulator [V4]. Bubblewrap offers to download the right JDK and Android command line tools on first run: say yes [V4].
2. Install: `npm i -g @bubblewrap/cli` [V4]. Check: `bubblewrap doctor` [U].
3. The site must be live with the manifest: `curl -sI https://pocketbarrel.com/manifest.webmanifest` = 200.
4. Init (answers below): `bubblewrap init --manifest=https://pocketbarrel.com/manifest.webmanifest` [V4]. It asks questions, writes `twa-manifest.json` and an Android project, and creates the signing key when you let it [V4].
   - Key store location: `./android.keystore` in the pb-twa folder (default), key name `android` (default). Pick two strong passwords. THIS IS THE UPLOAD KEY. Back it up now.
5. Check `twa-manifest.json` against these values (field names [U], values are ours):

| field | value | why |
|---|---|---|
| packageId | `com.pocketbarrel.app` | permanent; must equal assetlinks.json |
| host | `pocketbarrel.com` | the only TWA origin |
| startUrl | `/` | manifest start_url ./ |
| name | `PocketBarrel` | manifest name |
| launcherName | `PocketBarrel` | under the icon, 12 chars |
| display | `standalone` | as the manifest; try `fullscreen` on a phone later (hides the status bar; owner look) |
| orientation | `default` | manifest "any": both ways |
| themeColor | `#262B44` | manifest theme_color (night) |
| navigationColor | `#181425` | ink, the bar under the game |
| backgroundColor | `#181425` | manifest background_color (splash) |
| iconUrl | `https://pocketbarrel.com/icons/icon-512.png` | |
| maskableIconUrl | `https://pocketbarrel.com/icons/icon-maskable-512.png` | adaptive icon, barrel inside the safe circle |
| appVersionName / appVersionCode | `1.0.0` / `1` | versionCode must go up by 1 on every Play upload |
| enableNotifications | `false` | no notifications: no permission prompt |
| fallbackType | `customtabs` | when no TWA browser is there |
| features (location delegation, Play Billing) | all off | no location, no purchases (CLAUDE.md 13) |
| signingKey.path / alias | `./android.keystore` / `android` | outside the repo |
| minSdkVersion | Bubblewrap default | [U] |

6. TARGET API LEVEL: new apps and updates must target Android 16 (API level 36) or higher since 31 Aug 2026 [V5]. Open `app/build.gradle` in the generated project and read `targetSdkVersion` / `compileSdkVersion`. If it is under 36: `npm i -g @bubblewrap/cli@latest`, then `bubblewrap update` [U]; whether the current Bubblewrap release already writes 36 is [U]. Play Console refuses the upload with a clear message if it is too low.
7. Build: `bubblewrap build` [V4]. It asks for the two passwords (or set the environment variables `BUBBLEWRAP_KEYSTORE_PASSWORD` and `BUBBLEWRAP_KEY_PASSWORD` for that one shell [U]). Output: `app-release-signed.apk` [V4] (for the phone) and `app-release-bundle.aab` [U] (for Play; Play wants the App Bundle format for new apps, and an AAB requires Play App Signing [V6]).
8. Upload-key fingerprint: `keytool -printcert -jarfile app-release-signed.apk` and copy the SHA256 line [V6] (or `bubblewrap fingerprint` [U]).
9. Phone test before Play: put that upload fingerprint into assetlinks.json (section 3), deploy the site, then `bubblewrap install` or `adb install app-release-signed.apk` [V4]. The game must open WITHOUT an address bar. Which browser shows it: `adb logcat -v brief | grep -e TWAProviderPicker` [V4].
10. Play Console: Create app (name PocketBarrel, Game, Free), accept Play App Signing (recommended: Google keeps the app signing key, you keep the upload key; a lost upload key can be reset by Play support, a lost self-managed app key cannot [V6]). Upload the `.aab` to INTERNAL TESTING first.
11. Play's own fingerprint: Play Console > Release > Setup > App integrity > copy the SHA-256 of the APP SIGNING key [V6]. Put it into assetlinks.json next to the upload one, deploy, install from the internal test link, check: no address bar.
12. Later shell releases: raise appVersionCode, `bubblewrap update` + `bubblewrap build` [U], upload.

KEY RULES: the keystore and passwords never enter the repo, a cloud session, a preview build or GitHub secrets (no CI build of the app is planned). The SHA-256 fingerprints are public and DO go into the repo (assetlinks.json). HOOK (manager, outside this worker's lane): add `*.keystore`, `*.jks`, `twa-manifest.json` is fine to keep, `pb-twa/` to `.gitignore` as a safety net.

## 3. DIGITAL ASSET LINKS
- File in the repo: `client/public/.well-known/assetlinks.json` (Vite copies `client/public` to the dist root, dot folders included: checked in `client/dist` on 4 Dec). It is a TEMPLATE: two entries, package `com.pocketbarrel.app`, and two fingerprints that start with `PLACEHOLDER:`. A placeholder proves nothing and breaks nothing.
- Replace: entry 1 = the Play APP SIGNING key SHA-256 (step 11), entry 2 = the UPLOAD key SHA-256 (step 8; lets a locally installed build verify too). Having both is what the official guide advises [V6]. Format: 32 pairs of upper-case hex with colons, `AA:BB:...`. No trailing commas: Chrome's parser is strict [V6]. Commit, deploy.
- It must be served at exactly `https://pocketbarrel.com/.well-known/assetlinks.json` [V4]: 200, no redirect, JSON content type [U for the exact content-type rule].
- NGINX (OWNER / PC, once, inside the pocketbarrel.com `server {}`): many nginx setups carry a rule that denies every dot path (`location ~ /\. { deny all; }`); certbot only opens `/.well-known/acme-challenge/`. Add, then `nginx -t && systemctl reload nginx`:
```
location = /.well-known/assetlinks.json { default_type application/json; add_header Cache-Control "no-cache"; }
```
- tools/deploy.sh uploads the whole `client/dist` as a tar of `.`, so the dot folder travels with every deploy; nothing to change there.
- Checks: `curl -si https://pocketbarrel.com/.well-known/assetlinks.json | head -n 12` (200, application/json, the two real fingerprints), and Google's checker [U]: `https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://pocketbarrel.com&relation=delegate_permission/common.handle_all_urls`.
- The service worker never touches this file (the page does not fetch it; Android and Chrome do).

## 4. PLAY REQUIREMENTS CHECKED 4 DEC 2026
| topic | what the official page says | for us |
|---|---|---|
| Target API level [V5] | From 31 Aug 2026 new apps and updates must target Android 16 (API 36) or higher. | Section 2 step 6. |
| Closed test, new personal accounts [V3] | Personal accounts created after 13 Nov 2023: a closed test with at least 12 testers opted in for 14 days in a row before you can apply for production; open testing only after production access. | Owner TODO 6. Plan about 3 weeks between first upload and public. Internal testing has no such wait [U]. |
| Account [V1][V2] | US$25 once, 18+, ID check, Android device check via the Play Console app; personal account shows legal name, country, e-mail. | Owner TODO 2, 3. |
| Data safety form [V7] | Every app on a closed, open or production track fills it in (internal-only is exempt); a privacy policy link is required even when nothing is collected. "Collected" = sent off the device; data that stays on the device is not collected. | Section 5. privacy.html is the link. |
| Account deletion [V8] | If accounts can be made in the app: an in-app path to delete the account and its data (a link in the app to a web page is allowed) AND a web link, declared in the Data safety form. | BUILT 4 Dec (not deployed, not seen in a browser), see OPEN 2. |
| Content rating [V9] | The IARC questionnaire is required for new apps; ratings per region (PEGI in Europe, ESRB in the Americas, USK, ...); redo it when content changes; false answers can get the app removed. | Section 6. |
| Target audience / Families [V10][V11] | You pick age groups (5 and under, 6-8, 9-12, 13-15, 16-17, 18+). If any chosen group includes children, the Families Policy applies. 13-15 and 16-17 "may be considered to include children in some locales". A listing with elements that suggest child appeal can be rejected. | Pick 13-15, 16-17, 18+ only. See OPEN 3. |
| User generated content [V12] | Apps with content from users that others see need: terms accepted before posting, a definition of what is not allowed, moderation, in-app report and block. | We have report + block + filter for names, titles, rooms. House rules text + accept card BUILT 4 Dec, not wired yet (no online share UI exists), see OPEN 4. |
| Listing assets [V13] | Icon 512 x 512 32-bit PNG max 1024 KB; feature graphic 1024 x 500 JPEG or 24-bit PNG without alpha; 2 to 8 phone screenshots, each side 320 to 3840 px, long side at most 2.3 x the short side; games: 3+ shots of 1920 x 1080 or 1080 x 1920 showing play to be eligible for recommendations. | Section 8. |
| Listing text [V14] | Title at most 30 characters; no emoji, no ALL CAPS (unless the brand), no price or ranking words in title, icon or developer name; no unattributed testimonials or keyword lists. | Section 7. Short 80 / full 4000 limits are [U] (shown in the Console fields). |

Sources (all read 4 Dec 2026):
- [V1] https://support.google.com/googleplay/android-developer/answer/6112435?hl=en (get started with Play Console)
- [V2] https://support.google.com/googleplay/android-developer/answer/13628312?hl=en (developer account verification, what is shown publicly)
- [V3] https://support.google.com/googleplay/android-developer/answer/14151465?hl=en (app testing requirements for new personal developer accounts)
- [V4] https://developer.chrome.com/docs/android/trusted-web-activity/quick-start (TWA quick start, Bubblewrap)
- [V5] https://developer.android.com/google/play/requirements/target-sdk (page dated 1 Dec 2026)
- [V6] https://developer.chrome.com/docs/android/trusted-web-activity/android-for-web-devs (signing keys, fingerprints, assetlinks with two keys, AAB)
- [V7] https://support.google.com/googleplay/android-developer/answer/10787469?hl=en (Data safety section)
- [V8] https://support.google.com/googleplay/android-developer/answer/13327111?hl=en (account deletion requirements)
- [V9] https://support.google.com/googleplay/android-developer/answer/9859655?hl=en (content ratings)
- [V10] https://support.google.com/googleplay/android-developer/answer/9867159?hl=en (target audience and content settings)
- [V11] https://support.google.com/googleplay/android-developer/answer/9893335?hl=en (Families policy)
- [V12] https://support.google.com/googleplay/android-developer/answer/9876937?hl=en (user generated content)
- [V13] https://support.google.com/googleplay/android-developer/answer/9866151?hl=en (preview assets)
- [V14] https://support.google.com/googleplay/android-developer/answer/9898842?hl=en (metadata policy)

### OPEN POINTS (owner or manager decides; 2, 4 and 5 were built on 4 Dec, marked [x])
1. ALCOHOL IN THE RATING. The game is about brewing and serving ale in a tavern. The rating questionnaire asks about alcohol; the honest answer is yes (references and use by game characters). That can lift the rating above the lowest step in some regions (which step is [U]: the questionnaire shows the result before you submit). It does not conflict with 13+. Never answer "no" here: a wrong rating can get the app removed [V9].
2. [x] ACCOUNT DELETION IN THE APP. BUILT 4 Dec (worker wt/acct; NOT deployed, NOT seen in a browser): `POST /api/account/delete` (session + the password again, 5 tries a minute per IP and 10 an hour per account, 403 `bad_password` deletes nothing; it calls the same function as `delete-user`), and in the 3D game Menu > Settings > Account > 'Delete account' plus a button in Menu > Account, both only when signed in: a sheet that lists what is deleted, says the game on this device stays, asks the password, then a second 'for good?' question; success signs the device out. privacy.html#delete now names the in-game path first and e-mail second. DEPLOY ORDER: the SERVER first (an old server answers 404 and the sheet says 'The server does not know that yet'). LIMITS: a banned account cannot log in, so it uses the e-mail path; reports the player sent keep their row without the account (as delete-user does and privacy.html says). Earlier text: The server has only the admin command `adminCli.ts delete-user` (docs/OPS.md 8); the game has no "Delete my account" row. While the live build has the cloud save OFF (the default: tools/deploy.sh sets no VITE_CLOUD_SAVE) no account can be made in the app and the rule does not apply. BEFORE the cloud flag goes on in the build the store app shows, a coder must add: Menu > Settings > Account > "Delete account" (an API route that removes account, save, backups, shared rooms, as delete-user does) or at least a link to `privacy.html#delete`. The web link for the form is `https://pocketbarrel.com/privacy.html#delete` (a request by e-mail; fine as the web resource [V8], the in-app path is the missing half).
3. THE LOOK AND CHILDREN. Blocky cute characters + a claw machine + packs can read as "for children" to a reviewer. We target 13+ only (CLAUDE.md 13). If Google decides the listing appeals to children it can reject the listing until the elements or the age groups change [V10]. Adding under-13 groups is NOT an option for us: the Families Policy then adds duties for social features (safety reminder, adult controls) [V11]. Keep the listing art and text tavern-keeper themed, not toy themed. The exact wording of the Console's "could appeal to children" question is [U].
4. [x] (text + card + rule BUILT 4 Dec, NOT WIRED) RULES TEXT FOR PLAYERS. The text is shared/data/houseRules.json (6 rules, what happens, Report + block; `version` 1), the accept record is per account per device (shared/src/houseRules.ts, device storage, no SAVE bump), the card is client/src/ui/houseRulesCard.ts and the gate client/src/ui/houseRulesGate.ts (`if (!(await rules.ensure())) return;`). The 3D game has no online share or chat button yet, so NOTHING calls the gate: O5 (Share setting, public name) and O8 (lobby chat) must wrap their first action in it (HOOK note on top of houseRulesGate.ts). OWNER: read the six rules once. The server does not record the accept (device only); if Play or the owner wants it on the account, that is a DB migration 5 later. Earlier text: Play's UGC rule asks that players accept terms before they post content others see [V12]. Today that content is: public name, room title, the shared room itself; later chat. Needed before visits/chat go live in the store app: a short "House rules" text (what is not allowed, what happens) and a tick at account creation or at the first share. Not written yet.
5. [x] PRIVACY LINK INSIDE THE GAME. BUILT 4 Dec: Menu > Settings > App > 'Privacy' opens `./privacy.html` in a new tab (relative, works under /PIXEL-HOTEL/, /preview/<branch>/ and /), always there; the Account panel and the delete sheet link to it too (`#delete`). Not seen in a browser or in the TWA (there a new tab should open as a Custom Tab [U]). Earlier text: Play wants the policy on the listing AND within the app [V8 page family, exact rule U]. HOOK for a coder: one row Menu > Settings > App > "Privacy" opening `./privacy.html`.
6. RANDOM ITEMS. Packs and the claw give random items for currency that is only earned by play (never bought). If the questionnaire or a Console form asks about paid random items / loot boxes, answer exactly that: random items exist, no real money anywhere, odds shown before buying (CLAUDE.md 13 fairness rules). Which form asks is [U].
7. WRAPPER POLICY. Play has rules against thin apps that only frame somebody else's website; ours is our own site, proven by Digital Asset Links, and works offline once the worker is on. Not re-read today [U].
8. The exact Bubblewrap flags, the `.aab` file name, the Bubblewrap default target SDK, storage sharing with Chrome and the Google asset-links checker URL are [U] (section 2, 3).
9. privacy.html is a plain-language draft by a worker, not legal advice; the GDPR lines (legal basis, one-month answer, Autoriteit Persoonsgegevens) assume an owner in the Netherlands/EU. Log retention (14 days) is the Debian nginx logrotate default, not checked on the VPS.

## 5. DATA SAFETY FORM: DRAFT ANSWERS
The form describes what the APP sends off the device [V7]. The app is the website, so the answers follow the build that is live on pocketbarrel.com.

CASE A, cloud save OFF in the live build (today):
- Does your app collect or share any of the required user data types? NO. (Saves and settings stay in the browser's localStorage on the device = not collected [V7]. No ads, no analytics, no third-party SDK or host in the client: grep of client/src, client/*.html, shared/, server/ on 4 Dec found none; client dependencies are only pixi.js and three.)
- Privacy policy: https://pocketbarrel.com/privacy.html
- Web server access logs hold IP addresses for a short time for security. IP address is not a data type of its own in the form; it counts when used to derive location [V7], which we do not do. Leave undeclared, it is described in privacy.html section 5.

CASE B, cloud save ON (redo the form BEFORE that build goes live):
- Collects data: YES. Shares data with third parties: NO. Encrypted in transit: YES (https only; the server refuses non-https origins in production). Users can request deletion: YES, link https://pocketbarrel.com/privacy.html#delete . Account creation: YES, username + password (own account system, no Google login); deletion link as above (and OPEN 2).
- L8 GUESTS (4 Dec, built behind flags, OFF): when guests go on, a guest save (random id, hash of a device key, the save, the 13+ tick, hashed IP) is collected BEFORE any username exists, after the 13+ line. The answers below stay the same (User IDs then also covers the guest id; still OPTIONAL: 'Not now' sends nothing); deletion in the app = Menu > Account > 'Stop saving online'; privacy.html#guest. If the owner picks the SILENT mode (no 13+ line first), privacy.html and this form must say that data is collected without a prior choice.
- Data types, all "collected", "not shared", processing not ephemeral, OPTIONAL (the game works without an account):

| data type (form name) | what it is here | purpose |
|---|---|---|
| Personal info > User IDs | the username; the optional public name | App functionality, Account management |
| App activity > Other user-generated content | room title, the shared room view, report note (max 120 chars); later room chat | App functionality (reports: Fraud prevention, security and compliance) |
| App activity > App interactions | the saved game (cloud save and its backups) [conservative choice, U whether a game save must be declared] | App functionality |

- NOT collected: e-mail, name, address, phone, location, contacts, photos, audio, files, calendar, health, financial info, messages (until chat is online: then "Messages > Other in-app messages" is the closer type, re-check), device or other IDs (no advertising ID, no device ID; sessions keep a keyed hash of the IP address for abuse limits), diagnostics / crash logs.
- The password is stored only as a bcrypt hash. Passwords are not a listed data type [U, the page does not say]; do not invent one.
- Other declarations on the App content page: Ads = NO ads. App access = all of the game works without login ("no special access needed"; if reviewers must see the cloud save, give them a test username + password there). Advertising ID = not used [U whether the Bubblewrap shell declares the permission: check the merged manifest]. Government / financial / health / news app = no.

## 6. CONTENT RATING + TARGET AUDIENCE: DRAFT ANSWERS
Questionnaire wording changes; answer by these facts (category: Game).
- Violence: yes, mild fantasy violence. The player hits slimes, bats, skeletons, a mimic and a skeleton king with a sword in a crypt; blocky figures, no blood, no gore, defeated enemies pop. The player can be knocked out (loses the run bag).
- Fear / horror: mild (a dark crypt, skeletons).
- Sexuality, nudity: none. Bad language: none written by us; player text is filtered.
- Controlled substances: ALCOHOL yes: the player brews ale and other drinks and serves them to tavern guests (OPEN 1). No tobacco, no drugs.
- Gambling: no real or simulated casino gambling, no betting. Random items: packs and a claw machine paid with play-earned currency only (OPEN 6).
- Users interact / exchange content: today NO in the live build (solo, cloud save off). With visits on: yes, players see each other's rooms, names and titles (filtered, reportable, blockable). With chat on: yes, public room chat. Redo the questionnaire at each of those steps [V9].
- Shares the user's location: no. Digital purchases: no. Browser / unrestricted internet: no.
- TARGET AUDIENCE: tick 13-15, 16-17 and 18 and over. Not under 13. "Could the listing unintentionally appeal to children?": answer honestly; see OPEN 3.

## 7. STORE LISTING DRAFTS (counts checked by script on 4 Dec; limits: title 30 [V14], short 80 [U], full 4000 [U])
Default language: English (en-US or en-GB). Add Dutch (nl-NL) as a translation.

### EN
Title (30): `PocketBarrel: Cosy Tavern Game`
Short description (77): `Brew ale, serve guests, build your tavern and explore crypts, mines and land.`
Full description:
```
Run your own cosy medieval tavern.

Brew ale in the barrel, load it on the taps, and pour it yourself: hold, let go at the right moment, carry the mug to the table. Cook dishes on the stove, set your menu, and watch the room fill up as your tavern gets better looking and better known.

When the bar is quiet, there is a world outside the door:
- Crypt runs: fast real-time fights against slimes, bats and skeletons, with chests to open.
- The mine: dig down floor by floor for copper, iron and rarer ore, then forge swords, armour and tools.
- The farm: plant seeds, grow crops for the kitchen, splice two seeds into something new.
- The lake: chop wood and fish from the pier.
- Your own land: a blocky world to dig, plant and build on, one block at a time.
- The town square: market stalls for furniture, seeds and clothes.

Everything you find has a use. Crops become drinks and dishes, ore becomes gear, wood and cloth become furniture. Furnish your tavern and your room piece by piece, climb the renown ladder, fill the Book with everything you have found.

Made for phones and for PC:
- Plays in portrait or landscape, with a joystick or with taps.
- Your game is saved on your device. No account needed.

Fair by design:
- No ads.
- No purchases with real money. Coins are earned by playing.
- No e-mail address, no real name. For players of 13 and older.

PocketBarrel is in early testing: things change often, and your feedback shapes the game.
```

### NL
Title (26): `PocketBarrel: Jouw Taverne`
Short description (80): `Brouw bier, bedien gasten, bouw je taverne en verken crypten, mijnen en je land.`
Full description:
```
Run je eigen gezellige middeleeuwse taverne.

Brouw bier in het vat, hang het aan de tap en schenk zelf in: houd vast, laat op het juiste moment los en breng de kroes naar de tafel. Kook gerechten op het fornuis, stel je menukaart samen en zie de zaak vollopen naarmate je taverne mooier en bekender wordt.

Is het rustig aan de bar, dan wacht er een wereld buiten de deur:
- De crypte: snelle gevechten tegen slijmen, vleermuizen en skeletten, met kisten om te openen.
- De mijn: graaf verdieping na verdieping naar koper, ijzer en zeldzamer erts, en smeed zwaarden, harnassen en gereedschap.
- De boerderij: plant zaden, kweek gewassen voor de keuken en kruis twee zaden tot iets nieuws.
- Het meer: hak hout en vis vanaf de steiger.
- Je eigen land: een wereld van blokken om in te graven, te planten en op te bouwen, blok voor blok.
- Het stadsplein: marktkramen voor meubels, zaden en kleding.

Alles wat je vindt heeft een nut. Gewassen worden drankjes en gerechten, erts wordt uitrusting, hout en stof worden meubels. Richt je taverne en je kamer stuk voor stuk in, klim op de roemladder en vul het Boek met alles wat je hebt gevonden.

Gemaakt voor telefoon en pc:
- Speelt staand of liggend, met een joystick of met tikken.
- Je spel wordt op je eigen apparaat bewaard. Geen account nodig.

Eerlijk van opzet:
- Geen advertenties.
- Geen aankopen met echt geld. Munten verdien je door te spelen.
- Geen e-mailadres, geen echte naam. Voor spelers van 13 jaar en ouder.

PocketBarrel zit in een vroege testfase: er verandert vaak iets, en jouw feedback bepaalt mee hoe het spel wordt.
```
Notes: the game's own texts are English only, so the NL listing must not promise a Dutch game (it does not). Before submitting, a coder or the manager re-reads both texts against the live build: every bullet must exist in the build the app shows (crypt, mine from level 3, farm, lake, land, town square are live in 3D on 4 Dec; forge and splicing: confirm in 3D). Category: Game > Simulation. Tags (pick in the Console): Simulation, Casual, Management [U names]. Contact e-mail on the listing = the developer e-mail (OWNER TODO 2). Website: https://pocketbarrel.com . Privacy policy: https://pocketbarrel.com/privacy.html .

## 8. GRAPHICS
- ICON 512 x 512, 32-bit PNG with alpha, at most 1024 KB [V13]. Start from `client/public/icons/icon-maskable-512.png` (full-bleed background, barrel in the safe circle): Play rounds the corners itself, so upload a full square without own rounded corners or shadow [U for the mask details]. Check: the barrel is not cut, reads at 48 px. Regenerate with tools/gen-pwa-icons.mjs after a new favicon bake.
- FEATURE GRAPHIC 1024 x 500, JPEG or 24-bit PNG, NO alpha [V13]. Spec for the artist: a real in-game 3D shot of the lit tavern at night (bar with taps left, guests at tables, warm candle light, Endesga 32 look), the word PocketBarrel in the game font in the middle third, nothing important within 80 px of any edge (Play crops and overlays a play button when a video is set [U]), no price or "new" words, no other game's art. Whole-number nearest-neighbour scaling only.
- SCREENSHOTS, phone, portrait 1080 x 1920 PNG (24-bit, no alpha) or JPEG, 2 to 8 [V13]; make 8, the first 3 carry the game (3+ at this size makes a game eligible for recommendations [V13]). Real play only, HUD visible, no debug rows (?stats off), no preview-build row, a named test character without a real name. Shot list:
  1. Tavern in full swing: guests seated, the orders strip, the avatar carrying a mug.
  2. The pour: holding the tap, the pour gauge near the perfect window.
  3. Crypt fight: avatar and two slimes, a chest in view.
  4. The land (block realm) by day with the signpost and the tavern door.
  5. The town square: fountain plaza and stalls.
  6. The farm or kitchen: crops growing, or the stove with a batch.
  7. The mine: a cave floor with ore nodes and the ladder.
  8. Build mode in the tavern or the bag open with ranked items.
  Optional: the same first 3 in landscape 1920 x 1080; tablet sets (7 and 10 inch) need at least 4 shots of 1080 to 7680 px each side, 16:9 or 9:16 [V13]; skip for the closed test.
  How: Chrome DevTools device toolbar at 360 x 640 CSS px with device pixel ratio 3 = 1080 x 1920 ("Capture screenshot"), or a real phone screenshot cropped to 9:16. The `npm run visual` screens (412 x 915) are the wrong size and are test baselines: do not reuse them.
- VIDEO: optional; a YouTube link, public or unlisted, not monetized, not age restricted [V13]. Later.

## 9. ORDER OF WORK AFTER THIS PREP
1. Owner TODO 1 to 5 (account, key, privacy fields). 2. PC: sections 2 and 3 up to a phone install without address bar. 3. Service worker on, in-game Privacy row (OPEN 5). 4. Internal test upload, Play fingerprint into assetlinks, deploy. 5. Console forms (5, 6, 7, 8). 6. Closed test with 12+ testers for 14 days. 7. Apply for production. The release checklist is docs/OPS.md PLAY STORE.
