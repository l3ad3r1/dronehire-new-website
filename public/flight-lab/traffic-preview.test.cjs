const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('preview follows the clock in auto and supports manual overrides', () => {
  let now = Date.parse('2026-12-28T03:00:00Z'); // Monday 08:30 IST
  let listener, tick, cleared;
  const select = {
    value: 'auto',
    addEventListener(type, fn) { assert.equal(type, 'change'); listener = fn; },
    removeEventListener(type, fn) { assert.equal(type, 'change'); assert.equal(fn, listener); listener = null; }
  };
  const status = {};
  const context = vm.createContext({
    Date: class extends Date { static now() { return now; } },
    document: { getElementById(id) { return id === 'traffic-period' ? select : status; } },
    setInterval(fn) { tick = fn; return 42; },
    clearInterval(id) { cleared = id; }
  });
  for (const file of ['street-life.js', 'traffic-preview.js']) {
    vm.runInContext(fs.readFileSync(require.resolve('./' + file), 'utf8'), context);
  }
  const changes = [];
  const dispose = context.setupTrafficPreview(peak => changes.push(peak));
  assert.deepEqual(changes, [true]);
  assert.match(status.textContent, /Peak traffic.*Hyderabad time/);
  select.value = 'off-peak'; listener();
  assert.deepEqual(changes, [true, false]);
  now = Date.parse('2026-12-28T07:00:00Z'); tick();
  assert.deepEqual(changes, [true, false]);
  select.value = 'peak'; listener();
  select.value = 'auto'; listener();
  assert.deepEqual(changes, [true, false, true, false]);
  now = Date.parse('2026-12-28T12:00:00Z'); tick();
  assert.deepEqual(changes, [true, false, true, false, true]);
  dispose();
  assert.equal(cleared, 42);
  assert.equal(listener, null);
});
