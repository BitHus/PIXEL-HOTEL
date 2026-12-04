// LocalGameAPI helpers: FV7 WATERING outside the single tap (the tap itself is realmApi.realmWater): the can's state for the hotbar and
// RAIN (LW7). The API reads the weather itself, the realmWaterApi conditionsOf way: the LW7 sky clock while it is on (lifeFlags().sky),
// else clear; LocalGameAPI.weatherForce (?weather= debug sky, tests) wins. No ledger entry: rain gives no item and no gems.
import { changedChunks, localDayKey, localHourOf, ownsWateringCan, parseRealmKey, rainOnRealm, seasonLookAt, skyAt, type RealmCell, type RealmChunkList, type Weather } from '@pixel-hotel/shared';
import { lifeFlags } from './lifeFlags.ts';
import type { LocalGameAPI } from './localGameAPI.ts';
import { realmApi } from './realmApi.ts';

/** The weather on the land now (the API's own clock and this device's hour). */
function weatherNow(h: LocalGameAPI): Weather {
  if (h.weatherForce) return h.weatherForce;
  if (!lifeFlags().sky) return 'clear';
  const now = h.now();
  const tz = -new Date(now).getTimezoneOffset();
  const winter = seasonLookAt(now, h.seasonForce) !== null;
  return skyAt(localHourOf(now, tz), localDayKey(now, tz), h.state.realm.seed, { season: winter ? 'midwinter' : null }).weather;
}

export const wateringApi = {
  async getWateringCan(h: LocalGameAPI): Promise<{ on: boolean; owned: boolean }> {
    return { on: h.wateringOn(), owned: ownsWateringCan(h.state.player.gear) };
  },

  async realmRain(h: LocalGameAPI): Promise<{ watered: RealmCell[]; changed: RealmChunkList } | null> {
    if (!h.inRealm) return null;
    const res = rainOnRealm(h.state, h.now(), weatherNow(h), h.wateringOn());
    if (!res) return null;
    realmApi.commitRealm(h, res.state);
    const watered = res.watered.map(parseRealmKey).filter((c): c is RealmCell => c !== null);
    const changed: RealmChunkList = [];
    for (const c of watered) for (const k of changedChunks(c)) if (!changed.some((o) => o.cx === k.cx && o.cz === k.cz)) changed.push(k);
    return { watered, changed };
  },
};
