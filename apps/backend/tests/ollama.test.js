import test from 'node:test';
import assert from 'node:assert/strict';
import { recommend } from '../app/stylist.js';

const rows = [{ id: 'a', name: 'Белая рубашка', category: 'top', color: 'белый', photo: 'not-read.jpg' }];
const config = { ollamaUrl: 'http://localhost:11434', ollamaModel: 'byclothes-stylist' };
const ok = { status: 'ok', item_ids: ['a'], reason: 'Подходит для офиса', missing: [] };

test('Ollama receives descriptions and required item, without photos', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, config.ollamaUrl + '/api/chat');
    const body = JSON.parse(options.body);
    const input = JSON.parse(body.messages[0].content);
    assert.equal(body.model, config.ollamaModel);
    assert.deepEqual(input.required_item_ids, ['a']);
    assert.deepEqual(input.wardrobe, [{ id: 'a', description: 'Белая рубашка, Верх, белый' }]);
    return Response.json({ message: { content: JSON.stringify(ok) } });
  });
  const result = await recommend(rows, { anchor_id: 'a' }, config);
  assert.equal(result.mode, 'ollama');
  assert.deepEqual(result.outfits[0].item_ids, ['a']);
});

test('clarification is displayed without creating an outfit', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ message: { content: JSON.stringify({ ...ok, status: 'needs_clarification', item_ids: [], missing: ['Уточните погоду'] }) } }));
  const result = await recommend(rows, {}, config);
  assert.deepEqual(result.outfits, []);
  assert.match(result.message, /Уточните погоду/);
});

for (const [label, result] of Object.entries({ unknown: { ...ok, item_ids: ['fake'] }, duplicate: { ...ok, item_ids: ['a', 'a'] }, empty: { ...ok, item_ids: [] }, missingAnchor: { ...ok, item_ids: ['b'] }, invalid: null })) {
  test('rejects ' + label, async t => {
    t.mock.method(globalThis, 'fetch', async () => Response.json({ message: { content: JSON.stringify(result) } }));
    await assert.rejects(recommend([...rows, { id: 'b' }], { anchor_id: 'a' }, config), { status: 502 });
  });
}

test('connection failure returns 502 without demo fallback', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
  await assert.rejects(recommend(rows, {}, config), { status: 502 });
});
