// LocalGameAPI helpers: usable furniture and the cat (step 9g-2). One area, like the other *Api files.

import { adoptDog, dogDig, dogView, renameDog, renamePet, useItem, type DogPlace, type DogProblem, type MaterialId, type UseResult } from '@pixel-hotel/shared';
import { stagingOn } from './stageFlag.ts';
import type { LocalGameAPI } from './localGameAPI.ts';

export const usableApi = {
  /** A tap on a usable piece (lamp, fire, music box, clock, mirror, basket, darts, dice). Null = nothing to use. Only on/off and the cat's adoption are saved. */
  async useItem(h: LocalGameAPI, uid: number): Promise<UseResult | null> {
    const d = new Date(h.now());
    const r = useItem(h.state, uid, d.getHours() * 60 + d.getMinutes(), h.rng);
    if (!r) return null;
    if (r.state !== h.state) h.commit(r.state);
    return r.result;
  },

  async renamePet(h: LocalGameAPI, name: string): Promise<boolean> {
    const next = renamePet(h.state, name);
    if (!next) return false;
    h.commit(next);
    return true;
  },

  // THE DOG (shared dog.ts).
  async adoptDog(h: LocalGameAPI, name: string): Promise<{ name: string } | { problem: DogProblem }> {
    const r = adoptDog(h.state, name, h.now(), stagingOn());
    if ('problem' in r) return r;
    if (!h.commitPaid(r.state)) return { problem: 'gems' }; // a purchase that cannot be saved is refused
    return { name: r.name };
  },
  async renameDog(h: LocalGameAPI, name: string): Promise<boolean> {
    const next = renameDog(h.state, name);
    if (!next) return false;
    h.commit(next);
    return true;
  },
  async dogDig(h: LocalGameAPI, place: DogPlace): Promise<MaterialId | null> {
    const r = dogDig(h.state, place, h.now(), h.rng);
    if (!r) return null;
    h.commit(r.state);
    return r.item;
  },
  dogView: (h: LocalGameAPI) => dogView(h.state, h.now(), stagingOn()),
};
