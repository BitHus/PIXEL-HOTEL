import { describe, expect, it } from 'vitest';
import blockData from '../../data/chatBlock.json';
import { CHAT_TEXT_MAX } from '../config.ts';
import { blockedWords, filterChat, normalizeWord, publicNameAllowed, sanitizeText } from './chatFilter.ts';

// FALSE-POSITIVE CORPUS: ordinary game talk (English and Dutch) that must ALWAYS pass, words that hold a blocked piece
// (the Scunthorpe problem), numbers, and words one letter off a blocked word.
const BENIGN: string[] = [
  // English game talk
  'hello everyone, welcome to my tavern!',
  'anyone want a mug of root ale?',
  'the stew is ready, grab a seat',
  'I just caught a 45 cm trout at the pier',
  'my farm has turnips, potatoes and pumpkins',
  'where do I find iron ore in the mine?',
  'the Bone King hits hard, bring potions',
  'nice room! love the candles and the rug',
  'can you pass the salt please',
  'I passed level 12 today',
  'a classic tavern needs a big bar',
  'that bass in the pond is huge',
  'the assassin outfit looks cool',
  'my glass of cider is empty',
  'grapes grow slowly here',
  'grapefruit juice for the guests',
  'I put drapes on the back wall',
  'scrape the pot before you cook again',
  'look at that skyscraper of blocks',
  'my friend lives in Scunthorpe',
  'the therapist in that story was kind',
  'therapeutic music in the cellar',
  'rapeseed oil for the stove',
  'a cocktail menu would be fun',
  'the peacock statue is rare',
  'I read Dickens by the fire',
  'we visited Sussex and Essex',
  'this needs some analysis first',
  'add cumin to the stew',
  'a circumstance I did not expect',
  'I assume the guests will come back',
  'the assessment of my room was 4 stars',
  'the Niger river is long',
  'he works in Nigeria now',
  'the torpedo fish swims fast',
  'my speedometer says slow',
  'press the pedal to start the forge',
  'a fire retardant rug near the stove',
  'spicy stew sells well',
  'the spice rack is full',
  'class is over, time to play',
  'a lull between the guest groups',
  'I have 455 gold and 1000000 dreams',
  'score was 12-3 in the arena',
  'level 30 at last, gg',
  'this fish weighs 3.5 kg',
  'the 1st floor and the 2nd floor',
  'hold to pour, release in the green',
  'I am so happy with my new hat',
  'is it ok if I sit here',
  'to me it is the best tavern',
  'do it now, the brew is done',
  'ha ha ha nice one',
  'thanks, have a good night',
  'the pickaxe broke a crystal',
  'I need 3 bars for the sword',
  'sextant on the shelf',
  'buy the basic seeds pack',
  'come in, the door is open',
  'the grass is green',
  'kill the slime with your sword',
  'skill points: I put them in kitchen',
  'trapeze artist decor would be fun',
  // Dutch game talk
  'hallo allemaal, welkom in mijn taverne!',
  'wie wil er een pul bier?',
  'de soep is klaar, ga zitten',
  'ik heb net een grote vis gevangen',
  'mijn boerderij heeft rapen en aardappels',
  'ik plant rapen in de tuin',
  'waar vind ik ijzererts in de mijn?',
  'kun je me helpen met de taps?',
  'kunt je even wachten?',
  'de kaars flikkert in de kelder',
  'mijn kamer is gezellig geworden',
  'hoera, level 5!',
  'dat is een beetje lullig',
  'ik woon in Assen',
  'ik heb een aas gevonden in de kist',
  'aas aan de haak en vissen maar',
  'de kip gaat pikken in het gras',
  'we spelen met knikkers',
  'knikkeren op het plein',
  'mijn oma had kanker, nu gaat het goed',
  'ik heb kanker opgelopen en ben genezen',
  'ik ga dood van het lachen',
  'Mongolie is een groot land',
  'de therapeut was aardig',
  'ik kook een stoofpot op het fornuis',
  'zullen we samen de kerker in?',
  'de skeletten zijn sterk, neem drankjes mee',
  'mooie kleuren op de vloer',
  'tot morgen, slaap lekker',
  'ik heb 300 goud nodig voor de kelder',
  'de taps zijn leeg, even bijvullen',
  'de gasten wachten op hun bestelling',
  'pas op voor de vleermuizen',
  'dat is echt geweldig gedaan',
  'mijn hoed past niet bij mijn schort',
  'ik ga even koken',
  'heb je de klassieke kast gezien?',
  'emoji are fine too 🍺🎉',
  'café au lait, crème brûlée',
];

// A few literal mild ones (masked in the corpus below by construction from the data file).
const TERMS = [...blockData.contains, ...blockData.exact].filter((t) => t.length >= 3);

const CYR: Record<string, string> = { a: '\u0430', e: '\u0435', o: '\u043E', c: '\u0441', p: '\u0440', x: '\u0445', y: '\u0443', i: '\u0456' };
const LEETS: Record<string, string> = { a: '4', e: '3', i: '1', o: '0', s: '5', t: '7' };
const swapAll = (t: string, map: Record<string, string>): string => [...t].map((ch) => map[ch] ?? ch).join('');

/** Ways people hide a word: every one must still be caught. */
function obfuscations(t: string): string[] {
  const out = [
    t,
    t.toUpperCase(),
    t.slice(0, 1).toUpperCase() + t.slice(1),
    `${t}!!!`,
    `"${t}"`,
    t.replace(/(.)$/, '$1$1$1'), // last letter stretched
    t.slice(0, 1) + t.slice(1, 2).repeat(4) + t.slice(2), // second letter stretched
    [...t].join('.'),
    [...t].join('-'),
    [...t].join('_'),
    [...t].join('\u200B'), // zero-width spaces
    [...t].join('\u00AD'), // soft hyphens
    swapAll(t, CYR),
    t.replace('e', 'é').replace('a', 'á'),
    [...t].map((ch) => String.fromCharCode(ch.charCodeAt(0) - 97 + 0xff41)).join(''), // full-width
  ];
  const leet = swapAll(t, LEETS);
  if (leet !== t && /[a-z]/.test(leet)) out.push(leet); // a pure number stays a number
  const firstLeet = t.replace(/[aeiost]/, (ch) => LEETS[ch] ?? ch);
  if (firstLeet !== t) out.push(firstLeet);
  if (t.length <= 8) out.push([...t].join(' '));
  return out;
}

describe('sanitizeText', () => {
  it('trims, joins spaces, strips control, zero-width and bidi characters', () => {
    expect(sanitizeText('  hi   there \n\t friend ')).toEqual({ ok: true, text: 'hi there friend', reason: null });
    expect(sanitizeText('a\u200Bb\u200Cc\u200Dd\uFEFF').text).toBe('abcd');
    expect(sanitizeText('evil \u202Etxt.exe\u202C ok').text).toBe('evil txt.exe ok');
    expect(sanitizeText('tab\u0000null\u0007bell').text).toBe('tab null bell');
    expect(sanitizeText('soft\u00ADhyphen').text).toBe('softhyphen');
  });
  it('keeps accents and emoji, drops stacked combining marks (zalgo)', () => {
    expect(sanitizeText('café crème 🍺').text).toBe('café crème 🍺');
    expect(sanitizeText('z\u0301\u0302\u0303\u0304a').text).not.toMatch(/\p{M}\p{M}/u);
    expect(sanitizeText('\u0301\u0302 lone').text).toBe('lone');
  });
  it('refuses non-strings, empty lines and lines over the max (120 by default)', () => {
    expect(sanitizeText(42).reason).toBe('type');
    expect(sanitizeText(null).reason).toBe('type');
    expect(sanitizeText(' \u200B \n ').reason).toBe('empty');
    expect(sanitizeText('x'.repeat(CHAT_TEXT_MAX)).ok).toBe(true);
    expect(sanitizeText('x'.repeat(CHAT_TEXT_MAX + 1)).reason).toBe('too_long');
    expect(sanitizeText('🍺'.repeat(CHAT_TEXT_MAX)).ok).toBe(true); // characters, not UTF-16 units
    expect(sanitizeText('abcdef', 5).reason).toBe('too_long');
    expect(sanitizeText('x'.repeat(100_000)).reason).toBe('too_long');
  });
  it('refuses links', () => {
    for (const s of ['go to http://example.org', 'HTTPS://x.y/z', 'see www.example.net', 'example.com', 'join discord.gg/abc', 'my shop.nl is open', 'example dot com', 'example (dot) com', 'example[dot]nl'])
      expect(sanitizeText(s).reason, s).toBe('link');
  });
  it('refuses e-mail addresses, @handles and phone numbers', () => {
    for (const s of ['mail me at someone@example.org', 'add me @coolguy', '@coolguy hi', 'call 06 12345678', 'bel +31 6 1234 5678', 'my number 0612345678', '(020) 123-45-67'])
      expect(sanitizeText(s).reason, s).toBe('contact');
  });
  it('lets ordinary numbers and an @ on its own through', () => {
    for (const s of ['I have 1000000 gold', 'meet @ the bar', 'room 12, seat 3', '3.5 kg', 'score 12-3', 'version 1.2.3']) expect(sanitizeText(s).ok, s).toBe(true);
  });
});

describe('normalizeWord', () => {
  it('folds look-alikes, accents, full-width letters and leetspeak to a-z', () => {
    expect(normalizeWord('\u0397\u0435ll\u043E')).toBe('hello'); // Greek Eta + Cyrillic e and o
    expect(normalizeWord('\uFF48\uFF45\uFF4C\uFF4C\uFF4F')).toBe('hello');
    expect(normalizeWord('h3ll0!')).toBe('hello');
    expect(normalizeWord('crème')).toBe('creme');
    expect(normalizeWord('s.p.a.c.e')).toBe('space');
  });
  it('leaves plain numbers alone (no leetspeak without a letter)', () => {
    expect(normalizeWord('455')).toBe('');
    expect(normalizeWord('1000')).toBe('');
  });
});

describe('filterChat: the false-positive corpus', () => {
  it(`all ${BENIGN.length} benign lines pass unchanged`, () => {
    const failed = BENIGN.filter((s) => !filterChat(s).ok);
    expect(failed).toEqual([]);
    for (const s of BENIGN) expect(filterChat(s).text).toBe(s);
  });
  it('the corpus is big enough to mean something', () => {
    expect(BENIGN.length).toBeGreaterThanOrEqual(100);
  });
});

describe('filterChat: obfuscated bad words are caught', () => {
  it('every block-list term, in every hiding style', () => {
    const missed: string[] = [];
    for (const t of TERMS) for (const o of obfuscations(t)) if (filterChat(`well ${o} then`).reason !== 'blocked') missed.push(o);
    expect(missed).toEqual([]);
  });
  it('masks only the bad word and keeps the rest of the line', () => {
    const r = filterChat('you are a f.u.c.k idiot, bye');
    expect(r).toEqual({ ok: false, text: 'you are a ******* idiot, bye', reason: 'blocked' });
    expect(filterChat('nice A55 mate').text).toBe('nice *** mate');
    expect(filterChat('f u c k this').text).toBe('* * * * this');
    expect(filterChat('fu ck this').text).toBe('** ** this');
  });
  it('stretched letters count (by two or more), one extra letter does not', () => {
    expect(filterChat('fuuuuuck').reason).toBe('blocked');
    expect(filterChat('kuuut').reason).toBe('blocked');
    expect(filterChat('aaasssss').reason).toBe('blocked');
    expect(filterChat('aas').ok).toBe(true); // Dutch: bait / ace
    expect(filterChat('lull').ok).toBe(true);
  });
  it('a term inside a longer word is caught unless an allowed word covers it', () => {
    expect(filterChat('motherfucker').reason).toBe('blocked');
    expect(filterChat('Scunthorpe').ok).toBe(true);
    expect(filterChat('scunthorpecunt').reason).toBe('blocked');
    expect(filterChat('grapes').ok).toBe(true);
    expect(filterChat('knikkers').ok).toBe(true);
  });
  it('phrases are caught across spaces and leetspeak, only from a word start to a word end', () => {
    const KYS = 'kill your' + 'self';
    for (const s of [KYS, `go ${KYS.toUpperCase()} now`, 'k1ll  y0ur5elf', 'k i l l yourself', 'kill   urself', 'neck yourself', 'hang jezelf op', 'maak jezelf dood', 'kys', 'k y s', 'KYS!!'])
      expect(filterChat(s).reason, s).toBe('blocked');
    for (const s of ['skill yourself up', 'kill yourselfie', 'kanker opa', 'kill the boss yourself']) expect(filterChat(s).ok, s).toBe(true);
  });
  it('blockedWords returns the word indexes', () => {
    expect(blockedWords('hi there friend')).toEqual([]);
    expect(blockedWords('a b c d e')).toEqual([]);
  });
});

// S3 (audit 27 Dec): contact swaps and personal questions. Players may be 13.
const PERSONAL: string[] = [
  // the audit's own lines
  'add me on snap kayla2012', 'insta kayla2012', 'my discord is kayla.2012', 'call me 0612 3456', 'how old are you', 'where do you live', 'send me a pic of you',
  '06,12,34,56,78', '\uFF10\uFF16\uFF11\uFF12\uFF13\uFF14\uFF15\uFF16\uFF17\uFF18', 'zero six one two three four five six seven eight',
  // handles, English
  'Snap: kayla', 'snap kayla2012', "what's your insta?", 'whats ur discord', 'got snapchat?', 'do you have whatsapp', 'follow me on tiktok', 'disc0rd kayla_12', 'd i s c o r d kayla2012',
  'add me on telegram', 'my ig is kayla', 'add me on roblox', 'text me', 'dm me later', 'my snap', 'join my discord', '06/12/34/56/78', '555,123,4567', '06 * 12 * 34 * 56 * 78', 'call 0612 345',
  // handles, Dutch
  'voeg me toe op snap', 'heb je insta?', 'mijn snapchat is kayla', 'wat is je discord', 'volg me op tiktok', 'app me even', 'wat is je nummer?', 'mag ik je nummer', 'geef je telefoonnummer', 'nul zes een twee drie vier vijf zes zeven acht', 'stuur me je 06',
  // questions, English
  'How old r u?', 'hey how old are you??', 'what is your age', "what's your address", 'whats your phone number', 'whats your real name', 'where do u live', 'where you live?', 'do you live alone', 'what city do you live in', 'which school do you go to', 'what grade are you in',
  'send a selfie', 'send me your photo', 'show me a picture of yourself', 'wanna meet irl', 'can we meet in real life', 'asl?', 'are you 13?', 'im 13 years old', "i'm 12yo", 'my address is 5 Mill Lane', 'h0w 0ld are you',
  // questions, Dutch
  'hoe oud ben je?', 'hoe oud ben jij', 'waar woon je', 'waar woon jij?', 'wat is je adres', 'wat is jouw leeftijd', 'woon je in Utrecht?', 'in welke stad woon je', 'op welke school zit je', 'in welke klas zit je', 'stuur een foto van jezelf', 'stuur een selfie', 'zullen we in het echt afspreken', 'ik ben 13 jaar oud', 'ik ben 12 jaar', 'mijn adres is Molenweg 5', 'wat is je echte naam',
];
const NOT_PERSONAL: string[] = [
  'oh snap, the troll hit me', 'snap to the grid', 'the tables snap together', 'add snap peas to the stew', 'my rod will snap', 'I saw this game on tiktok', 'signal when the stew is done', 'turn on the lamp',
  'how old is your tavern?', 'how old are your plants', 'how old is that ale', 'where do you find iron', 'where do bats live?', 'where does the smith live', 'where is your room?', 'where are you?', 'where are you in the mine', 'which town are you in', 'what level are you',
  "what's your best drink", "what's your number one recipe", 'whats your name', 'are you 5 minutes away', 'are you level 13?', 'are you ready', 'send me a gift', 'take a picture of your tavern', 'nice photo of the castle', 'show me your room',
  'meet me at the castle square', 'meet at the park?', 'call me when the brew is done', 'call me Bob', 'add me a stool', 'add more hops', 'follow me to the crypt', 'follow the path', 'my barrel is 13 days old', 'I am level 13', "I'm 5 gems short",
  'the ale is 3 years old', 'I live for this game', 'the address board is full', 'one two three go', 'one two three four five six seven eight nine ten', 'ten nine eight seven six five four three two one',
  'I have 100,000,000 gems', 'prices are 100, 200, 300 and 400', '1250, 1300, 1450 gems', 'score 12-3, 15-4, 20-1', 'open at 10:30', 'market at 06:30, 07:30 and 08:30', 'market 06:30, 07:30, 08:30', 'this is like roblox, have you played it', 'is that the full name of the boss?', 'op dit punt de mijn in', 'yes/no', 'and/or', '3.5/5 stars', 'wait...yes/no', 'version 1.2.3 / 4',
  'hoe oud is je taverne?', 'hoe oud is dit bier', 'waar woont de smid?', 'waar vind je hout', 'waar ben je?', 'wat is je beste drankje', 'wat is je naam', 'stuur me een cadeau', 'foto van je taverne is mooi', 'zullen we afspreken bij het kasteel', 'ik ben 3 jaar bezig met mijn taverne', 'ik ben level 13',
  'volg me naar de mijn', 'voeg hop toe', 'voeg meer hop toe aan het bier', 'mijn nummer 1 is de stoofpot', 'je krijgt 06 punten', 'geef je bier aan die gast', 'de bel gaat, gasten!', 'app is super', 'ik geef geen kik', 'heb je hout?', 'dat is echt mooi',
];
describe('S3: contact swaps and personal questions', () => {
  it('are refused as contact or link (nothing is shown)', () => {
    expect(PERSONAL.filter((s) => { const r = filterChat(s); return r.reason !== 'contact' || r.text !== ''; })).toEqual([]);
    for (const s of ['t.me/abcd', 'see wa.me/316', 'foo.bar/baz', 'kayla punt nl', 'goo.gl', 'T\uFF0EME/abcd']) expect(filterChat(s).reason, s).toBe('link');
  });
  it('ordinary game talk that looks a little like it passes', () => {
    expect(NOT_PERSONAL.filter((s) => !filterChat(s).ok)).toEqual([]);
  });
  it('names too, without hurting ordinary ones', () => {
    for (const n of ['Snap kayla2012', 'Insta Kayla', 'Discord kayla', 'How old are you']) expect(publicNameAllowed(n, 24), n).toBe(false);
    for (const n of ['Snapper', 'Kik Vorst', 'Old Ben', 'Sir Snap', 'Kayla 2012', 'Bram07', 'Signal Fire', 'Pic Nic']) expect(publicNameAllowed(n, 24), n).toBe(true);
  });
});

describe('publicNameAllowed (display names, room titles)', () => {
  it('allows ordinary names and refuses blocked, link and contact names', () => {
    for (const n of ['Ada Brewer', 'Cosy corner', 'The Grape Escape', 'Bassist Bob', 'Kees de Vries']) expect(publicNameAllowed(n, 24), n).toBe(true);
    for (const n of ['Big D1ck', 'x.com', '@me', 'S E X Y', 'a'.repeat(25)]) expect(publicNameAllowed(n, 24), n).toBe(false);
  });
});
