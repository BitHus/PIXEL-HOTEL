/** "a minute", "12 minutes", "5 hours": how long to wait after a refusal; the server did not say = a minute. */
export function waitWords(ms?: number): string {
  const mins = Math.ceil((ms ?? 0) / 60_000);
  if (!(mins > 1)) return 'a minute';
  return mins <= 90 ? `${mins} minutes` : `${Math.ceil(mins / 60)} hours`;
}
