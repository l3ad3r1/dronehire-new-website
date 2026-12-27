const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { origin, extent, roads, buildings, land } = require('./madhapur.json');
const relief = require('./relief.json');
const surface = readFileSync(require.resolve('./surface.bin'));

test('Madhapur uses metre offsets east and south of the district centre', () => {
  assert.deepEqual(origin, [17.437, 78.386]);
  assert.equal(extent, 2500);
  assert.ok(roads.length > 4000 && buildings.length > 15000 && land.length > 450);
  for (const [features, min] of [[roads, 2], [buildings, 3], [land, 3]]) {
    for (const feature of features) {
      const points = feature.at(-1);
      assert.ok(points.length >= min && points.every(p => p.length === 2 && p.every(Number.isFinite)));
    }
  }
  assert.ok(roads.every(([, width]) => width > 0 && width <= 18));
  assert.ok(buildings.every(([, , height]) => Number.isFinite(height) && height >= 0));
  // Landmark checks guard against swapped axes and north/south inversion.
  for (const [name, x, z] of [['IKEA', -1130, -230], ['Inorbit Mall Cyberabad', 75, 270], ['T-hub 2.0', -725, 330]]) {
    const footprint = buildings.find(b => b[1] === name)?.[3];
    assert.ok(footprint && footprint.every(([a, b]) => Math.hypot(a - x, b - z) < 180), name);
  }
});

test('both Durgam Cheruvu carriageways cross the lake on the mapped alignment', () => {
  const lake = land.find(([kind, name]) => kind === 'water' && name === 'Durgam Cheruvu')[2];
  assert.ok(lake.some(([, z]) => z < 150) && lake.some(([, z]) => z > 1150));
  // Interpolate each road's position along a cross-section 420 m east of the origin.
  const crossings = roads.filter(([, , , bridge, name, points]) =>
    bridge && name === 'Durgam Cheruvu Bridge' && points.some(([x, z], i) => {
      if (!i) return false;
      const [a, b] = points[i - 1];
      const t = (420 - a) / (x - a);
      return t >= 0 && t <= 1 && Math.abs(b + t * (z - b) - 585) < 20;
    }));
  assert.equal(crossings.length, 2);
});

test('terrain and satellite rows run north to south with the lake below the urban plateau', () => {
  assert.equal(relief.length, 201);
  assert.ok(relief.every(row => row.length === 201 && row.every(Number.isInteger)));
  assert.equal(surface.length, 500 * 500 * 3);
  const elevation = (x, z) => relief[(z + extent) / 25][(x + extent) / 25] / 10;
  function brightness(x, z) {
    const index = (Math.floor((z + extent) / 10) * 500 + Math.floor((x + extent) / 10)) * 3;
    return surface[index] + surface[index + 1] + surface[index + 2];
  }
  assert.ok(Math.abs(elevation(300, 800)) < 2);
  assert.ok(elevation(-725, 325) > 15);
  assert.ok(brightness(300, 800) < brightness(-725, 325) / 2);
});
