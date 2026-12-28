// FIRST LOAD 6 (28 Dec): is there no trace of a save on this device? Then boot3d.ts may show the character maker before the game's code is in.
// This is only a guess to choose what loads first: the real save check stays in openGame3d (core/boot.ts), after the other tab gave way, and
// it wins (charMaker/earlyMaker3d.ts dropEarlyMaker). So every doubt here says "not fresh". It runs in the title's small start code: it must
// not import the save rules (freshDevice.test.ts holds its words against them).
import { THREE_SAVE_PREFIX } from './storage3d.ts';

/** Every save, older version, backup and damaged copy has a key that begins like this. */
const SAVES = `${THREE_SAVE_PREFIX}pixel-hotel.save`;
/** The mark of the tab that played last: it stays behind when somebody left in the maker, and is no save. */
const TAB_MARK = `${SAVES}.tab`;
/** Address words that open another save than the one on the device. */
const OTHER_SAVE = ['plate', 'restorearchive'];

export function freshDevice(storage: () => Pick<Storage, 'length' | 'key'>, search: string): boolean {
  const words = new URLSearchParams(search);
  if (OTHER_SAVE.some((w) => words.has(w))) return false;
  try {
    const keys = storage();
    for (let i = 0; i < keys.length; i++) {
      const key = keys.key(i);
      if (key?.startsWith(SAVES) && key !== TAB_MARK) return false;
    }
    return true;
  } catch {
    return false; // blocked storage: the usual start decides
  }
}
