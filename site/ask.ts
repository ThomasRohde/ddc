// The program runs in a worker, so that the page always reacts. The worker answers one question after the other.
import type { Answer, Ask } from './worker.ts';

/** A question without its number. */
type Question = Ask extends infer Q ? Q extends Ask ? Omit<Q, 'id'> : never : never;
/** Starts one or more workers. A question goes to the one that has the fewest questions. */
export function start(count = 1, broken: () => void = () => {}) {
  let asked = 0; const waiting = new Map<number, (a: Answer) => void>();
  const all = Array.from({ length: count }, () => { const w = { busy: 0, worker: new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }) };
    w.worker.onmessage = (e: MessageEvent<Answer>) => { w.busy--; const done = waiting.get(e.data.id); waiting.delete(e.data.id); done?.(e.data); }; w.worker.onerror = broken; return w; });
  return (q: Question) => new Promise<Answer>(done => { const id = ++asked, w = all.reduce((a, b) => b.busy < a.busy ? b : a); w.busy++; waiting.set(id, done); w.worker.postMessage({ ...q, id }); });
}
