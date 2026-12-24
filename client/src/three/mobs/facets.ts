// Cut-stone shapes with big flat faces (a boulder, a crystal), read off a reference sheet: a solid = the space inside a set of planes.
// Pure geometry; MobKit.facets() turns the faces into triangles.
export type P3 = readonly [number, number, number];
/** [azimuth in degrees from the front (+z) to +x, elevation in degrees, distance of the face from the origin]. */
export type Cut = readonly [number, number, number];

export const cutNormal = ([az, el]: Cut): P3 => {
  const [a, e] = [(az * Math.PI) / 180, (el * Math.PI) / 180];
  return [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)];
};
/** The cuts plus their mirror images left to right (a cut that faces straight ahead, back, up or down stays single). */
export const mirrored = (cuts: readonly Cut[]): Cut[] => cuts.flatMap((c) => (Math.abs(cutNormal(c)[0]) < 1e-6 ? [c] : [c, [-c[0], c[1], c[2]] as const]));

const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The faces of the solid that lies inside every cut, one polygon per cut that touches it, counter-clockwise from outside. */
export function solidFaces(cuts: readonly Cut[]): P3[][] {
  const n = cuts.map(cutNormal);
  const pts: { p: P3; on: number[] }[] = [];
  for (let a = 0; a < n.length; a++)
    for (let b = a + 1; b < n.length; b++)
      for (let c = b + 1; c < n.length; c++) {
        const [bc, ca, ab] = [cross(n[b]!, n[c]!), cross(n[c]!, n[a]!), cross(n[a]!, n[b]!)];
        const det = dot(n[a]!, bc);
        if (Math.abs(det) < 1e-6) continue;
        const at = (i: 0 | 1 | 2): number => (cuts[a]![2] * bc[i] + cuts[b]![2] * ca[i] + cuts[c]![2] * ab[i]) / det;
        const p: P3 = [at(0), at(1), at(2)];
        if (n.some((m, i) => dot(m, p) > cuts[i]![2] + 1e-6)) continue;
        if (!pts.some((q) => Math.hypot(q.p[0] - p[0], q.p[1] - p[1], q.p[2] - p[2]) < 1e-5)) pts.push({ p, on: n.flatMap((m, i) => (dot(m, p) > cuts[i]![2] - 1e-5 ? [i] : [])) });
      }
  return n.flatMap((m, i) => {
    const face = pts.filter((q) => q.on.includes(i)).map((q) => q.p);
    if (face.length < 3) return [];
    const mid = ([0, 1, 2] as const).map((k) => face.reduce((s, p) => s + p[k], 0) / face.length) as unknown as P3;
    const u = cross(Math.abs(m[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], m);
    const v = cross(m, u);
    const turn = (p: P3): number => {
      const d: P3 = [p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]];
      return Math.atan2(dot(d, v), dot(d, u));
    };
    return [face.sort((p, q) => turn(p) - turn(q))];
  });
}
