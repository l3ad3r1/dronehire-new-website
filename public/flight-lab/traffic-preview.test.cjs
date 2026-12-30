const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function preview(start) {
  let now = Date.parse(start);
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
  vm.runInContext(fs.readFileSync(require.resolve('./traffic-preview.js'), 'utf8'), context);
  const changes = [];
  const dispose = context.setupTrafficPreview((...state) => changes.push(state));
  return {
    changes, status,
    mode(value) { select.value = value; listener(); },
    time(value) { now = Date.parse(value); tick(); },
    dispose() { dispose(); assert.equal(cleared, 42); assert.equal(listener, null); }
  };
}

test('weekday traffic ramps over 30 minutes at both ends of each peak', () => {
  const p = preview('2026-12-28T02:30:00Z'); // Monday 08:00 IST
  assert.deepEqual(p.changes.at(-1), [true, 'morning', 0]);
  p.time('2026-12-28T02:45:00Z');
  assert.deepEqual(p.changes.at(-1), [true, 'morning', 0.5]);
  p.time('2026-12-28T03:00:00Z');
  assert.deepEqual(p.changes.at(-1), [true, 'morning', 1]);
  p.time('2026-12-28T05:15:00Z');
  assert.deepEqual(p.changes.at(-1), [true, 'morning', 0.5]);
  p.time('2026-12-28T05:30:00Z');
  assert.deepEqual(p.changes.at(-1), [false, 'off-peak', 0]);
  p.time('2026-12-28T11:45:00Z'); // 17:15 IST
  assert.deepEqual(p.changes.at(-1), [true, 'evening', 0.5]);
  p.time('2026-12-28T15:15:00Z'); // 20:45 IST
  assert.deepEqual(p.changes.at(-1), [true, 'evening', 0.5]);
  p.time('2026-12-28T15:30:00Z');
  assert.deepEqual(p.changes.at(-1), [false, 'off-peak', 0]);
  p.time('2026-12-27T03:00:00Z');
  assert.deepEqual(p.changes.at(-1), [false, 'off-peak', 0]);
  p.dispose();
});

test('manual overrides persist until auto is selected', () => {
  const p = preview('2026-12-28T03:00:00Z');
  assert.deepEqual(p.changes.at(-1), [true, 'morning', 1]);
  assert.match(p.status.textContent, /Morning peak.*Hyderabad time/);
  for (const period of ['evening', 'peak', 'off-peak', 'morning']) {
    p.mode(period);
    assert.deepEqual(p.changes.at(-1), [period !== 'off-peak', period, period === 'off-peak' ? 0 : 1]);
  }
  const count = p.changes.length;
  p.time('2026-12-28T07:00:00Z');
  assert.equal(p.changes.length, count);
  p.mode('auto');
  assert.deepEqual(p.changes.at(-1), [false, 'off-peak', 0]);
  p.dispose();
});
