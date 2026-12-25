// Makes src/icons.ts from the files of the icon projects. Run it only to add or change an icon:
//
//   npm pack @tabler/icons simple-icons        (unpack each one in its own folder)
//   git clone https://github.com/cathrynlavery/diagram-design
//   node scripts/icons.ts <tabler folder> <simple-icons folder> <diagram-design folder>
//
// NOTICE.md names the source and the license of each icon. Do not add an icon without a clear license.
import fs from 'node:fs';
import path from 'node:path';

const [tabler, simple, original] = process.argv.slice(2);
if (!original) { console.error('Usage: node scripts/icons.ts <tabler folder> <simple-icons folder> <diagram-design folder>'); process.exit(2); }

/** Each entry is `name`, or `name=file`. The sources are t (Tabler Icons), s (Simple Icons) and o (a file that diagram-design found). */
const GROUPS: Record<string, string> = {
  'People': 't: user users admin=user-shield robot support=headset',
  'Devices': 't: laptop=device-laptop phone=device-mobile desktop=device-desktop browser printer camera sensor=broadcast chip=cpu',
  'Compute': 't: server container=package vm=cube function terminal code app=apps settings tool worker=settings-automation',
  'Network': 't: cloud internet=world cdn=world-www firewall=wall vpn=shield-lock load-balancer=arrows-split gateway=door-enter dns=tag router switch=arrows-right-left nat=replace proxy=route-square jump-host=stairs-up wifi network',
  'Data': 't: database file files folder document=file-text log=logs queue=stack-2 cache=bolt bucket backup=device-floppy archive search table filter schema transform stream=wave-sine',
  'Kubernetes': 't: pod=hexagon node=topology-star service=world-cog deployment=rocket ingress=arrow-right-rhombus volume=device-sd-card',
  'Actions': 't: api=braces webhook request=arrow-right response=arrow-left sync=refresh upload download send share play=player-play pause=player-pause edit=pencil',
  'Security': 't: lock key shield certificate fingerprint identity=id-badge-2',
  'Status': 't: alert=alert-triangle check=circle-check error=circle-x flag target star bug idea=bulb',
  'Development': 't: git-branch pipeline=git-merge test=test-pipe monitoring=chart-line dashboard=layout-dashboard chart=chart-bar report=report-analytics',
  'AI': 't: ai=sparkles brain agent=ai-agent chat=message-chatbot',
  'Business': 't: mail=mail message=message bell calendar clock money=cash card=credit-card wallet invoice=file-invoice receipt cart=shopping-cart contract=file-certificate clipboard list=list-check law=gavel presentation',
  'Places': 't: home office=building bank=building-bank store=building-store factory=building-factory-2 warehouse=building-warehouse hospital=building-hospital school truck plane ship location=map-pin energy=plug leaf',
  'Files': 't: pdf=file-type-pdf word=file-type-docx excel=file-type-xls csv=file-type-csv txt=file-type-txt sql image=photo video',
  'Cloud products': 't: aws=brand-aws azure=brand-azure docker=brand-docker terraform=brand-terraform github=brand-github gitlab=brand-gitlab git=brand-git windows=brand-windows apple=brand-apple android=brand-android teams=brand-teams slack=brand-slack stripe=brand-stripe openai=brand-openai | s: gcp=googlecloud kubernetes helm argo istio nginx cloudflare vercel gitea vault ansible linux claude=claude anthropic huggingface ollama jira confluence sap shopify',
  'Databases': 's: postgres=postgresql mongodb mariadb elasticsearch snowflake databricks duckdb clickhouse cassandra=apachecassandra sqlite supabase firebase bigquery=googlebigquery neo4j | t: mysql=brand-mysql | o: redis=logz/redis starrocks=logz/starrocks oracle=simple/oracle sqlserver=simple/microsoftsqlserver minio=simple/minio hive=simple/apachehive',
  'Data products': 's: kafka=apachekafka rabbitmq spark=apachespark flink=apacheflink airflow=apacheairflow nifi=apachenifi trino superset=apachesuperset redash metabase looker jupyter temporal mlflow qgis | o: tableau=simple/tableau powerbi=simple/powerbi hop=url/hop sas=url/sas spss=devicon/spss-plain rstudio=devicon/rstudio-plain',
  'Operations products': 's: grafana prometheus datadog newrelic splunk sentry pagerduty okta auth0 | o: keycloak=simple/keycloak | t: active-directory=address-book',
  'Languages and frameworks': 's: python typescript nodejs=nodedotjs react go dotnet spring django fastapi flask graphql tensorflow pytorch | t: javascript=brand-javascript java=coffee rust=brand-rust php=brand-php vue=brand-vue angular=brand-angular r=letter-r',
};
/** Files that are there with a different license than the rest of Simple Icons. Only these licenses are permitted. */
const PERMITTED = new Set(['CC0-1.0', 'MIT', 'BSD-3-Clause', 'Apache-2.0']);

type Cmd = [string, ...number[]];
/** Reads a path and gives it with absolute M, L, C, A and Z only. */
function absolute(d: string): Cmd[] {
  const out: Cmd[] = [], tokens = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi)!; let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, qx = 0, qy = 0, last = '';
  let rest = ''; const num = () => { if (rest) { const v = rest; rest = ''; return Number(v); } return Number(tokens[i++]); };
  // The two flags of an arc can be written without a space: "0 01.5" or "a1 1 0 011 1".
  const flag = () => { const t = rest || tokens[i++]; const c = t[0]; rest = t.slice(1); if (c !== '0' && c !== '1') throw new Error('flag: ' + t); return Number(c); };
  while (i < tokens.length || rest) {
    if (!rest && /[a-z]/i.test(tokens[i])) cmd = tokens[i++]; const up = cmd.toUpperCase(), rel = cmd !== up, bx = rel ? x : 0, by = rel ? y : 0;
    if (up === 'Z') { out.push(['Z']); x = sx; y = sy; last = 'Z'; continue; }
    if (up === 'M') { x = bx + num(); y = by + num(); sx = x; sy = y; out.push(['M', x, y]); cmd = rel ? 'l' : 'L'; }
    else if (up === 'L') { x = bx + num(); y = by + num(); out.push(['L', x, y]); }
    else if (up === 'H') { x = bx + num(); out.push(['L', x, y]); } else if (up === 'V') { y = by + num(); out.push(['L', x, y]); }
    else if (up === 'C' || up === 'S') { let x1 = last === 'C' || last === 'S' ? 2 * x - cx : x, y1 = last === 'C' || last === 'S' ? 2 * y - cy : y; if (up === 'C') { x1 = bx + num(); y1 = by + num(); } cx = bx + num(); cy = by + num(); x = bx + num(); y = by + num(); out.push(['C', x1, y1, cx, cy, x, y]); }
    else if (up === 'Q' || up === 'T') { const ox = x, oy = y; if (up === 'Q') { qx = bx + num(); qy = by + num(); } else { const m = last === 'Q' || last === 'T'; qx = m ? 2 * x - qx : x; qy = m ? 2 * y - qy : y; } x = bx + num(); y = by + num(); out.push(['C', ox + 2 / 3 * (qx - ox), oy + 2 / 3 * (qy - oy), x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), x, y]); }
    else if (up === 'A') { const rx = num(), ry = num(), tilt = num(), large = flag(), sweep = flag(); x = bx + num(); y = by + num(); out.push(['A', rx, ry, tilt, large, sweep, x, y]); }
    else throw new Error(`command ${cmd}`);
    last = up;
  }
  return out;
}
const n = (v: number) => String(Math.round(v * 100) / 100).replace(/^(-?)0\./, '$1.');
function read(svg: string, solid: boolean): string {
  const body = svg.replace(/<defs[\s\S]*?<\/defs>|<metadata[\s\S]*?<\/metadata>|<title[\s\S]*?<\/title>/g, ''), paths = [...body.matchAll(/<path\b[^>]*?\bd\s*=\s*"([^"]+)"[^>]*>/g)].map(m => m[1]).filter(d => !/^M0 0h24v24H0z$/.test(d));
  if (/<(circle|rect|line|polygon|polyline|ellipse|use)\b/.test(body) || !paths.length) throw new Error('only paths are possible');
  let list = paths.map(absolute); const size = Number(svg.match(/<svg[^>]*?\bwidth="([\d.]+)/)?.[1] ?? 24), box = svg.match(/viewBox="([^"]+)"/)?.[1].split(/[\s,]+/).map(Number) ?? [0, 0, size, size];
  // A drawing with a different size gets the size 24, in the middle. The file can be outside its view box, so its own area counts.
  if (solid && box.some((v, i) => v !== [0, 0, 24, 24][i])) {
    const p = list.flat().flatMap(([c, ...v]) => c === 'Z' ? [] : c === 'A' ? [[v[5], v[6]]] : Array.from({ length: v.length / 2 }, (_, i) => [v[2 * i], v[2 * i + 1]])), x0 = Math.min(...p.map(q => q[0])), x1 = Math.max(...p.map(q => q[0])), y0 = Math.min(...p.map(q => q[1])), y1 = Math.max(...p.map(q => q[1])), k = 24 / Math.max(x1 - x0, y1 - y0), dx = 12 - k * (x0 + x1) / 2, dy = 12 - k * (y0 + y1) / 2;
    list = list.map(l => l.map(([c, ...v]): Cmd => c === 'A' ? ['A', v[0] * k, v[1] * k, v[2], v[3], v[4], v[5] * k + dx, v[6] * k + dy] : [c, ...v.map((q, i) => q * k + (i % 2 ? dy : dx))]));
  }
  return list.flat().map(([c, ...v]) => c + v.map(n).join(' ')).join('');
}

const licenses = new Map<string, string>(); { const raw = JSON.parse(fs.readFileSync(path.join(simple, 'data/simple-icons.json'), 'utf8')), slug = (t: string) => t.toLowerCase().replace(/\+/g, 'plus').replace(/\./g, 'dot').replace(/&/g, 'and').normalize('NFD').replace(/[^a-z0-9]/g, ''); for (const i of raw.icons ?? raw) licenses.set(i.slug ?? slug(i.title), i.license?.type ?? 'CC0-1.0'); }
const lines: string[] = [], seen = new Set<string>(), other: string[] = [];
for (const [group, text] of Object.entries(GROUPS)) for (const part of text.split('|')) {
  const [source, names] = part.trim().split(/:\s*/, 2) as ['t' | 's' | 'o', string];
  for (const word of names.split(' ')) {
    const [name, file = name] = word.split('='); if (seen.has(name)) throw new Error(`${name} is there two times`); seen.add(name);
    const at = source === 't' ? path.join(tabler, 'icons/outline', file) : source === 's' ? path.join(simple, 'icons', file) : path.join(original, 'scripts/vendor/icons', file);
    if (source === 's') { const l = licenses.get(file) ?? 'unknown'; if (!PERMITTED.has(l)) throw new Error(`${name}: the license is ${l}`); if (l !== 'CC0-1.0') other.push(`${name} (${l})`); }
    try { lines.push(`  ${/^[a-z]\w*$/.test(name) ? name : `'${name}'`}: ['${group}', ${source === 't' ? 0 : 1}, '${read(fs.readFileSync(at + '.svg', 'utf8'), source !== 't')}'],`); } catch (e) { throw new Error(`${name}: ${(e as Error).message}`); }
  }
}
const head = fs.readFileSync(new URL('../src/icons.ts', import.meta.url), 'utf8').split('// ---- made by scripts/icons.ts ----')[0];
fs.writeFileSync(new URL('../src/icons.ts', import.meta.url), `${head}// ---- made by scripts/icons.ts ----\nconst DATA: Record<string, [group: string, solid: 0 | 1, d: string]> = {\n${lines.join('\n')}\n};\n`);
console.log(`${lines.length} icons. Simple Icons with a license that is not CC0: ${other.join(', ')}`);
