const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(require.resolve('./remote.js'), 'utf8');

function setup() {
  const events = {};
  const elements = {};
  const root = {
    dataset: {},
    querySelector(selector) {
      return elements[selector] ??= {
        style: {}, setAttribute() {}, querySelector: () => ({ style: {} }),
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
        setPointerCapture(id) { this.id = id; },
        hasPointerCapture(id) { return this.id === id; },
        releasePointerCapture() { this.id = null; }
      };
    }
  };
  const target = { addEventListener(name, fn) { events[name] = fn; }, createElement: () => ({}) };
  const context = { document: target, window: target, performance, createRCShell: () => root };
  vm.runInNewContext(source, context);
  const rc = context.createRemote({ append() {} });
  return { events, elements, rc, travel: context.stickTravel };
}

test('dead zone, progressive travel and circular limit', () => {
  const { travel } = setup();
  assert.deepEqual([...travel(.02, .01)], [0, 0]);
  const partial = travel(0, -.5)[1];
  assert.ok(partial > 0 && partial < .5);
  assert.ok(Math.abs(Math.hypot(...travel(3, 4)) - 1) < 1e-9);
});

test('two independent sticks, cancellation, focus loss, mode switch and brake', () => {
  const { events, elements, rc } = setup();
  const left = elements['[data-stick=left]'];
  const right = elements['[data-stick=right]'];
  const down = { button: 0, pointerId: 1, clientX: 50, clientY: 18, preventDefault() {} };
  left.onpointerdown(down);
  right.onpointerdown({ ...down, pointerId: 2, clientX: 82, clientY: 50 });
  left.onpointerup({ pointerId: 2 });
  assert.equal(rc.left[1], 1);
  assert.equal(rc.right[0], 1);
  left.onpointercancel(down);
  assert.deepEqual([...rc.left, ...rc.right], [0, 0, 1, -0]);
  events.blur();
  assert.equal(rc.right[0], 0);
  elements['[data-mode]'].onclick();
  assert.equal(rc.mode, 'normal');
  left.onpointerdown(down);
  elements['[data-brake]'].onclick();
  assert.deepEqual([...rc.left, ...rc.right], [0, 0, 0, 0]);
});
