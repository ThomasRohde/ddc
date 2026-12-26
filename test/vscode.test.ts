// Tests the VS Code extension. A small copy of the VS Code interface takes the place of the editor.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';
import { test } from 'node:test';
import { build } from 'esbuild';
import MarkdownIt from 'markdown-it';
import { markdown, page } from '../editors/vscode/render.ts';
import { TYPES } from '../src/language/grammar.ts';

const root = path.join(import.meta.dirname, '..'), good = fs.readFileSync(path.join(root, 'docs/hero/shop.dd'), 'utf8'), bad = good.replace('web -> orders', 'web -> order');

test('the Markdown preview draws saydraw blocks and ddc blocks, and leaves other blocks', () => {
  const md = markdown(new MarkdownIt(), () => '#005f73 round dark'), out = md.render(`\`\`\`saydraw\n${good}\`\`\`\n\n\`\`\`ddc\n${good}\`\`\`\n\n\`\`\`js\nlet a;\n\`\`\`\n`);
  assert.equal(out.match(/<svg/g)?.length, 2); assert.match(out, /language-js/);
  const ids = [...out.matchAll(/ id="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length, 'each id is there one time');
  const wrong = md.render(`\`\`\`saydraw\n${bad.replace('Web shop', '<script>')}\`\`\`\n`); assert.match(wrong, /Line \d+:/); assert.doesNotMatch(wrong, /<script|<svg/);
  assert.match(markdown(new MarkdownIt(), () => 'nice').render('```saydraw\n' + good + '```'), /the style &quot;nice&quot; is not known/);
});

test('the page permits no script', () => { assert.match(page(undefined, []), /default-src 'none'/); assert.doesNotMatch(page(undefined, [{ line: 1, msg: '<script>' }]), /<script/); });

test('the colours of the editor know the first word of each type', () => {
  const grammar = JSON.parse(fs.readFileSync(path.join(root, 'editors/vscode/syntaxes/saydraw.tmLanguage.json'), 'utf8')), word = new RegExp(grammar.patterns.find((p: any) => p.name === 'storage.type.saydraw').match);
  for (const t of Object.keys(TYPES)) assert.equal(`${t} "A"`.match(word)?.[1], t); assert.doesNotMatch('web -> orders "HTTPS"', word);
});

test('the extension shows the errors and the drawing, and saves a file', async () => {
  const code = (await build({ entryPoints: [path.join(root, 'editors/vscode/extension.ts')], bundle: true, platform: 'node', format: 'cjs', external: ['vscode'], write: false })).outputFiles[0].text;
  const on: Record<string, (x: any) => void> = {}, commands: Record<string, () => any> = {}, found = new Map<string, any[]>(), files = new Map<string, Uint8Array>(), panels: any[] = [];
  const uri = (p: string): any => ({ path: p, toString: () => `file://${p}`, with: (c: any) => uri(c.path) }), listen = (name: string) => (f: any) => { on[name] = f; return {}; };
  let text = good, setting = 'editorial', target = '/w/shop.pptx';
  const doc = { languageId: 'saydraw', uri: uri('/w/shop.dd'), getText: () => text, get lineCount() { return text.split('\n').length; }, lineAt: (n: number) => { const t = text.split('\n')[n]; return { lineNumber: n, text: t, firstNonWhitespaceCharacterIndex: t.length - t.trimStart().length }; } };
  const vscode = {
    DiagnosticSeverity: { Error: 0, Warning: 1 }, ViewColumn: { Beside: -2 }, ConfigurationTarget: { Global: 1, Workspace: 2 }, Range: class { a; constructor(...a: number[]) { this.a = a; } }, Diagnostic: class { range; message; severity; constructor(r: any, m: string, s: number) { this.range = r; this.message = m; this.severity = s; } },
    Uri: { joinPath: (u: any, p: string) => uri(`${u.path}/${p}`) },
    languages: { createDiagnosticCollection: () => ({ set: (u: any, d: any[]) => found.set(u.path, d), delete: (u: any) => found.delete(u.path) }) },
    commands: { registerCommand: (n: string, f: any) => { commands[n] = f; return {}; }, executeCommand: async () => {} },
    window: { activeTextEditor: { document: doc }, showErrorMessage: async (m: string) => assert.fail(m), showSaveDialog: async () => uri(target), createWebviewPanel: () => { const p = { webview: { html: '' }, onDidDispose: () => {}, reveal: () => {} }; panels.push(p); return p; } },
    workspace: {
      workspaceFolders: [{ uri: uri('/w') }], textDocuments: [doc], getConfiguration: () => ({ get: () => setting }),
      fs: { readFile: async (u: any) => new TextEncoder().encode(u.path === '/w/brand.json' ? '{ "extends": "signal", "palette": { "accent": "#005f73" } }' : ''), writeFile: async (u: any, b: Uint8Array) => { files.set(u.path, b); } },
      onDidOpenTextDocument: listen('open'), onDidChangeTextDocument: listen('change'), onDidCloseTextDocument: listen('close'), onDidSaveTextDocument: listen('save'), onDidChangeConfiguration: listen('setting'),
    },
  };
  const module: any = { exports: {} }, require = createRequire(import.meta.url);
  vm.runInThisContext(`(function (module, exports, require) {${code}\n})`)(module, module.exports, (n: string) => n === 'vscode' ? vscode : require(n));
  const context = { subscriptions: [] as unknown[] }, api = await module.exports.activate(context), wait = (ms: number) => new Promise(r => setTimeout(r, ms));
  assert.equal(typeof api.extendMarkdownIt, 'function'); assert.deepEqual(found.get('/w/shop.dd'), []);
  commands['saydraw.preview'](); const html = () => panels[0].webview.html as string; assert.match(html(), /<svg/);
  text = bad; on.change({ document: doc }); await wait(200);
  const [error] = found.get('/w/shop.dd')!; assert.equal(error.severity, 0); assert.equal(text.split('\n')[error.range.a[0]].slice(error.range.a[1]), 'web -> order "HTTPS"'); assert.match(html(), /class="old"><svg/, 'the last drawing stays');
  text = good; setting = 'brand.json'; on.setting({ affectsConfiguration: () => true }); await wait(20); assert.match(html(), /#005f73/i);
  await commands['saydraw.save'](); assert.equal(Buffer.from(files.get('/w/shop.pptx')!).subarray(0, 2).toString(), 'PK');
  target = '/w/shop.svg'; await commands['saydraw.save'](); assert.match(new TextDecoder().decode(files.get('/w/shop.svg')), /^<svg/);
  on.close(doc); assert.equal(found.size, 0);
});
