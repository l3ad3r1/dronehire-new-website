const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('./hyderabad-missions.js');

const flying = (x = 0, z = 0, y = 4) => ({ x, z, y, airborne: true, vx: 0, vy: 0, vz: 0 });
const landed = { x: 0, z: 0, y: 0, airborne: false, event: 'Smooth landing on the home pad. Nicely done.' };

test('foundation requires takeoff, continuous hover and a smooth home landing', () => {
  const run = M.create();
  assert.equal(M.current(run).kind, 'takeoff');
  M.update(run, flying(0, 0, 2));
  assert.equal(M.current(run).kind, 'hold');
  M.update(run, flying(), 3);
  M.update(run, flying(5), 1);
  assert.equal(run.hold, 0);
  M.update(run, flying(), 5);
  assert.equal(M.current(run).kind, 'land');
  M.update(run, { ...landed, event: 'Landed in the field.' });
  assert.equal(run.completed, false);
  M.update(run, landed);
  assert.equal(run.completed, true);
  assert.equal(run.progress, 1);
  assert.equal(run.score, 100);
  assert.equal(M.current(run), null);
});

test('bridge captures require the right location, altitude and slow movement', () => {
  const run = M.create('bridge');
  M.update(run, flying());
  assert.equal(M.captureReady(run, flying()), false);
  assert.equal(M.captureReady(run, flying(16, -29, 8)), true);
  assert.equal(M.captureReady(run, { ...flying(16, -29, 8), vy: 1 }), false);
  M.update(run, flying(), 0, 'capture');
  assert.equal(run.index, 1);
  M.update(run, flying(16, -29, 4), 0, 'capture');
  assert.equal(run.index, 1);
  M.update(run, { ...flying(16, -29, 8), vx: 2 }, 0, 'capture');
  assert.equal(run.index, 1);
  M.update(run, flying(16, -29, 8), 0, 'capture');
  M.update(run, flying(36, -12, 8), 0, 'capture');
  assert.equal(M.current(run).kind, 'land');
  M.update(run, landed);
  assert.equal(run.completed, true);
});

test('landing readiness requires a slow airborne approach to the pad', () => {
  assert.equal(M.landingReady(flying()), true);
  assert.equal(M.landingReady(flying(4)), false);
  assert.equal(M.landingReady({ ...flying(), vx: 2 }), false);
  assert.equal(M.landingReady(landed), false);
});

test('survey targets are ordered and inside the flight boundary', () => {
  for (const mission of M.missions) {
    for (const step of mission.steps.filter(step => step.kind === 'capture')) {
      assert.ok(Math.hypot(step.x, step.z) + step.radius < 65);
    }
  }
  const run = M.create('survey');
  M.update(run, flying());
  M.update(run, flying(16, -29, 8), 0, 'capture');
  assert.equal(run.index, 1);
  for (const [x, z] of [[-20, -22], [16, -29], [34, -8]]) {
    M.update(run, flying(x, z, 8), 0, 'capture');
  }
  M.update(run, landed);
  assert.equal(run.completed, true);
  assert.throws(() => M.create('missing'), /Unknown mission/);
});

test('foundation completes with the flight physics and automatic return', () => {
  const physics = require('./physics.js');
  const state = physics.fresh();
  const run = M.create();
  physics.takeoff(state);
  const simulate = (input, seconds) => {
    for (let i = 0; i < seconds * 60; i++) {
      physics.update(state, input, 1 / 60);
      M.update(run, state, 1 / 60);
    }
  };
  simulate({}, 5);
  simulate({ up: 1 }, 1.3);
  simulate({}, 6);
  assert.equal(M.current(run).kind, 'land');
  state.auto = 'return';
  simulate({}, 35);
  assert.equal(run.completed, true);
});
