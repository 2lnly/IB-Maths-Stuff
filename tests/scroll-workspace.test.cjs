const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { makeDOM } = require('./dom.cjs');
const root = path.resolve(__dirname, '..');
function app(storage = new Map()) {
  const { document, window } = makeDOM(), location = { hash: '' }, errors = [];
  const localStorage = { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) };
  const context = vm.createContext({ document, window, location, localStorage, URLSearchParams, setTimeout, clearTimeout,
    console: { error: e => errors.push(e) }, history: {
      pushState: (_, __, hash) => { location.hash = hash; }, replaceState: (_, __, hash) => { location.hash = hash; },
    } });
  vm.runInContext(fs.readFileSync(path.join(root, 'site/workpad.js'), 'utf8'), context);
  const source = fs.readFileSync(path.join(root, 'site/app.js'), 'utf8');
  vm.runInContext(source.replace(/\}\)\(\);\s*$/, `
    globalThis.api = { DB, ingest, finalize, route, useMain: function (el) { main = el; } };
  })();`), context);
  const read = file => JSON.parse(fs.readFileSync(path.join(root, 'dist/data', file), 'utf8'));
  read('index.json').subjects.forEach((meta, i) => context.api.ingest(meta, read(meta.file), i));
  context.api.finalize();
  const main = document.body.appendChild(document.createElement('main')); context.api.useMain(main);
  const navigate = hash => { location.hash = hash; context.api.route(); assert.deepEqual(errors, []); };
  return { document, window, main, storage, localStorage, navigate, location,
    close: () => window.QWork.disposeAll(), q: s => document.querySelector(s) };
}
const click = (root, selector) => { const el = root.querySelector(selector); assert.ok(el, selector); el.click(); return el; };
function stroke(svg, scale = 1, end = 'pointerup') {
  svg.scale = scale;
  const base = { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0 };
  svg.emit('pointerdown', { ...base, clientX: 100 * scale, clientY: 20 * scale });
  svg.emit('pointermove', { ...base, clientX: 300 * scale, clientY: 40 * scale });
  svg.emit(end, base);
}

test('all three feeds render, reveal answers, load more and resume separately', () => {
  const a = app();
  try {
    for (const mode of ['mcq', 'math', 'physics']) {
      a.navigate('#/scroll?mode=' + mode + '&seed=phone');
      const cards = a.main.querySelectorAll('.mcq-card'); assert.equal(cards.length, 10);
      const first = cards[0];
      assert.equal(first.querySelectorAll('[data-choice]').length, mode === 'mcq' ? 4 : 0);
      assert.ok(first.querySelector('.mcq-feedback').hidden);
      click(first, '[data-reveal]');
      assert.equal(first.querySelector('.mcq-feedback').hidden, false);
      assert.match(first.querySelector('.mcq-feedback').textContent, mode === 'mcq' ? /Correct answer/ : /Markscheme/);
      if (mode !== 'mcq') {
        assert.ok(first.querySelector('.mcq-feedback .pageimg'));
        click(first, '[data-reveal]'); assert.ok(first.querySelector('.mcq-feedback').hidden);
        click(first, '[data-reveal]'); assert.equal(first.querySelector('.mcq-feedback').hidden, false);
      }
      click(a.main, '#mcq-more'); assert.equal(a.main.querySelectorAll('.mcq-card').length, 20);
      const state = JSON.parse(a.storage.get('qdb-scroll-' + mode));
      assert.equal(state.mode, mode); assert.equal(Object.keys(state.answers).length, 1);
    }
    a.navigate('#/scroll?mode=math');
    assert.equal(a.main.querySelectorAll('.mcq-card').length, 20);
    assert.equal(a.main.querySelector('.mcq-feedback').hidden, false);
    const select = a.q('#feed-mode'); select.value = 'physics'; select.emit('change');
    assert.match(a.location.hash, /mode=physics/);
    assert.equal(a.main.querySelector('.mcq-feedback').hidden, false);
    a.navigate('#/mcq?seed=legacy'); assert.equal(a.main.querySelectorAll('[data-choice]').length, 40);
  } finally { a.close(); }
});

test('typing, pad strokes and annotations persist independently for each question', () => {
  const storage = new Map(), a = app(storage);
  let id;
  try {
    a.navigate('#/scroll?mode=math&seed=working');
    const card = a.q('.mcq-card'); id = card.getAttribute('data-id');
    click(card, '[data-work-open]');
    assert.ok(card.classList.contains('work-open'));
    const svg = card.querySelector('.work-board svg');
    stroke(svg); assert.equal(svg.querySelectorAll('path').length, 1);
    click(card, '[data-work-mode=notes]');
    const notes = card.querySelector('textarea'); notes.value = 'x² = 9\nx = ±3'; notes.emit('input'); notes.emit('blur');
    click(card, '[data-work-mode=ink]');
    const ink = card.querySelector('.work-ink'); assert.ok(ink.classList.contains('is-drawing'));
    stroke(ink, 0.5, 'pointercancel');
    click(card, '[data-ink-toggle]'); assert.equal(ink.classList.contains('is-drawing'), false);
    const saved = JSON.parse(storage.get('qdb-work-' + id));
    assert.equal(saved.notes, notes.value); assert.equal(saved.board.length, 1); assert.equal(saved.ink.length, 1);
    assert.deepEqual(saved.ink[0], [[100, 20], [300, 40]]);
    click(card, '[data-work-open]'); assert.ok(card.querySelector('[data-work-slot]').hidden);
    const second = a.main.querySelectorAll('.mcq-card')[1]; click(second, '[data-work-open]');
    assert.equal(second.querySelector('textarea').value, '');
    assert.equal(second.querySelectorAll('.work-board path').length, 0);
  } finally { a.close(); }
  const b = app(storage);
  try {
    b.navigate('#/scroll?mode=math&seed=working');
    const card = b.q('.mcq-card'); assert.equal(card.getAttribute('data-id'), id); click(card, '[data-work-open]');
    assert.equal(card.querySelector('textarea').value, 'x² = 9\nx = ±3');
    assert.equal(card.querySelectorAll('.work-board path').length, 1);
    assert.equal(card.querySelectorAll('.work-ink path').length, 1);
  } finally { b.close(); }
});

test('undo and clear affect only the selected drawing surface; clear can be undone', () => {
  const a = app();
  try {
    a.navigate('#/scroll?mode=physics&seed=undo'); const card = a.q('.mcq-card'); click(card, '[data-work-open]');
    const board = card.querySelector('.work-board svg'); stroke(board); stroke(board);
    click(card, '[data-undo]'); assert.equal(board.querySelectorAll('path').length, 1);
    click(card, '[data-clear]'); assert.equal(board.querySelectorAll('path').length, 0);
    click(card, '[data-undo]'); assert.equal(board.querySelectorAll('path').length, 1);
    click(card, '[data-work-mode=ink]'); stroke(card.querySelector('.work-ink'));
    click(card, '[data-clear]'); assert.equal(card.querySelectorAll('.work-ink path').length, 0);
    assert.equal(board.querySelectorAll('path').length, 1);
  } finally { a.close(); }
});

test('split view restores the same question and working, and route changes flush pending notes', async () => {
  const a = app();
  try {
    a.navigate('#/scroll?mode=math&seed=split');
    const card = a.q('.mcq-card'), question = card.querySelector('[data-work-question]');
    click(card, '[data-work-split]');
    const dialog = a.q('dialog'); assert.ok(dialog.open); assert.ok(dialog.contains(question));
    const notes = dialog.querySelector('textarea'); notes.value = 'Keep this working'; notes.emit('input');
    click(dialog, '[data-close]'); await Promise.resolve();
    assert.equal(a.q('dialog'), null); assert.ok(card.contains(question)); assert.ok(card.contains(notes));
    click(card, '[data-work-split]');
    notes.value = 'Saved when switching subject'; notes.emit('input');
    a.navigate('#/scroll?mode=physics&seed=other'); await Promise.resolve();
    assert.equal(a.q('dialog'), null); assert.notEqual(a.document.body.style.overflow, 'hidden');
    assert.equal(JSON.parse(a.storage.get('qdb-work-' + card.getAttribute('data-id'))).notes, notes.value);
  } finally { a.close(); }
});

test('storage failure preserves working in memory and explains that it is not saved', () => {
  const a = app();
  try {
    a.navigate('#/scroll?mode=math&seed=quota'); const card = a.q('.mcq-card'); click(card, '[data-work-open]');
    a.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
    const notes = card.querySelector('textarea'); notes.value = 'Do not lose this'; notes.emit('input'); notes.emit('blur');
    assert.match(card.querySelector('.work-status').textContent, /Could not save/);
    a.navigate('#/scroll?mode=math&seed=quota'); const restored = a.q('.mcq-card'); click(restored, '[data-work-open]');
    assert.equal(restored.querySelector('textarea').value, 'Do not lose this');
  } finally { a.close(); }
});
