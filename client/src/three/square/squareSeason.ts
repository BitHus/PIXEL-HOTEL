import { canSpendMidwinterTickets, festivalOfVisit, isFestival, squareScene, squareViewItems, withDogCorner, withFestivalStall, type GameAPI, type SquareFestival } from '@pixel-hotel/shared';

/** Entry and a change of season must agree about the booth, including the cells it occupies. */
export async function squareVisit(api: Pick<GameAPI, 'getSquare' | 'getMidwinterStall' | 'getDog'>, big: boolean) {
  const [base, stall, dogView] = await Promise.all([api.getSquare(), api.getMidwinterStall().catch(() => null), api.getDog()]);
  const festival = festivalOfVisit(base.festival, stall);
  const next = withDogCorner(withFestivalStall(squareScene(big), festival), dogView.corner);
  const news = isFestival(base.festival) ? base.festival!.name : null;
  const announce = !festival?.leftover || (!!stall && canSpendMidwinterTickets(stall));
  return { announce, v: { ...base, festival }, dogView, next, viewItems: squareViewItems(next), news };
}

/** The booth can disappear while the rest of the town stays snowy. */
export function squareSeasonChanged(before: SquareFestival | null, after: SquareFestival | null): boolean {
  return before?.season !== after?.season || before?.stall?.event !== after?.stall?.event || before?.leftover !== after?.leftover;
}
