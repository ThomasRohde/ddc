// The parts that run.ts and report.ts share.
import fs from 'node:fs';
import path from 'node:path';

export type Usage = { input: number; write5m: number; write1h: number; read: number; output: number };
export type Run = {
  id: string; case: string; edit?: string; type: string; side: 'original' | 'ddc'; repeat: number; model: string; effort: string;
  ok: boolean; problem?: string; seconds: number; requests: number; toolCalls: number; corrections: number;
  usage: Usage; usd: number; claudeCodeUsd: number; reply: string;
};
/** `known`: the authors of ddc saw how these drawings lost, and corrected the causes. */
type Case = { id: string; type: string; known?: boolean; brief: string; facts: string[]; edits?: { id: string; brief: string; facts: string[]; without?: string[] }[] };

export const here = import.meta.dirname;
const json = (f: string) => JSON.parse(fs.readFileSync(path.join(here, f), 'utf8'));
export const cases: Case[] = json('cases.json');
const prices = json('prices.json').models as Record<string, Usage & { over100k?: Usage }>;

const keys = ['input', 'write5m', 'write1h', 'read', 'output'] as const;
export const none = (): Usage => ({ input: 0, write5m: 0, write1h: 0, read: 0, output: 0 });
export const add = (a: Usage, b: Usage) => { for (const k of keys) a[k] += b[k]; return a; };

/** The price of the tokens. Haiku costs more for a prompt of more than 100,000 tokens. For a sum of requests this gives the highest possible price. */
export function usd(model: string, u: Usage): number {
  const p = Object.entries(prices).find(([name]) => model.startsWith(name))?.[1]; if (!p) throw new Error(`No price for ${model}. Add it to prices.json from ${json('prices.json').source}`);
  const rate = p.over100k && u.input + u.write5m + u.write1h + u.read > 100_000 ? p.over100k : p;
  return keys.reduce((sum, k) => sum + u[k] * rate[k], 0) / 1e6;
}

type Block = { type: string; id?: string; name?: string; input?: { command?: string }; tool_use_id?: string; is_error?: boolean; content?: unknown };
type Line = {
  type: string; subtype?: string; is_error?: boolean; result?: string; duration_ms?: number; total_cost_usd?: number; modelUsage?: Record<string, any>;
  message?: { id: string; model: string; content: Block[] | string; usage?: any };
};

/** Reads the stream-json output of one `claude -p` run. */
export function readStream(text: string) {
  const lines: Line[] = text.split('\n').filter(l => l.startsWith('{')).map(l => JSON.parse(l));
  const ids = new Set<string>(), checks = new Set<string>();
  let toolCalls = 0, corrections = 0;
  for (const { type, message } of lines) {
    if (!message || typeof message.content === 'string') continue;
    if (type === 'assistant') ids.add(message.id);
    for (const b of message.content) {
      if (b.type === 'tool_use') { toolCalls++; if (/\bddc\b(?! +(help|example|styles))|self_check|verify[-_]\w+/.test(b.input?.command ?? '')) checks.add(b.id!); }
      // A check that found an error, on either side. A warning is not an error. The agent must then correct its work.
      if (b.type === 'tool_result' && checks.has(b.tool_use_id!) && /\b[1-9]\d* finding\(s\)|^FAIL\b.*(\.html|problem\(s\))|^\S+\.(dd|html):\d+: (?!warning: )/m.test(JSON.stringify(b.content).replaceAll(/\\[rn]/g, '\n').replaceAll('"', '\n'))) corrections++;
    }
  }
  const end = lines.findLast(l => l.type === 'result');
  // The usage of a message in the stream is not final. Only the totals in the result are correct.
  const usage = none(); let cost = 0;
  for (const [name, m] of Object.entries(end?.modelUsage ?? {})) {
    const writes = m.cacheCreationInputTokens, long = Math.min(writes, (end as any).usage?.cache_creation?.ephemeral_1h_input_tokens ?? 0);
    const u = { input: m.inputTokens, write5m: writes - long, write1h: long, read: m.cacheReadInputTokens, output: m.outputTokens };
    add(usage, u); cost += usd(name, u);
  }
  return { ok: !!end && !end.is_error && end.subtype === 'success', reply: end?.result ?? '', seconds: (end?.duration_ms ?? 0) / 1000, requests: ids.size, toolCalls, corrections, usage, usd: cost, claudeCodeUsd: end?.total_cost_usd ?? 0 };
}
