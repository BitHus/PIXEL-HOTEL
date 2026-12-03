// I2 FIRST 10 MINUTES: the stove's collect line. It names the piece the player can SEE and tap (the serving hatch; its panel is the
// food stash) and reads right for one dish or many (it said "1 x Roasted turnip are in your bag. Put them in the food stash.").

/** The toast after a stove batch is collected into the bag. */
export function dishCollectedText(qty: number, name: string): string {
  return qty === 1
    ? `${name} is in your bag. Tap the serving hatch and put it out for guests.`
    : `${qty} x ${name} are in your bag. Tap the serving hatch and put them out for guests.`;
}
