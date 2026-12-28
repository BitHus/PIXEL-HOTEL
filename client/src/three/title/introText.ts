// The words of the new-game path, on their own: the title needs two of them and must not pull the regulars and the rules (FIRST LOAD).
/** The words of the intro screens. Lines stay at most 8 words (FIRST HOUR rule), buttons at most 3. */
export const INTRO_TEXT = {
  titleTag: 'Your own cosy tavern awaits',
  play: 'Play',
  opening: 'Opening the door...',
  makerTitle: 'Make your character',
  step1: 'Your tavern keeper',
  nameLabel: 'Name',
  namePlaceholder: 'Your name',
  nameMissing: 'Pick a name first.',
  nameLetters: 'Only letters, digits and spaces, please.',
  keepHint: 'The top and legs you pick are yours.',
  go: 'Open my tavern',
} as const;
