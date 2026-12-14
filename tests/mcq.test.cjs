// Run after `python3 build.py`: node --test tests/mcq.test.cjs
// Exercise the site's real data ingestion, filtering and grading without a browser dependency.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'site/app.js'), 'utf8');
const context = vm.createContext({
  URLSearchParams,
  localStorage: { getItem: () => null },
  document: { readyState: 'loading', addEventListener() {} },
});
vm.runInContext(source.replace(/\}\)\(\);\s*$/, `
  globalThis.api = { DB, ingest, finalize, mcqPool, mcqKeys, mcqResult, feedPool, practiceSet };
})();`), context);
const { DB, ingest, finalize, mcqPool, mcqKeys, mcqResult, feedPool, practiceSet } = context.api;
const read = file => JSON.parse(fs.readFileSync(path.join(root, 'dist/data', file), 'utf8'));
const index = read('index.json');
index.subjects.forEach((meta, i) => ingest(meta, read(meta.file), i));
finalize();
const S = DB.byId.physics;
const pool = mcqPool(S, '', '');

test('real question bank supplies complete physics MCQs with reliable answers and no repeats', () => {
  assert.ok(pool.length > 1000);
  const seen = new Set();
  for (const r of pool) {
    assert.equal(r.S.id, 'physics');
    assert.equal(r.type, 'mcq');
    assert.equal(r.ans, 'ok');
    assert.ok(!r.disputed && !r.removed && !r.partRemoved);
    assert.ok(r.img || r.text);
    assert.ok(mcqKeys(r).length);
    const key = r.gk || r.id;
    assert.ok(!seen.has(key), `Repeated question: ${r.id}`);
    seen.add(key);
    if (r.img) assert.ok(fs.existsSync(path.join(root, 'dist/img', r.ex.id, r.img)));
  }
  console.log(`${pool.length} usable MCQs checked`);
});

test('topic, subtopic and syllabus filters combine, including empty results', () => {
  for (const topic of ['A', 'A.1', 'C', 'E.3']) {
    const filtered = mcqPool(S, topic, 'physics-2023');
    assert.ok(filtered.length);
    for (const r of filtered) {
      assert.ok(r.tset.has(topic));
      assert.equal(r.ex.sy, 'physics-2023');
      assert.equal(r.ex.paper, '1A');
    }
  }
  assert.equal(mcqPool(S, 'unknown', '').length, 0);
  assert.equal(mcqPool(S, '', 'unknown').length, 0);
});

test('shuffle is reproducible, complete, and changes with the seed', () => {
  const ids = seed => Array.from(practiceSet(pool, pool.length, seed), r => r.id);
  const first = ids('phone');
  assert.deepEqual(ids('phone'), first);
  assert.notDeepEqual(ids('new'), first);
  assert.equal(new Set(first).size, pool.length);
  assert.equal(practiceSet([], 10, 'empty').length, 0);
});

test('correct, incorrect and revealed answers remain distinct for every real MCQ', () => {
  for (const r of pool) {
    const key = mcqKeys(r)[0];
    const wrong = ['A', 'B', 'C', 'D'].find(letter => !mcqKeys(r).includes(letter));
    assert.equal(mcqResult(r, key), 'correct');
    if (wrong) assert.equal(mcqResult(r, wrong), 'incorrect');
    assert.equal(mcqResult(r, 'reveal'), 'revealed');
    for (const invalid of [undefined, null, '', 'saved-bad-value']) {
      assert.equal(mcqResult(r, invalid), 'unanswered');
    }
  }
  assert.equal(mcqResult({ mcq: 'A / C' }, 'C'), 'correct');
  for (const key of [null, 'unknown', 'A or Z']) assert.equal(mcqKeys({ mcq: key }).length, 0);
});

test('unreliable, missing and incomplete questions cannot enter a drill', () => {
  const base = pool[0];
  for (const patch of [
    { disputed: true }, { ans: 'suspect' }, { ans: 'missing' }, { mcq: null },
    { removed: true }, { partRemoved: true }, { flags: ['source-incomplete'] },
    { flags: ['crop-bad'] }, { img: null, text: null }, { type: 'data' },
  ]) {
    assert.equal(mcqPool({ rows: [{ ...base, ...patch }] }, '', '').length, 0);
  }
});


test('written feeds contain maths/physics questions with usable markschemes, never MCQs', () => {
  for (const [subject, mode] of [['math', 'math'], ['physics', 'physics']]) {
    const rows = feedPool(DB.byId[subject], '', '', mode);
    assert.ok(rows.length > 1000);
    for (const r of rows) {
      assert.notEqual(r.type, 'mcq');
      assert.equal(r.S.id, subject);
      assert.ok(r.msImg || r.mstext);
      if (r.msImg) assert.ok(fs.existsSync(path.join(root, 'dist/img', r.ex.id, r.msImg)));
    }
    console.log(`${rows.length} ${subject} written questions checked`);
    const sample = rows.find(r => r.su.length);
    const filtered = feedPool(DB.byId[subject], sample.su[0], sample.ex.sy, mode);
    assert.ok(filtered.length);
    assert.ok(filtered.every(r => r.tset.has(sample.su[0]) && r.ex.sy === sample.ex.sy));
  }
});
