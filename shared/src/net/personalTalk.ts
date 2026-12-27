// S3 (audit 27 Dec, CLAUDE.md 13: players may be 13): does a line swap contact details or ask for personal ones? English and Dutch, pure.
// Three looks at one line: phone numbers (any separator, number words), contact apps (a mention is fine, "add me on" / "my ... is" / a handle
// is not) and personal questions (age, home, school, photo, meeting in real life). Game talk that comes close ("how old is your tavern")
// must pass: every change runs both lists in chatFilter.test.ts. Always bypassable: reports and mutes stay the real defence.

/** Apps nobody mentions by accident. */
const APPS = ['snapchat', 'instagram', 'insta', 'discord', 'whatsapp', 'whatsap', 'telegram', 'tiktok', 'facebook', 'skype', 'wechat', 'viber', 'yubo'];
/** Short names that are also ordinary words or chat shorthand: only in a clear swap. */
const SHORT_APPS = 'snap|snapje|sc|ig|tg|dc|kik|signal|steam|xbox|psn|fb|roblox';

const collapse = (s: string): string => s.replace(/(.)\1+/g, '$1');
const APP_KEYS = new Set(APPS.map(collapse));

/** Words that turn a mention of an app into a swap. */
const SWAP = /\b(add|follow|join|my|your|ur|got|have|u|whats|give|send|dm|pm|msg|message|mijn|jouw|je|jij|heb|hebt|voeg|volg|stuur|geef)\b/;

const YOU = '(you|u|ya)';
const JE = '(je|jij|u|jullie)';
const YOUR = '(your|ur|yr|je|jouw)';
const PIC = '(pic|pics|picture|pictures|photo|photos|foto|fotos|selfie|selfies)';

const ASKS: readonly RegExp[] = [
  // Short app names.
  new RegExp(`\\b(my|your|ur|mijn|jouw|je) (${SHORT_APPS})( is\\b| name\\b|$)`),
  new RegExp(`\\b(add|follow|text|message|find|voeg|volg|app)( me| mij)?( toe)? (on|op) (my |mijn )?(${SHORT_APPS})\\b`),
  new RegExp(`^(got|have|heb je|do you have) (${SHORT_APPS})$`),
  /\b(dm|pm|text|whatsapp) me\b/, /\b(app|bel) (me|mij)\b/,
  // Age.
  new RegExp(`\\bhow old (are|r) ${YOU}\\b`), /\bhow old u\b/, new RegExp(`\\bhoe oud (ben|bn|zijn) ${JE}\\b`), /\basl\b/, /\bage sex location\b/,
  new RegExp(`\\b(are|r) ${YOU} 1?\\d( ?(yo|years|yrs|or older).*)?$`), new RegExp(`\\bben ${JE} 1?\\d( jaar.*)?$`),
  /\b(i am|im|i m) 1?\d ?(yo|y ?o|years? old|yrs? old)\b/, /\bik ben (al |pas )?1?\d( jaar( oud)?| jr)$/, /\bik ben (al |pas )?1?\d jaar oud\b/,
  // Their details, by name.
  new RegExp(`\\b(whats|what is|what|wats|wat is|tell me|give me|send me|geef( me| mij)?|mag ik|krijg ik|stuur( me| mij)?) ${YOUR} (real |full |home |phone |cell |echte |volledige )*(age|leeftijd|address|adress|adres|surname|last name|achternaam|phone|cell|telefoon|mobiel|telefoonnummer|06|school|real name)\\b`),
  new RegExp(`\\b${YOUR} (real name|echte naam|phone number|cell number|mobile number|telefoonnummer|mobiele nummer|06)\\b`),
  new RegExp(`\\b(whats|what is|give me|wat is|mag ik|krijg ik|geef( me| mij)?) ${YOUR} (number|nummer)$`),
  /\b(my|mijn) (home |phone |cell |mobile )*(address|adress|adres|phone number|cell number|telefoonnummer) (is|its)\b/,
  // Where they live or go to school.
  new RegExp(`\\bwhere (do |d |did )?${YOU} (live|stay)\\b`), new RegExp(`\\bwhere (do |d )?${YOU} go to school\\b`), new RegExp(`\\bwaar (in \\w+ )?woon(t|en)? ${JE}\\b`),
  new RegExp(`\\bdo ${YOU} live (in|near|alone|with|close)\\b`), new RegExp(`\\bwoon ${JE} (in|op|alleen|bij|dichtbij|ver)\\b`),
  new RegExp(`\\b(what|which) (city|town|street|village|country|place|school|state) (do|d|are|r) ${YOU} (live|go|from|attend)\\b`),
  new RegExp(`\\b(welke|wat voor) (stad|dorp|straat|plaats|land) woon ${JE}\\b`), new RegExp(`\\bwelke (school|klas) (zit|ga) ${JE}\\b`),
  new RegExp(`\\b(what|which) (grade|school year) (are|r) ${YOU}\\b`),
  new RegExp(`\\b(are|r) ${YOU} (home alone|alone at home)\\b`), new RegExp(`\\bben ${JE} alleen thuis\\b`),
  // Pictures of a person.
  new RegExp(`\\b${PIC} (of|van) (you|u|ya|yourself|urself|jou|jezelf|${YOUR} (face|body|gezicht|lichaam))\\b`),
  new RegExp(`\\b(send|show|post|stuur|laat)( me| mij)?( a| an| some| your| ur| een| je| jouw)? (selfie|selfies)\\b`),
  new RegExp(`\\b(send|show|stuur)( me| mij)? ${YOUR} ${PIC}$`),
  // Meeting for real.
  /\bmeet\b.*\b(irl|in real life|in person|for real)\b/, /\b(in het echt|irl)\b.*\b(afspreken|ontmoeten|zien)\b/, /\b(afspreken|ontmoeten)\b.*\b(in het echt|irl)\b/,
];

const NUMBER_WORDS: Readonly<Record<string, string>> = {
  zero: '0', oh: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10',
  nul: '0', een: '1', twee: '2', drie: '3', vier: '4', vijf: '5', zes: '6', zeven: '7', acht: '8', negen: '9', tien: '10',
};

/** Phone-like digits: with any separators, after a "call me", or as number words. `f` = the line in plain lower case with ASCII digits. */
function phoneLike(f: string): boolean {
  // Clock times are game talk ("06:30, 07:30").
  const noTimes = f.replace(/(?<![\d:])([01]?\d|2[0-3]):[0-5]\d(?![\d:])/g, 'x');
  for (const m of noTimes.matchAll(/\+?\d(?:[^\p{L}\d]{0,4}\d)*/gu)) {
    const digits = m[0].replace(/\D/g, '');
    // 0... or +..., or the American 3-3-4; other rows of numbers are prices and scores.
    if (/^(\+|0)/.test(m[0]) && digits.length >= 9) return true;
    if (/^(1\D+)?\d{3}\D+\d{3}\D+\d{4}$/.test(m[0])) return true;
    if (/^(\+|0)/.test(m[0]) && digits.length >= 6 && /\b(call|text|phone|number|bel|app|nummer|tel|mobile|mobiel)\b/.test(f)) return true;
  }
  let run = '';
  let words = 0;
  const steps: number[] = [];
  let before: number | null = null;
  const isPhone = (): boolean => words >= 3 && run.length >= 8 && !(steps.length > 0 && steps.every((d) => d === steps[0] && Math.abs(d) <= 1));
  for (const w of f.split(/[^\p{L}\p{N}]+/u)) {
    const d = Object.hasOwn(NUMBER_WORDS, w) ? NUMBER_WORDS[w]! : /^\d+$/.test(w) ? w : null;
    if (d === null) {
      if (isPhone()) return true;
      run = '';
      words = 0;
      steps.length = 0;
      before = null;
      continue;
    }
    if (!/^\d/.test(w)) words++;
    run += d;
    if (before !== null) steps.push(Number(d) - before); // counting up or down is not a phone number
    before = Number(d);
  }
  return isPhone();
}

/** kayla2012, kayla.k, kay_la: a name with digits, dots or underscores inside. */
const isHandle = (w: string): boolean => w.length >= 4 && ((/\p{L}/u.test(w) && /\d{2}/.test(w)) || /[\p{L}\d][._][\p{L}\d]/u.test(w));

/**
 * True when the line swaps contact details or asks for personal ones. `folded` = lower case with look-alike letters read as a-z;
 * `norm` = the filter's word reader (leetspeak, marks and accents gone).
 */
export function personalTalk(folded: string, norm: (word: string) => string): boolean {
  const f = folded.normalize('NFKC').replace(/['’‘`´]/g, '');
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

  const app = words.findIndex((x) => APP_KEYS.has(collapse(x.w)));
  if (app >= 0) {
    if (SWAP.test(read) || words.some((x, i) => i !== app && isHandle(x.raw))) return true;
    if (app === 0 && words.length === 2) return true; // "insta kayla"
  }
  // "snap kayla2012", "snap: kayla"
  const snap = words.findIndex((x) => x.w === 'snap' || x.w === 'kik');
  if (snap >= 0 && words[snap + 1] && isHandle(words[snap + 1]!.raw)) return true;
  return /(^|\s)(snap|kik|ig|sc|dc|tg)\s*[:=]\s*\p{L}/u.test(f);
}
