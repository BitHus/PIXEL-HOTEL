// START IN THE TOWN (owner 3 Dec): the Travel map pin the current guide step needs while the player is on the castle square
// (shared/src/squareStart.ts squareGuideTarget). progress3d.ts sets it every frame; travelMap3d.ts reads it when it draws the pins and gives
// that pin the guide's pulsing outline (.g2-hl). null = no pin. A plain module value: no rules, nothing stored.
let pin: string | null = null;

export function setGuidePin(id: string | null): void {
  pin = id;
}

export function guidePin(): string | null {
  return pin;
}
