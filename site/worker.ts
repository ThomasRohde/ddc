// Draws in the background, so that the page always reacts while a person writes.
import { draw, file, type Drawing } from './draw.ts';

export type Ask = { id: number; text: string; style: string } & ({ kind: 'draw'; slug: string } | { kind: 'svg' | 'pptx' });
export type Answer = { id: number; drawing?: Drawing; file?: { name: string; data: Blob }; /** A fault of the program, not of the text. */ fault?: string };

onmessage = (e: MessageEvent<Ask>) => {
  const q = e.data, say = (a: Omit<Answer, 'id'>) => (postMessage as (m: Answer) => void)({ id: q.id, ...a });
  try { say(q.kind === 'draw' ? { drawing: draw(q.text, q.style, q.slug) } : { file: file(q.text, q.style, q.kind) }); } catch (x) { say({ fault: String(x) }); }
};
