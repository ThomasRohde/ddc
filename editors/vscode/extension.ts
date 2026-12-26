// The VS Code extension: the drawing next to the text, the errors in the text, and the diagrams in the Markdown preview.
import * as vscode from 'vscode';
import { compile, STYLES, type Options } from '../../src/index.ts';
import { draw, markdown, page } from './render.ts';

type Style = Options['style'];
let style: Style = 'editorial';
const setting = () => vscode.workspace.getConfiguration('saydraw').get<string>('style') || 'editorial';
const styleFile = () => { const root = vscode.workspace.workspaceFolders?.[0]?.uri, name = setting(); return Object.hasOwn(STYLES, name) || !root ? undefined : vscode.Uri.joinPath(root, name); };

/** Reads the setting. A name of a style or a taste is used as it is: if it is not known, `compile` tells it. */
async function readStyle() {
  const file = styleFile(); style = setting(); if (!file || !file.path.endsWith('.json')) return;
  try { style = JSON.parse(new TextDecoder().decode(await vscode.workspace.fs.readFile(file))); }
  catch (e) { style = 'editorial'; void vscode.window.showErrorMessage(`Saydraw cannot read the style ${file.path}: ${(e as Error).message}`); }
}

export async function activate(context: vscode.ExtensionContext) {
  const problems = vscode.languages.createDiagnosticCollection('saydraw'), panels = new Map<string, { panel: vscode.WebviewPanel; svg?: string }>(), timers = new Map<string, ReturnType<typeof setTimeout>>();
  const isDiagram = (d: vscode.TextDocument) => d.languageId === 'saydraw';

  function update(d: vscode.TextDocument) {
    if (!isDiagram(d)) return;
    const r = draw(d.getText(), style), at = (severity: vscode.DiagnosticSeverity) => (p: { line: number; msg: string }) => {
      const line = d.lineAt(Math.min(Math.max(p.line, 1), d.lineCount) - 1), found = new vscode.Diagnostic(new vscode.Range(line.lineNumber, line.firstNonWhitespaceCharacterIndex, line.lineNumber, line.text.length), p.msg, severity); found.source = 'saydraw'; return found;
    };
    problems.set(d.uri, [...r.errors.map(at(vscode.DiagnosticSeverity.Error)), ...r.warnings.map(at(vscode.DiagnosticSeverity.Warning))]);
    const open = panels.get(d.uri.toString()); if (!open) return;
    open.svg = r.svg ?? open.svg; open.panel.webview.html = page(open.svg, r.errors);
  }
  const updateAll = () => vscode.workspace.textDocuments.forEach(update);
  const forget = (key: string) => { clearTimeout(timers.get(key)); timers.delete(key); };

  async function save() {
    const d = vscode.window.activeTextEditor?.document; if (!d || !isDiagram(d)) return;
    const { svg, errors } = draw(d.getText(), style); if (!svg) { void vscode.window.showErrorMessage(`Line ${errors[0].line}: ${errors[0].msg}`); return; }
    const target = await vscode.window.showSaveDialog({ defaultUri: d.uri.with({ path: d.uri.path.replace(/\.dd$/, '') + '.svg' }), filters: { 'SVG': ['svg'], 'PowerPoint': ['pptx'], 'HTML': ['html'] } }); if (!target) return;
    const r = compile(d.getText(), { style }); if (!r.ok) return;
    await vscode.workspace.fs.writeFile(target, target.path.endsWith('.pptx') ? r.pptx() : new TextEncoder().encode(target.path.endsWith('.html') ? r.html : r.svg));
  }

  function preview() {
    const d = vscode.window.activeTextEditor?.document; if (!d || !isDiagram(d)) return;
    const key = d.uri.toString(), open = panels.get(key); if (open) { open.panel.reveal(undefined, true); return; }
    const panel = vscode.window.createWebviewPanel('saydraw.preview', `Drawing: ${d.uri.path.split('/').pop()}`, { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true }, { enableScripts: false, localResourceRoots: [] });
    panels.set(key, { panel }); panel.onDidDispose(() => panels.delete(key)); update(d);
  }

  async function selectStyle() {
    const chosen = await vscode.window.showQuickPick(Object.values(STYLES).map(s => ({ label: s.name, detail: s.description })), { placeHolder: 'The style of all Saydraw drawings' });
    if (chosen) await vscode.workspace.getConfiguration('saydraw').update('style', chosen.label, vscode.workspace.workspaceFolders ? vscode.ConfigurationTarget.Workspace : vscode.ConfigurationTarget.Global);
  }

  const styleChanged = async () => { await readStyle(); updateAll(); void vscode.commands.executeCommand('markdown.preview.refresh'); };
  context.subscriptions.push(problems,
    vscode.commands.registerCommand('saydraw.preview', preview), vscode.commands.registerCommand('saydraw.style', selectStyle), vscode.commands.registerCommand('saydraw.save', save),
    vscode.workspace.onDidOpenTextDocument(update),
    vscode.workspace.onDidChangeTextDocument(e => { if (!isDiagram(e.document)) return; const key = e.document.uri.toString(); clearTimeout(timers.get(key)); timers.set(key, setTimeout(() => { timers.delete(key); update(e.document); }, 150)); }),
    vscode.workspace.onDidCloseTextDocument(d => { forget(d.uri.toString()); problems.delete(d.uri); }),
    vscode.workspace.onDidSaveTextDocument(d => { if (d.uri.toString() === styleFile()?.toString()) void styleChanged(); }),
    vscode.workspace.onDidChangeConfiguration(e => { if (e.affectsConfiguration('saydraw.style')) void styleChanged(); }));
  await readStyle(); updateAll();
  return { extendMarkdownIt: (md: any) => markdown(md, () => style) };
}
