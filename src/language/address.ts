// Addresses of networks, for the type `network`. The program compares each address with the range of its network.
export type Address = { bits: 32 | 128; value: bigint };
export type Range = { bits: 32 | 128; first: bigint; last: bigint };

/** Reads an address such as 10.0.1.4 or fd00::4. */
export function address(text: string): Address | null {
  if (!text.includes(':')) { const p = text.split('.'); return p.length === 4 && p.every(v => /^(0|[1-9]\d{0,2})$/.test(v) && +v < 256) ? { bits: 32, value: p.reduce((a, v) => a * 256n + BigInt(v), 0n) } : null; }
  const halves = text.split('::'); if (halves.length > 2) return null;
  const [a, b] = halves.map(h => h ? h.split(':') : []), free = 8 - a.length - (b?.length ?? 0); if (b ? free < 1 : free) return null;
  const parts = [...a, ...Array<string>(free).fill('0'), ...b ?? []]; return parts.every(v => /^[\da-f]{1,4}$/i.test(v)) ? { bits: 128, value: parts.reduce((s, v) => s * 65536n + BigInt('0x' + v), 0n) } : null;
}
/** Reads a range such as 10.0.1.0/24. If it is not correct, the result is a text that says what to write. */
export function range(text: string): Range | string {
  const [base, size, more] = text.split('/'), a = address(base), n = Number(size); if (!a || more !== undefined || !/^\d+$/.test(size ?? '') || n > a.bits) return 'Write it as "10.0.1.0/24".';
  const length = 1n << BigInt(a.bits - n), first = a.value / length * length;
  if (first !== a.value) return `The range of this address starts at ${write({ bits: a.bits, value: first })}. Write "${write({ bits: a.bits, value: first })}/${n}".`;
  return { bits: a.bits, first, last: first + length - 1n };
}
function write({ bits, value }: Address): string {
  if (bits === 32) return [24n, 16n, 8n, 0n].map(s => value >> s & 255n).join('.');
  const parts = Array.from({ length: 8 }, (_, i) => (value >> BigInt(112 - 16 * i) & 65535n).toString(16)).join(':'); return parts.replace(/(^|:)0(:0)+(:|$)/, '::');
}
