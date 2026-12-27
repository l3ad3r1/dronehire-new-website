const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('./physics.js');

test('a building stops the aircraft and cancels automatic flight', () => {
  const state = { ...P.fresh(), x: 0, y: 5, z: 0, airborne: true, vx: 4, auto: 'return' };
  const wall = { name: 'Tower', min: [0.4, 0, -2], max: [3, 20, 2] };
  P.update(state, {}, 1 / 60, 'normal', false, [wall]);
  assert.equal(state.x, 0);
  assert.equal(state.auto, null);
  assert.equal(state.vx, 0);
  assert.match(state.event, /Collision with Tower/);
});

test('open space permits normal flight and landing', () => {
  const state = P.fresh();
  P.takeoff(state);
  for (let i = 0; i < 300; i++) P.update(state, {}, 1 / 60, 'cine', false, []);
  assert.ok(state.airborne && state.y >= 2);
  state.auto = 'land';
  for (let i = 0; i < 400; i++) P.update(state, {}, 1 / 60, 'cine', false, []);
  assert.equal(state.airborne, false);
  assert.equal(state.y, 0);
});
