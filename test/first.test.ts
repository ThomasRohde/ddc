// The first step on the site: the small example, the key, arrows alone, and ordinary sentences.
import { draw } from '../site/draw.ts';
import { fromArrows, isProse, keyOf, noFence, requestOf, START } from '../site/first.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check } from '../src/index.ts';
import { EXAMPLES } from '../src/package.ts';

const STORY = 'A customer sends an order to a web shop. The web shop sends it to the order service. The order service checks the stock, asks the payment company for the money, and tells the warehouse to send the goods. The warehouse is the most important part.';

test('the first example is correct, and the key explains its lines', () => {
  const r = check(START); assert.deepEqual(r.errors, []); assert.deepEqual(r.warnings, []);
  assert.deepEqual(keyOf(START).map(k => k.line), ['box shop "Cake shop"', 'customer -> shop "orders a cake"', 'focal']);
  for (const [name, text] of Object.entries(EXAMPLES)) for (const k of keyOf(text)) assert.ok(text.includes(k.line), `${name}: ${k.line}`);
});

test('arrows alone give a correct text with all names', () => {
  for (const text of ['Customer -> Web shop', 'Customer -> Web shop: sends an order\nWeb shop --> Stock "asks"\n\nStock -> Customer', '"Web shop" -> Müller & Søn', '1 -> 2']) {
    const full = fromArrows(text); assert.ok(full, text); assert.deepEqual(check(full).errors, [], full); assert.equal(draw(text, 'signal', 'x').error, undefined);
  }
  assert.match(fromArrows('Customer -> Web shop: sends an order')!, /box Customer "Customer"\nbox Web_shop "Web shop"\n\nCustomer -> Web_shop "sends an order"/);
  for (const text of ['', 'Customer ->', 'Customer -> Web shop\nand more', START, 'digraph { a -> b }']) assert.equal(fromArrows(text), undefined, text);
});

test('the page knows ordinary sentences, and does not take a diagram for them', () => {
  for (const text of [STORY, 'Graph the way an order goes to a customer.', 'we have a web shop and a warehouse', 'Kunden sender en ordre til butikken.\n\nButikken sender varerne.', 'The "big" shop sells cakes; the small shop (in town) sells bread.', '- The customer orders a cake\n- The baker makes the cake', '顧客が注文を送ります。']) { const r = draw(text, 'signal', 'x'); assert.ok(r.error && r.prose, text); }
  for (const [name, text] of Object.entries(EXAMPLES)) for (const t of [text, text.replace(/^about.*\n/m, ''), text.split('\n').slice(1).join('\n'), text.split('\n')[0]]) assert.ok(!isProse(t), name);
  for (const text of ['', 'Customer', 'architecture Payments', 'flowchart LR\n  A --', 'sequenceDiagram\n  Alice says hello to Bob and Carol']) assert.ok(!(draw(text, 'signal', 'x') as { prose?: boolean }).prose, text);
});

test('the request has the sentences and the rules, and an answer in a code block is drawn', () => {
  const r = requestOf(STORY, 'THE RULES'); assert.ok(r.includes(STORY) && r.includes('THE RULES'));
  assert.equal(draw('```saydraw\n' + START + '```\n', 'signal', 'x').error, undefined);
  assert.equal(noFence('```\ngraph "A"\n```').split('\n').indexOf('graph "A"'), 1);
});
