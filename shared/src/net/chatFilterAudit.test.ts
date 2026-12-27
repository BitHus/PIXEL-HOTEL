import { describe, expect, it } from 'vitest';
import { filterChat } from './chatFilter.ts';

// The chat filter review of 27 Dec, both ways: game talk that must pass, and contact swaps or personal questions that must be refused.
// Players may be 13. The older lists are in chatFilter.test.ts: a change to the filter runs both.

const PASS: string[] = [
  // Numbers: gem amounts, dates, opening hours, scores
  '500, 750, 1000 gems', 'prices are 100 200 300', 'I have 100.000.000 gems', 'I have 123.456.789 gems', '125 250 375 gems', '100 000 000 gems', 'event on 27-12-2026 20:00', 'event on 27-12-2026 20.00', 'markt 27.12.2026 08:30',
  'open 06.30, 07.30, 08.30', 'open 06.30 en 07.30', '+100 +150 +200 xp', 'one two one two one two one two', 'oh 500 750 1000 gems', '3x4 blocks', '10x20x30', 'ten twenty thirty forty fifty', 'two four six eight ten twelve',
  'ik heb 1.250.000 gems', 'verkoop voor 500, 750, 1000 gems', 'level 10 20 30 40 50', '5000 gems for the lock', 'fifteen twenty thirty fifty',
  // Full stops without a space, @ as "for"
  'de stoofpot is klaar.de gasten komen', 'ok.be right back', 'be here at 8 on the dot be quick', 'selling hops @5 gems', 'hops @5', 'wait.me too', 'nice.live music tonight',
  // Close to a personal question
  'what level are you? 12?', 'op welk level ben je, 12?', 'how are you 2?', 'where are you 2?', 'are you level 14', 'ben je level 13?', 'im level 12', 'ik ben level 12', 'im on floor 13', 'im 5', 'level 13', 'you need level 12', 'I got 13 fish here',
  'hoe oud zijn je planten?', 'hoe oud zijn jullie vaten?', 'hoe oud is die wijn', 'how old are your barrels', 'how old rum is best',
  'do you live in the castle?', 'do you live near the mine?', 'woon je in het kasteel?', 'woon je op het strand?', 'which place do you go to for iron?', 'where is this fish from', 'where are you', 'which town are you in', 'whats your land like',
  'nice photo of you at the castle', 'mooie foto van jou bij het kasteel', 'send me a picture of your tavern', 'stuur een foto van je taverne', 'take a pic', 'turn your camera to the left',
  'did you meet the Bone King for real?', 'ik wil een otter in het echt zien', 'at 8 pm me and Sam go fishing', 'asl je wilt help ik', 'meet me at the park', 'come to my house', 'what are you wearing', 'dont tell the troll', 'happy birthday',
  // Close to an app
  'insta kill!', 'insta grow', 'have you seen that tiktok?', 'heb je die tiktok gezien?', 'I got this idea from tiktok', 'my signal is bad', 'got signal?', 'watch your steam', 'wait for me on signal', 'oh snap lvl20 already', 'oh snap: the rope broke', 'oh snap 100gems',
  'whats your table number', "what's your number one recipe", 'get your number one ale here', 'I played minecraft before', 'is this on youtube', 'talk to the smith', 'go to another room',
  // More everyday lines
  'I have 13 gems left', 'we need 12 more bricks', 'sell 10 for 100', 'table 12 is for you', 'are you at floor 12', 'you can have my old rod', 'my number of plants is 13', 'the number is 7', 'what number is on the door', 'meet the Bone King', 'we meet at the mine',
  'show me the photo mode', 'I like the picture on your wall', 'tell the guests we are open', 'do you have a spare pickaxe', 'heb je een hengel', 'ben je klaar', 'ben je er al', 'waar kom je die vis vandaan halen', 'the troll is from the crypt', 'where did you get that hat',
  'ik zet je bier aan de bar', 'this ale is aged 12 days', 'what age is this wine', 'ik heb 12 hop en 13 mout', 'geef me 100 gems', 'trade 50 hops for 200 gems', 'lvl 12 now', 'the bar opens at 8', 'we live in a castle', 'who is from the hotel', 'im from the other room',
  // Block list
  'ho, er zit een trol!', 'pik een stoel en ga zitten', 'ik heb een schraper nodig',
];

const REFUSE: string[] = [
  // Number
  'can i have your number', 'can i get ur number', 'gimme your number', 'what is your number pls', 'your number?', 'mag ik je nummer hebben', 'kan ik je nummer krijgen', 'can i have your phone number', 'wat is je nummer aub',
  '06x12x34x56x78', '06 twaalf 34 56 78', 'nul zes twaalf vierendertig zesenvijftig achtenzeventig', '06.12.34.56.78', '555,123,4567', '612.345.678', '06-12-2034-56', '06-12-2034 56', 'call me 500 750 1000', '+31 612 345 678', 'open 06.12, 34.56, 78.90',
  // Social handles
  'find me on insta', 'look me up on insta', 'hmu on discord', 'zoek me op insta', 'im kayla on insta', 'snapchat: kayla rose', 'my snap chat is kayla', 'my whats app', 'heb je whats app', 'add me on snapp', 'hmu on snap', 'im kayla on snap',
  'my gmail is kayla2012', 'add me on fortnite', 'add me on messenger', 'my twitch is kayla', 'my minecraft name is kayla2012', 'add me on signal', 'my steam is kayla', 'whats ur @', 'whats your @?', 'do you have a discord', 'can i have your snap', 'mag ik je insta naam',
  'can we talk on another app', 'zullen we ergens anders praten', 'my signal is kayla2012', 'hey snap: kayla', '@kayla12', '@12kayla',
  // Age
  'are you like 13', 'r u 13 or 14', 'are you thirteen', 'are you under 18', 'u 13?', 'ben je al 13', 'ben je dertien', 'ben je 13?', 'hoe oud b je', 'hoe oud zijn jullie', 'your age?', 'ur age', 'leeftijd?', 'age?', 'how old are yall', 'how old is everyone here',
  'when were you born', 'when is your birthday', 'whens ur bday', 'wanneer ben je jarig', '13 f here', '14f', 'im 13', 'ik ben 13', 'asl', 'asl pls',
  // Home and school
  'where are you from', 'where u from', 'waar kom je vandaan', 'whats your city', 'in which city u live', 'what country are you from', 'what school you go to', 'which school are you at', 'in welke klas zitten jullie', 'do you live in Utrecht', 'woon je in mijn buurt',
  // Pictures and camera
  'send me a pic', 'send pic', 'send pics', 'send a pic pls', 'stuur een foto', 'stuur eens een foto', 'face reveal?', 'show your face', 'laat je gezicht zien', 'turn on your cam', 'turn your camera on', 'zet je camera aan', 'send me a pic of you at the beach', 'got a pic of you?', 'pic of you?',
  // Meeting and secrets
  'can we meet after school', 'lets meet outside the game', 'buiten het spel afspreken', 'in t echt afspreken', "in 't echt afspreken", 'ik wil je in het echt zien', 'can we meet for real', 'wanna meet up in person',
  'dont tell your parents', "don't tell your mom", 'are your parents home', 'zijn je ouders thuis', 'vertel het niet aan je ouders', 'do you have a boyfriend', 'heb je verkering',
  // Without spaces
  'howoldareyou', 'wheredo u live', 'hoeoud ben je',
];

describe('chat filter review 27 Dec', () => {
  it('game talk passes', () => {
    expect(PASS.map((s) => [s, filterChat(s).reason]).filter(([, r]) => r !== null)).toEqual([]);
  });
  it('contact swaps and personal questions are refused and nothing is shown', () => {
    expect(REFUSE.filter((s) => { const r = filterChat(s); return r.reason !== 'contact' || r.text !== ''; })).toEqual([]);
  });
  it('links stay refused', () => {
    for (const s of ['kayla.be', 'kayla.me', 'kayla.fr', 'visit kayla.shop for more', 'kayla.shop/x', 'www.kayla.de now', 'kayla dot gg', 'kayla (dot) be', 'my kayla.com is open']) expect(filterChat(s).reason, s).toBe('link');
  });
});
