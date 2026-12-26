// Makes docs/hero/demo.gif, the moving picture at the top of the README, from docs/hero/shop.dd. It needs the program ffmpeg.
// Each drawing in it is a real one: the program draws the part of the text that is typed so far, if that part is correct.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { compile } from '../src/index.ts';
import { toPng } from '../src/png.ts';

const dir = path.join(import.meta.dirname, '../docs/hero'), file = 'shop.dd', source = fs.readFileSync(path.join(dir, file), 'utf8').trimEnd();
const W = 1000, TOP = 378, H = 692, PAD = 28, ROW = 22;
const LOOKS = ['signal', 'blueprint', 'nordic', 'editorial-dark', 'editorial'];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const mono = (x: number, y: number, inner: string, fill = '#d7dde8') => `<text x="${x}" y="${y}" font-family="Geist Mono" font-size="15" fill="${fill}" xml:space="preserve">${inner}</text>`;

/** One line of the text, with a colour for the first word, the names in quotation marks and `focal`. */
const line = (s: string) => s.split(/("[^"]*"?|->)/).map((part, i) => {
  if (part.startsWith('"')) return `<tspan fill="#9fd8b4">${esc(part)}</tspan>`;
  if (part === '->') return '<tspan fill="#8b97ad">-&gt;</tspan>';
  const text = esc(part).replace(/\bfocal\b/, '<tspan fill="#ff9f6e">focal</tspan>');
  return i ? text : text.replace(/^(architecture|about|input|service|store)\b/, '<tspan fill="#8fb8ff">$1</tspan>');
}).join('');

type Drawing = { png: string; w: number; h: number; paper: string };
const drawings = new Map<string, Drawing | undefined>();
async function draw(text: string, style: string): Promise<Drawing | undefined> {
  const key = `${style}\n${text}`;
  if (!drawings.has(key)) {
    const r = compile(text, { style }), size = r.ok && r.svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
    drawings.set(key, r.ok && size ? { png: Buffer.from(await toPng(r.svg, 2)).toString('base64'), w: +size[1], h: +size[2], paper: r.svg.match(/<rect[^>]*fill="(#[0-9a-f]{6})"/i)?.[1] ?? '#ffffff' } : undefined);
  }
  return drawings.get(key);
}

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'saydraw-hero-')), list: string[] = []; let count = 0;
async function frame(typed: string, commands: string[], drawing: Drawing | undefined, seconds: number, cursor = true) {
  const lines = typed.split('\n'), at = lines.length - 1;
  const scale = drawing ? Math.min(1, (W - 2 * PAD) / drawing.w, (H - TOP - 16) / drawing.h) : 1;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<rect width="${W}" height="${H}" fill="${drawing?.paper ?? '#f5f5f5'}"/><rect width="${W}" height="${TOP}" fill="#161b26"/>
${mono(PAD, 34, file, '#8b97ad')}${mono(610, 34, 'terminal', '#8b97ad')}<rect x="582" y="0" width="1" height="${TOP}" fill="#2b3344"/>
${lines.map((s, i) => mono(PAD, 66 + i * ROW, line(s))).join('\n')}
${cursor ? `<rect x="${PAD + lines[at].length * 9}" y="${52 + at * ROW}" width="9" height="18" fill="#ff9f6e"/>` : ''}
${commands.map((s, i) => mono(610, 66 + i * ROW * 1.3, `<tspan fill="#8b97ad">$ </tspan>${esc(s)}`)).join('\n')}
${drawing ? `<image x="${(W - drawing.w * scale) / 2}" y="${TOP + (H - TOP - drawing.h * scale) / 2}" width="${drawing.w * scale}" height="${drawing.h * scale}" xlink:href="data:image/png;base64,${drawing.png}"/>` : ''}</svg>`;
  const name = path.join(out, `${String(count++).padStart(4, '0')}.png`); fs.writeFileSync(name, await toPng(svg, 1));
  list.push(`file '${name}'`, `duration ${seconds}`);
}

const watch = `saydraw ${file} --watch`; let shown: Drawing | undefined;
for (let n = 0; n < source.length; n += 4) {
  const typed = source.slice(0, n), whole = typed.slice(0, typed.lastIndexOf('\n') + 1);
  shown = await draw(whole, 'editorial') ?? shown; await frame(typed, [watch], shown, 0.05);
}
shown = await draw(source, 'editorial'); await frame(source, [watch], shown, 1.6);
for (let i = 0; i < LOOKS.length; i++) await frame(source, [watch, ...LOOKS.slice(0, i + 1).map(s => `saydraw ${file} -s ${s}`)], await draw(source, LOOKS[i]), 1.3, false);
await frame(source, [watch, ...LOOKS.map(s => `saydraw ${file} -s ${s}`), `saydraw ${file} -o shop.pptx`], shown, 2.4, false);
fs.writeFileSync(path.join(out, 'list.txt'), [...list, list[list.length - 2]].join('\n'));
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(out, 'list.txt'), '-vf', 'fps=20,split[a][b];[a]palettegen=max_colors=128:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', path.join(dir, 'demo.gif')], { stdio: 'inherit' });
fs.rmSync(out, { recursive: true, force: true });
