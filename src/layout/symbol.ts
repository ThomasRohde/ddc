import type { Mark, Path } from '../scene.ts';

/** Small shapes with a radius of `r`. */
export function symbol(kind: string, x: number, y: number, r: number, look: { role: 'dot' | 'symbol'; focal?: boolean }): Mark {
  const at = (...p: [number, number][]): Path => [...p.map(([a, b], i) => [i ? 'L' : 'M', x + a * r, y + b * r]), ['Z']] as Path, q = 0.88;
  if (kind === 'circle') return { t: 'circle', ...look, at: { x, y }, r };
  const paths: Record<string, Path> = {
    square: at([-q, -q], [q, -q], [q, q], [-q, q]), diamond: at([0, -1.15], [1.15, 0], [0, 1.15], [-1.15, 0]), hexagon: at([-1.1, 0], [-0.55, -0.95], [0.55, -0.95], [1.1, 0], [0.55, 0.95], [-0.55, 0.95]),
    up: at([0, -1.05], [1.1, 0.85], [-1.1, 0.85]), down: at([0, 1.05], [1.1, -0.85], [-1.1, -0.85]), wide: at([-1.4, -0.65], [1.4, -0.65], [1.4, 0.65], [-1.4, 0.65]),
    move: at([-0.45, -1], [0.45, -1], [0.45, 0], [1.05, 0], [0, 1.1], [-1.05, 0], [-0.45, 0]), cross: at([-1, -0.6], [-0.6, -1], [0, -0.4], [0.6, -1], [1, -0.6], [0.4, 0], [1, 0.6], [0.6, 1], [0, 0.4], [-0.6, 1], [-1, 0.6], [-0.4, 0]),
    delay: [['M', x - 0.8 * r, y - q * r], ['L', x, y - q * r], ['A', q * r, q * r, 0, 0, 1, x, y + q * r], ['L', x - 0.8 * r, y + q * r], ['Z']],
    copy: at([-0.8, -1], [-0.1, -1], [1, 0], [-0.1, 1], [-0.8, 1], [0.2, 0]) };
  return { t: 'area', ...look, path: paths[kind] };
}
