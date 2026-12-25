import type { Mark, Path, Pt } from '../scene.ts';

/** Small shapes with a radius of `r`. */
export function symbol(kind: string, x: number, y: number, r: number, look: { role: 'dot' | 'symbol'; focal?: boolean }): Mark {
  const at = (...p: [number, number][]): Path => [...p.map(([a, b], i) => [i ? 'L' : 'M', x + a * r, y + b * r]), ['Z']] as Path, q = 0.88;
  if (kind === 'circle') return { t: 'circle', ...look, at: { x, y }, r };
  const paths: Record<string, Path> = {
    square: at([-q, -q], [q, -q], [q, q], [-q, q]), diamond: at([0, -1.15], [1.15, 0], [0, 1.15], [-1.15, 0]), hexagon: at([-1.1, 0], [-0.55, -0.95], [0.55, -0.95], [1.1, 0], [0.55, 0.95], [-0.55, 0.95]),
    up: at([0, -1.05], [1.1, 0.85], [-1.1, 0.85]), down: at([0, 1.05], [1.1, -0.85], [-1.1, -0.85]), left: at([-1.1, 0], [0.8, -0.95], [0.8, 0.95]), wide: at([-1.4, -0.65], [1.4, -0.65], [1.4, 0.65], [-1.4, 0.65]),
    move: at([-0.45, -1], [0.45, -1], [0.45, 0], [1.05, 0], [0, 1.1], [-1.05, 0], [-0.45, 0]), cross: at([-1, -0.6], [-0.6, -1], [0, -0.4], [0.6, -1], [1, -0.6], [0.4, 0], [1, 0.6], [0.6, 1], [0, 0.4], [-0.6, 1], [-1, 0.6], [-0.4, 0]),
    delay: [['M', x - 0.8 * r, y - q * r], ['L', x, y - q * r], ['A', q * r, q * r, 0, 0, 1, x, y + q * r], ['L', x - 0.8 * r, y + q * r], ['Z']],
    copy: at([-0.8, -1], [-0.1, -1], [1, 0], [-0.1, 1], [-0.8, 1], [0.2, 0]) };
  return { t: 'area', ...look, path: paths[kind] };
}
/** A Harvey ball: a circle that is filled from 0 to 4 quarters, clockwise from the top. */
export function ball(at: Pt, r: number, quarters: number, focal: boolean): Mark[] {
  const marks: Mark[] = [{ t: 'circle', role: quarters === 4 ? 'dot' : 'ring', at, r, focal, data: { score: String(quarters) } }], a = (quarters - 1) * Math.PI / 2;
  if (quarters % 4) marks.push({ t: 'area', role: 'dot', focal, path: [['M', at.x, at.y], ['L', at.x, at.y - r], ['A', r, r, 0, quarters > 2 ? 1 : 0, 1, at.x + Math.round(r * Math.cos(a)), at.y + Math.round(r * Math.sin(a))], ['Z']] });
  return marks;
}
