// WG4 BUCKET + WG5 FISH ANY WATER: the short toasts for the water refusals (shared/src/realm/place.ts RealmProblem, water.ts). realm3d.ts
// spreads them into REALM_REFUSALS (punch, fill, pour); realmInput3d.ts uses them for the cast and the bucket without a bucket. '' = silent.
export const WATER_TEXT: Readonly<Record<string, string>> = {
  leaks: 'Close the hole first.',
  holds_water: 'Scoop the water first.',
  scoop_top: 'Scoop the top water first.',
  too_deep: 'Water stands 3 deep at most.',
  water_cap: 'Your land holds no more poured water.',
  body_cap: 'That pond is as big as it can get.',
  no_water: 'No water there.',
  no_bucket: 'Forge a bucket first.',
  bucket_empty: 'The bucket is empty: scoop some water.',
  bucket_full: 'The bucket is full: pour it first.',
  too_small: 'Too small to hold fish.',
  reach: 'There is no way to the water there.',
  outside: '',
  cooldown: '',
};
