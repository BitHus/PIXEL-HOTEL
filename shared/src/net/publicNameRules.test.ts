// AU-1 / AU-2 (audit 9 Dec): the rules for a NEW public name (protocol.ts newPublicNameProblem, publicNameSkeleton).
import { describe, expect, it } from 'vitest';
import castle from '../../data/castle.json';
import stalls from '../../data/stalls.json';
import { newPublicNameProblem, PUBLIC_NAME_NPC_NAMES, publicNameSkeleton, RESERVED_USERNAMES } from './protocol.ts';

describe('AU-1 reserved public names', () => {
  it('refuses every reserved login name, any case', () => {
    for (const n of RESERVED_USERNAMES) {
      if (n.length < 3) continue;
      expect(newPublicNameProblem(n), n).toBe('reserved');
      expect(newPublicNameProblem(n.toUpperCase()), n).toBe('reserved');
    }
  });
  it('catches spacing and digit-for-letter variants of staff names', () => {
    for (const n of ['Ad min', 'Adm1n', 'TheAdmin', 'Admin 2', 'Pocket Barrel', 'P0cket Barre1', 'PocketBarrel Team', 'M0d', 'Mod 123', 'Staff Ann', 'Moder ator', 'Official Bob', 'Supp0rt', 'S U P P O R T', 'Quill', 'QUlLL']) {
      expect(newPublicNameProblem(n), n).toBe('reserved');
    }
  });
  it('refuses the game characters as a whole name, not as a first name with more', () => {
    for (const n of ['Wenna', 'Edda Quillon', 'Pip', 'Ned', 'Ne d', 'Mae Holloway', 'Rolf']) expect(newPublicNameProblem(n), n).toBe('reserved');
    for (const n of ['Ned Brewer', 'Pip Cooper', 'Wenna Rose']) expect(newPublicNameProblem(n), n).toBeNull();
  });
  it('every stall seller and hall figure is on the list', () => {
    const list = new Set(PUBLIC_NAME_NPC_NAMES.map(publicNameSkeleton));
    const sellers = (stalls as unknown as { stalls: { seller?: { name: string } }[] }).stalls.flatMap((s) => (s.seller ? [s.seller.name] : []));
    const figures = (castle as unknown as { figures: { name: string }[] }).figures.map((f) => f.name);
    expect(sellers.length).toBeGreaterThan(5);
    for (const n of [...sellers, ...figures]) expect(list.has(publicNameSkeleton(n)), n).toBe(true);
  });
  it('lets ordinary names through', () => {
    for (const n of ['Ada Brewer', 'Kees de Vries', 'Bassist Bob', 'Moddy', 'Rootsy', 'Zoe 42', 'Ownerless']) expect(newPublicNameProblem(n), n).toBeNull();
  });
});

describe('AU-2 look-alike public names', () => {
  it('new names use plain A-Z, digits and spaces only', () => {
    expect(newPublicNameProblem('Bоb')).toBe('chars'); // Cyrillic o
    expect(newPublicNameProblem('Zoë')).toBe('chars');
    expect(newPublicNameProblem('Ｂob')).toBe('chars'); // full-width B
    expect(newPublicNameProblem('Bob')).toBeNull();
  });
  it('the skeleton makes look-alikes equal (old names with other scripts too)', () => {
    const bob = publicNameSkeleton('Bob');
    for (const n of ['B0b', 'BOB', 'B o b', 'Bоb', 'Bób']) expect(publicNameSkeleton(n), n).toBe(bob);
    expect(publicNameSkeleton('Bill')).toBe(publicNameSkeleton('BiII'));
    expect(publicNameSkeleton('Bi11')).toBe(publicNameSkeleton('Bill'));
    expect(publicNameSkeleton('Barn')).toBe(publicNameSkeleton('Bam'));
    expect(publicNameSkeleton('Ada')).not.toBe(publicNameSkeleton('Ida'));
  });
});
