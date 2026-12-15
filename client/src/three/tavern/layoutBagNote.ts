// T15B-2 (tester 15 Dec B): after 'Keep mine' the toast only said "Check your bag for pieces that no longer fit"; it now names them.
// Pure: the bag's furniture before and after the choice -> the toast line.

/** The pieces that came into the bag (uids not there before), as "Bar stool x2, Lamp"; '' = none. */
export function bagGainNames(before: readonly { uid: number }[], after: readonly { uid: number; typeId: string }[], nameOf: (typeId: string) => string): string {
  const had = new Set(before.map((i) => i.uid));
  const counts = new Map<string, number>();
  for (const i of after) if (!had.has(i.uid)) counts.set(i.typeId, (counts.get(i.typeId) ?? 0) + 1);
  return [...counts].map(([id, n]) => (n > 1 ? `${nameOf(id)} x${n}` : nameOf(id))).join(', ');
}

/** The Keep mine toast: what went to the bag by name, or that everything stayed. */
export function keepToast(names: string): string {
  return names === '' ? 'Moved in. Everything still fits.' : `Moved in. In your bag: ${names}.`;
}
