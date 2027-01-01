import {
  beachEvent, beachEventReady, beachLampLit, beachSecretFound, beachSpotReady, beachTide,
  stormBottleProgress, toolProblem, type BeachSecretId, type Player,
} from '@pixel-hotel/shared';

/** Recheck the live markers after a refusal. A hold or walk can outlast a tide or a day. */
export function beachRefusal(action: string, player: Player, now: number, near: boolean, tool: 'axe' | 'pickaxe' | null): string {
  const { seen } = player;
  const [, kind, id = '', slot] = action.split(':');
  if (kind === 'take') {
    const tide = beachTide(seen, now);
    if (Number(id) !== tide.id) return 'The tide changed. Look for fresh finds.';
    if (!tide.slots.includes(Number(slot))) return 'You already picked that up.';
  }
  if (kind === 'storm' && stormBottleProgress(seen) !== id) {
    if (id === 'shore') return 'You already read the letter.';
    return beachLampLit(seen) ? 'The lamp is already lit.' : 'Check the bottle on the pier first.';
  }
  if (kind === 'secret' && beachSecretFound(seen, id as BeachSecretId)) return 'You already found this treasure.';
  if (kind === 'event' && beachEvent(now).id !== id) return 'A new day has begun. Look for today’s visitor.';
  if (kind === 'cave' && !beachLampLit(seen)) return 'Light the lighthouse first.';
  if ((kind === 'event' && !beachEventReady(seen, now)) ||
      (kind === 'dig' && !beachSpotReady(seen, id, now)) ||
      (kind === 'cave' && !beachSpotReady(seen, 'cave', now))) return 'Already collected today. Come back tomorrow.';
  if (!near) return 'Move closer and tap again.';
  if (tool) {
    const problem = toolProblem(player, tool);
    if (problem === 'missing') return 'You need ' + (tool === 'axe' ? 'an axe.' : 'a pickaxe.');
    if (problem === 'not_held') return 'Hold your ' + tool + ' and try again.';
  }
  if (action === 'beach:secret:bell' && !player.materials.copper_bar) return 'You need a copper bar to mend the bell.';
  return 'Could not collect this find. Try again.';
}
