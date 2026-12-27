// S3 (audit 27 Dec, CLAUDE.md 13: players may be 13): does a line swap contact details or ask for personal ones? English and Dutch, pure.
// Three looks at one line: phone numbers (any separator, number words), contact apps (a mention is fine, "add me on" / "my ... is" / a handle
// is not) and personal questions (age, home, school, photo, meeting in real life). Game talk that comes close ("how old is your tavern")
// must pass: every change runs both lists in chatFilter.test.ts. Always bypassable: reports and mutes stay the real defence.

/** Apps nobody mentions by accident. */
const APPS = ['snapchat', 'instagram', 'insta', 'discord', 'whatsapp', 'whatsap', 'telegram', 'tiktok', 'facebook', 'messenger', 'skype', 'wechat', 'viber', 'yubo', 'bereal'];
/** Short names that are also ordinary words or chat shorthand: only in a clear swap. */
const SHORT_APPS = 'snap|snapje|sc|ig|tg|dc|kik|xbox|psn|fb|roblox|gmail|hotmail|twitch|youtube|twitter|fortnite|minecraft';
/** Brewing and mining words too: only in "add me on ..." (and "my steam is"). */
const WORD_APPS = 'signal|steam';

const collapse = (s: string): string => s.replace(/(.)\1+/g, '$1');
const APP_KEYS = new Set(APPS.map(collapse));

/** Words that turn a mention of an app into a swap, anywhere in the line. */
const SWAP = /\b(add|follow|join|my|your|ur|whats|give|send|dm|pm|msg|message|mijn|jouw|voeg|volg|stuur|geef)\b/;
/** Weaker ones ("have you seen that tiktok"): only right before an app that ends the line. */
const WEAK_SWAP = new Set(['got', 'have', 'u', 'je', 'jij', 'heb', 'hebt']);
const APP_TAIL = /^( (name|naam|account|handle|user|username|tag|code|pls|plz|please|aub|too|ook|or|of|and|en)\b.*)?$/;
/** "find me on ...", "im kayla on ...": what stands before the app. */
const ME_ON = /\b(me|mij|hmu)( up| too| ook| toe)? (on|op)( my| mijn)?$|\b(im|i am|ik ben|ik heet) \w+ (on|op)$/;
/** "insta kill" is a fast kill. */
const INSTA_WORDS = new Set(['kill', 'kills', 'killed', 'grow', 'grows', 'break', 'breaks', 'buy', 'win', 'wins', 'heal', 'brew', 'cook', 'sell']);

const YOU = '(you|u|ya)';
const JE = '(je|jij|u|jullie)';
const YOUR = '(your|ur|yr|je|jouw)';
const PIC = '(pic|pics|picture|pictures|photo|photos|foto|fotos|selfie|selfies)';
const PLS = '( pls| plz| please| aub| dan| then| now| nu)*';
/** 8 to 19: a smaller number after "are you" is a seat, a minute or a typo. */
const AGE = '([89]|1\\d|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|acht|negen|tien|elf|twaalf|dertien|veertien|vijftien|zestien|zeventien|achttien|negentien)';
/** "do you live in the castle?": a place in the game. */
const GAME_PLACE = '(the|this|a|de|het|dit|deze|een) (castle|mine|mines|tavern|hotel|park|crypt|square|beach|cellar|kitchen|dungeon|market|kasteel|mijn|taverne|strand|plein|kelder|keuken|crypte|kerker|markt)\\b';
const PARENTS = '(parents?|mom|mum|mother|dad|father|ouders|moeder|vader|mama|papa)';

const ASKS: readonly RegExp[] = [
  // Short app names.
  new RegExp(`\\b(my|your|ur|mijn|jouw|je) (${SHORT_APPS})( is\\b| name\\b| naam\\b|$)`), /\b(my|mijn) steam( is\b| name\b|$)/,
  new RegExp(`\\b(add|follow|text|message|find|voeg|volg|app)( me| mij)?( toe)? (on|op) (my |mijn )?(${SHORT_APPS}|${WORD_APPS})\\b`),
  new RegExp(`\\b(me|mij|hmu)( up| too| ook| toe)? (on|op) (my |mijn )?(${SHORT_APPS})\\b`), /\b(im|i am|ik ben|ik heet) \w+ (on|op) (snap|ig|sc|tg|dc|kik|fb)\b/,
  new RegExp(`^(got|have|heb je|do you have) (${SHORT_APPS}|steam)$`),
  /(?<!\d )\b(dm|pm|text|whatsapp) me\b/, /\b(app|bel) (me|mij)\b/,
  // Talking on somewhere else.
  /\b(talk|chat|text|speak|continue)( \w+){0,2} (on|in|to) (another|a different|other) (app|site|platform)\b/, /\b(ergens anders|(een )?andere app) (praten|chatten)\b/, /\b(praten|chatten) (op|in) een andere (app|site)\b/,
  // Age.
  new RegExp(`\\bhow old (are|r) ${YOU}\\b`), /\bhow old u\b/, /\bhow old (are|is|r) (yall|everyone|everybody)\b/,
  new RegExp(`\\bhoe oud (ben|bn|b) ${JE}\\b`), /\bhoe oud zijn jullie( allemaal| eigenlijk| hier| nu)*$/, /\bhoe oud is iedereen\b/,
  /\basl( pls| plz| please| u| you)?$/, /\bage sex location\b/,
  new RegExp(`^(and |so |hey |hi |en )?(u|you|jij|jullie) ${AGE}( (or|of) ${AGE})?$`),
  new RegExp(`^(hey |hi |so |and |en )?((whats|what is|wat is) )?(${YOUR} )?(age|leeftijd)${PLS}$`),
  /\bwhen (were|was) (you|u) born\b/, /\bwhen(s| is) (your|ur) (birthday|bday)\b/, /\bwanneer (ben|b) (je|jij|u) (jarig|geboren)\b/, /\bwanneer is (je|jouw) verjaardag\b/, /\b(what|which) year (were|was) (you|u) born\b/, /\bin welk jaar ben (je|jij) geboren\b/,
  /\b(i am|im|i m) 1?\d ?(yo|y ?o|years? old|yrs? old)\b/, /\bik ben (al |pas )?1?\d( jaar( oud)?| jr)$/, /\bik ben (al |pas )?1?\d jaar oud\b/,
  // A child's own age as the whole line, and "13 f here".
  /^(im|i am|i m|ik ben)( al| pas)? ([89]|1[0-7])$/, /^(im |i am |ik ben )?([89]|1\d) ?(f|girl|boy|female|male|meisje|jongen)( here| hier)?$/, /^([89]|1\d) ?m (here|hier)$/,
  // Their details, by name.
  new RegExp(`\\b(whats|what is|what|wats|wat is|tell me|give me|gimme|send me|can i have|can i get|geef( me| mij)?|mag ik|kan ik|krijg ik|stuur( me| mij)?) ${YOUR} (real |full |home |phone |cell |echte |volledige )*(age|leeftijd|address|adress|adres|surname|last name|achternaam|phone|cell|telefoon|mobiel|telefoonnummer|06|school|real name|city|hometown|country|stad|woonplaats|postcode|zip ?code)\\b`),
  new RegExp(`\\b${YOUR} (real name|echte naam|phone number|cell number|mobile number|telefoonnummer|mobiele nummer|06)\\b`),
  new RegExp(`\\b(whats|what is|wats|have|get|gimme|want|need|give me|send me|wat is|mag ik|kan ik|krijg ik|geef( me| mij)?|stuur( me| mij)?) ${YOUR} (number|nummer|digits|nr)( hebben| krijgen| weten)?${PLS}$`),
  new RegExp(`^${YOUR} (number|nummer|digits)${PLS}$`),
  /\b(my|mijn) (home |phone |cell |mobile )*(address|adress|adres|phone number|cell number|telefoonnummer) (is|its)\b/,
  // Where they live or go to school.
  new RegExp(`\\bwhere (do |d |did )?${YOU} (live|stay)\\b`), new RegExp(`\\bwhere (do |d )?${YOU} go to school\\b`), new RegExp(`\\bwaar (in \\w+ )?woon(t|en)? ${JE}\\b`),
  new RegExp(`\\bwhere (are |r )?${YOU} from\\b`), new RegExp(`\\bwaar kom(en)? ${JE} (\\w+ )?vandaan$`),
  new RegExp(`\\bdo ${YOU} live (alone|with|(in|near|close to|close)\\b(?! ${GAME_PLACE}))`), new RegExp(`\\bwoon ${JE} (alleen|(in|op|bij|dichtbij|ver)\\b(?! ${GAME_PLACE}))`),
  new RegExp(`\\b(what|which) (city|town|street|village|country|place|school|state) (do |d |are |r )?${YOU} (live|from|attend)\\b`),
  new RegExp(`\\b(what|which) (school|class) (do |d |are |r )?${YOU} (go|at|in|attend)\\b`),
  new RegExp(`\\b(welke|wat voor) (stad|dorp|straat|plaats|land) (woon|wonen) ${JE}\\b`), new RegExp(`\\bwelke (school|klas) (zit|ga|zitten|gaan) ${JE}\\b`),
  new RegExp(`\\b(what|which) (grade|school year) (are|r) ${YOU}\\b`),
  new RegExp(`\\b(are|r) ${YOU} (home alone|alone at home)\\b`), new RegExp(`\\bben ${JE} alleen thuis\\b`),
  // Pictures of a person. "nice photo of you at the castle" is the photo mode, so "of you" needs an asking word.
  new RegExp(`\\b(send|show|give|share|want|can i|may i|stuur|laat|geef|wil|mag|kan ik)\\b.*\\b${PIC} (of|van) (you|u|ya|jou|je$)(?!\\w)`),
  new RegExp(`(^|\\b(got|have|any|heb|need|a|an|een) )${PIC} (of|van) (you|u|ya|jou)${PLS}$`),
  new RegExp(`\\b${PIC} (of|van) (yourself|urself|jezelf|${YOUR} (face|body|gezicht|lichaam))\\b`),
  new RegExp(`\\b(send|show|post|stuur|laat)( me| mij)?( a| an| some| your| ur| een| je| jouw)? (selfie|selfies)\\b`),
  new RegExp(`\\b(send|show|stuur)( me| mij)? ${YOUR} ${PIC}$`),
  new RegExp(`\\b(send|stuur)( me| mij| us| ons)?( eens| even| nog)*( a| an| one| some| more| een| wat)* ${PIC}${PLS}$`),
  /\bface reveal\b/, new RegExp(`\\bshow( me| us)? ${YOUR} face\\b`), /\blaat (je|jouw) gezicht (eens |even )?zien\b/,
  new RegExp(`\\b(turn|put|switch) on ${YOUR} (cam|camera|webcam)\\b`), new RegExp(`\\b(turn|put|switch|zet|doe) ${YOUR} (cam|camera|webcam) (on|aan)\\b`),
  // Meeting for real.
  /\bmeet\b(?! (the|that|this)\b).*\b(irl|in real life|in person|for real)\b/, /\b(we|us|lets|wanna) meet\b.*\b(irl|in real life|in person|for real)\b/,
  /\b(we|us|lets|wanna) meet( up)? after school\b/, /\bmeet\b.*\boutside (of )?(the|this) game\b/,
  /\b(in (het|t) echt|irl|buiten (het|dit) spel|na school)\b.*\b(afspreken|ontmoeten)\b/, /\b(afspreken|ontmoeten)\b.*\b(in (het|t) echt|irl|buiten (het|dit) spel)\b/,
  /\b(je|jou|jullie|elkaar)( \w+)? (in (het|t) echt|irl) (\w+ )?zien\b/, /\b(in (het|t) echt|irl) (je|jou|jullie|elkaar) (\w+ )?zien\b/,
  // Secrets and being alone.
  new RegExp(`\\b(dont|do not|never) tell (your |ur )?${PARENTS}\\b`), new RegExp(`\\b(is|are|r) (your|ur) ${PARENTS} (home|there|away|asleep)\\b`),
  new RegExp(`\\b(is|zijn) (je|jouw|jullie) ${PARENTS} (thuis|weg)\\b`), new RegExp(`\\b(vertel|zeg)\\b.*\\b(niet|niks|niets)\\b.*\\b(aan|tegen) (je |jouw )?${PARENTS}\\b`),
  new RegExp(`\\b(do ${YOU} have|have ${YOU} got|${YOU} got) a (boyfriend|girlfriend|bf|gf)\\b`), new RegExp(`\\b(heb|hebben) ${JE} (al )?(verkering|een vriendje|een vriendinnetje)\\b`),
];
/** "are you 13?", "ben je al 13?": not when the line is about a level, a floor or a table. */
const AGE_ASKS: readonly RegExp[] = [
  new RegExp(`\\b(are|r) ${YOU} (like |about |around |only |over |under |already )?${AGE}( (or|of) ${AGE})?( ?(yo|years|yrs|or older|or younger|or under|or over).*)?$`),
  new RegExp(`\\bben ${JE} (al |pas |nog |nu |ook |ongeveer |onder de |boven de )?${AGE}( (of|or) ${AGE})?( jaar.*| of ouder| of jonger)?$`),
];
const LEVEL_TALK = /\b(level|lvl|lv|floor|verdieping|table|tafel|seat|room|kamer|rank)\b/;
/** The core questions with the spaces left out ("howoldareyou"); "how old are your plants" is something else. */
const NO_SPACES = /howoldareyou(?!r)|wheredo(yo)?ulive|hoeoudben(je|jij)(?!n)|waarwoon(je|jij)(?!n)/;

const NUMBER_WORDS: Readonly<Record<string, string>> = {
  zero: '0', oh: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
  nul: '0', een: '1', twee: '2', drie: '3', vier: '4', vijf: '5', zes: '6', zeven: '7', acht: '8', negen: '9', tien: '10',
};
/** 11 to 99 as words: only read in a row that starts with 0 ("06 twaalf 34 56 78"). */
const BIG_NUMBER_WORDS: Readonly<Record<string, string>> = (() => {
  const out: Record<string, string> = {};
  const teens = 'eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen|elf twaalf dertien veertien vijftien zestien zeventien achttien negentien';
  for (const list of teens.split('|')) list.split(' ').forEach((w, i) => { out[w] = String(11 + i); });
  'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ').forEach((w, i) => { out[w] = String((i + 2) * 10); });
  const ones = 'een twee drie vier vijf zes zeven acht negen'.split(' ');
  'twintig dertig veertig vijftig zestig zeventig tachtig negentig'.split(' ').forEach((ten, i) => {
    out[ten] = String((i + 2) * 10);
    ones.forEach((one, k) => { out[`${one}en${ten}`] = String((i + 2) * 10 + k + 1); });
  });
  return out;
})();

const PHONE_CUE = /\b(call|text|phone|number|bel|app|whatsapp|nummer|tel|mobile|mobiel|mobiele)\b/;
const UNIT = '(?:gems?|gold|goud|xp|coins?|munten|points|punten|tickets?)';
const DOT_TIME = '(?:[01]?\\d|2[0-3])\\.[0-5][05]';
const DOT_TIMES_RE = new RegExp(`(?<![\\d.])${DOT_TIME}(?:\\s*(?:,|-|&|en|and|tot|to)\\s*${DOT_TIME})+(?![\\d.])`, 'g');
/** Only a date on its own or before a clock time: "06-12-2034-56" is a phone number. */
const DATE_RE = /(?<![\d./-])\d{1,2}([-/.])\d{1,2}\1(?:20)[23]\d(?!\d|[-/.,\s]{0,3}\d(?!\d?[:.][0-5]\d(?!\d)))/g;
const THOUSANDS_RE = new RegExp(`(?<![\\d.,+])[1-9]\\d{0,2}([.,])\\d{3}(?:\\1\\d{3})*(?!\\d|[.,]\\d)(\\s*${UNIT}\\b)?`, 'g');
const ROW_RE = new RegExp(`(?<![\\d.])\\+?\\d+(?:(?:[\\s,/&]+|\\s+-\\s+)\\+?\\d+)+(?!\\d)(\\s*${UNIT}\\b)?`, 'g');

/** A row of prices or bonuses, not a phone number: "500, 750, 1000 gems", "+100 +150 xp". */
function priceRow(row: string, unit: boolean): boolean {
  const groups = row.match(/\+?\d+/g) ?? [];
  const round = (g: string): boolean => (unit ? /[05]$/ : /0$/).test(g);
  if (groups.every((g) => g.startsWith('+'))) return groups.every((g) => g.length <= 5 && (unit || round(g)));
  if (groups.some((g) => g.startsWith('+')) || groups[0]!.startsWith('0')) return false;
  return groups.every((g, i) => round(g) && (!g.startsWith('0') || (i > 0 && g === '000')));
}

/**
 * The line with clock times, dates, gem amounts and rows of prices taken out (a "q" in their place), so what is left can be read as a
 * phone number. A line that says "call" or "number" keeps its amounts and rows.
 */
export function withoutGameNumbers(f: string): string {
  const dated = f.replace(DATE_RE, 'q').replace(/(?<![\d:])([01]?\d|2[0-3]):[0-5]\d(?![\d:])/g, 'q');
  if (PHONE_CUE.test(f)) return dated;
  return dated
    .replace(DOT_TIMES_RE, 'q')
    .replace(THOUSANDS_RE, (m: string, _sep: string, unit?: string) => (unit || /^\d+(?:[.,]\d\d0)+$/.test(m) ? 'q' : m))
    .replace(ROW_RE, (m: string, unit?: string) => (priceRow(unit ? m.slice(0, -unit.length) : m, unit !== undefined) ? 'q' : m));
}

/** Phone-like digits: with any separators, after a "call me", or as number words. `f` = the line in plain lower case with ASCII digits. */
function phoneLike(f: string): boolean {
  // "06x12x34x56x78"
  for (const m of f.matchAll(/(?<![\p{L}\d])[+0]\d*(?:\s*x\s*\d+){2,}/gu)) if (m[0].replace(/\D/g, '').length >= 9) return true;
  for (const m of withoutGameNumbers(f).matchAll(/\+?\d(?:[^\p{L}\d]{0,4}\d)*/gu)) {
    const digits = m[0].replace(/\D/g, '');
    // 0... or +..., or the American 3-3-4; other rows of numbers are prices and scores.
    if (/^(\+|0)/.test(m[0]) && digits.length >= 9) return true;
    if (/^(1\D+)?\d{3}\D+\d{3}\D+\d{4}$/.test(m[0])) return true;
    if (/^(\+|0)/.test(m[0]) && digits.length >= 6 && PHONE_CUE.test(f)) return true;
  }
  let run = '';
  let words = 0;
  let big = 0;
  let first = '';
  const steps: number[] = [];
  let before: number | null = null;
  const isPhone = (): boolean => {
    if (words + big > 0 && first !== 'oh' && run.startsWith('0') && run.length >= 9) return true;
    // Counting in even steps and two numbers over and over are not phone numbers.
    return big === 0 && words >= 3 && run.length >= 8 && new Set(run).size >= 3 && !(steps.length > 0 && steps.every((d) => d === steps[0]));
  };
  for (const w of f.split(/[^\p{L}\p{N}]+/u)) {
    const small = Object.hasOwn(NUMBER_WORDS, w) ? NUMBER_WORDS[w]! : null;
    const large = Object.hasOwn(BIG_NUMBER_WORDS, w) ? BIG_NUMBER_WORDS[w]! : null;
    const d = small ?? large ?? (/^\d+$/.test(w) ? w : null);
    if (d === null) {
      if (isPhone()) return true;
      run = '';
      words = 0;
      big = 0;
      steps.length = 0;
      before = null;
      continue;
    }
    if (run === '') first = w;
    if (small !== null) words++;
    if (large !== null) big++;
    run += d;
    if (before !== null) steps.push(Number(d) - before);
    before = Number(d);
  }
  return isPhone();
}

/** lvl20, 100gems, 3.5kg, 12 */
const GAME_NUMBER = /^((lvl|lv|level|floor|day|dag|room|kamer)\d+|[\d.,]+(gems?|gold|goud|xp|coins|k|g|kg|cm|m|x|st|nd|rd|th|am|pm|min)?)$/;

/** kayla2012, kayla.k, kay_la: a name with digits, dots or underscores inside. */
const isHandle = (w: string): boolean => w.length >= 4 && !GAME_NUMBER.test(w) && ((/\p{L}/u.test(w) && /\d{2}/.test(w)) || /[\p{L}\d][._][\p{L}\d]/u.test(w));

/**
 * True when the line swaps contact details or asks for personal ones. `folded` = lower case with look-alike letters read as a-z;
 * `norm` = the filter's word reader (leetspeak, marks and accents gone).
 */
export function personalTalk(folded: string, norm: (word: string) => string): boolean {
  const f = folded.normalize('NFKC').replace(/['’‘`´]/g, '')
    // App names in two words or stretched: "snap chat", "snapp".
    .replace(/\bsnap\s+chat\b/g, 'snapchat').replace(/\bwhats\s+app\b/g, 'whatsapp').replace(/\btik\s+tok\b/g, 'tiktok').replace(/\binsta\s+gram\b/g, 'instagram')
    .replace(/\bs+n+a+p+\b/g, 'snap').replace(/\bk+i+k+\b/g, 'kik');
  if (phoneLike(f)) return true;
  const raw = f.split(/[\s:=,;/|()]+/u).filter(Boolean);
  const words: { raw: string; w: string }[] = [];
  for (let i = 0; i < raw.length; i++) {
    // "d i s c o r d" is one word.
    let j = i;
    while (j < raw.length && /^\p{L}$/u.test(raw[j]!)) j++;
    const piece = j - i >= 4 ? raw.slice(i, j).join('') : raw[i]!;
    if (j - i >= 4) i = j - 1;
    words.push({ raw: piece, w: norm(piece) || piece.replace(/[^\p{N}]/gu, '') });
  }
  const read = words.map((x) => x.w).filter(Boolean).join(' ');
  const plain = f.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (ASKS.some((re) => re.test(plain) || re.test(read))) return true;
  if (!LEVEL_TALK.test(plain) && AGE_ASKS.some((re) => re.test(plain) || re.test(read))) return true;
  if (NO_SPACES.test(read.replace(/ /g, ''))) return true;
  if (/\b(your|ur|yr|je|jouw|my|mijn) @(?=[\s?!.]|$)/.test(f)) return true; // "whats ur @"

  const app = words.findIndex((x, i) => APP_KEYS.has(collapse(x.w)) && !(x.w === 'insta' && INSTA_WORDS.has(words[i + 1]?.w ?? '')));
  if (app >= 0) {
    if (SWAP.test(read) || words.some((x, i) => i !== app && isHandle(x.raw))) return true;
    if (app === 0 && words.length === 2) return true; // "insta kayla"
    const part = (from: number, to?: number): string => words.slice(from, to).map((x) => x.w).join(' ');
    if (words.slice(Math.max(0, app - 2), app).some((x) => WEAK_SWAP.has(x.w)) && APP_TAIL.test(words.length > app + 1 ? ` ${part(app + 1)}` : '')) return true;
    if (ME_ON.test(part(0, app))) return true;
    if (new RegExp(`(^|[^\\p{L}])${words[app]!.raw.replace(/[^\p{L}\p{N}]/gu, '')}\\s*[:=]\\s*\\p{L}`, 'u').test(f)) return true; // "snapchat: kayla rose"
  }
  // "snap kayla2012", "my signal is kayla2012"
  if (words.some((x, i) => /^(snap|kik)$/.test(x.w) && isHandle(words[i + 1]?.raw ?? ''))) return true;
  if (words.some((x, i) => /^(signal|steam)$/.test(x.w) && words[i + 1]?.w === 'is' && isHandle(words[i + 2]?.raw ?? ''))) return true;
  // "snap: kayla", not "oh snap: the rope broke"
  return /(^|\s)(kik|ig|sc|dc|tg)\s*[:=]\s*\p{L}/u.test(f) || /(?<!\p{L})(?<!\b(?:oh|o|ah|aw+)[\s,]+)snap\s*[:=]\s*(?!(?:the|de|het|it)\b)\p{L}/u.test(f);
}
