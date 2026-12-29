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

test('the single median cable plane follows the mapped road between both abutments', () => {
  require('./district-bridge.js');
  const bridge = globalThis.DurgamBridge;
  const [west, east] = bridge.towers;
  assert.equal(west, 97.66);
  assert.ok(Math.abs(east-west-233.85)<.001);
  assert.ok(Math.abs(bridge.length-east-96)<.001);
  assert.ok(Math.abs(bridge.length-427.51)<.001);
  const carriageways = roads.filter(r => r[3] && r[4] === 'Durgam Cheruvu Bridge');
  assert.equal(carriageways.length, 2);
  for (const s of [0,west,east,bridge.length]) {
    const [x,z] = bridge.point(s);
    const distances = carriageways.map(r => {
      const segment = r[5].slice().sort((a,b)=>a[0]-b[0]);
      const [[a,b],[c,d]] = segment;
      return (z-b-(x-a)*(d-b)/(c-a))/Math.hypot(1,(d-b)/(c-a));
    });
    assert.ok(distances[0]*distances[1]<0);
    assert.ok(Math.abs(distances[0]+distances[1])<1);
  }
  for (const s of bridge.towers) {
    assert.equal(bridge.clearance(...bridge.point(s)), 51);
    assert.equal(bridge.clearance(...bridge.point(s,6)), 22);
  }
});

test('supplementary buildings fit the western nine tiles and shops fit Madhapur', () => {
  const extras = require('./extra-buildings.json');
  const shops = require('./shops.json');
  const westExtent = 3 * require('./map/0_0.json').extent;
  assert.ok(extras.length > 2800);
  assert.ok(extras.some(([, , , pts]) => pts.every(([x,z]) => Math.max(Math.abs(x),Math.abs(z)) > extent)));
  assert.ok(extras.every(([, , height, pts]) => height >= 0 && pts.length >= 3 &&
    // Whole roofs can extend over a seam. The bounding-box midpoint owns the roof.
    [0,1].every(axis => {
      const values=pts.map(p=>p[axis]);
      const center=(Math.min(...values)+Math.max(...values))/2;
      return center>=-westExtent && center<westExtent;
    })));
  assert.ok(shops.length > 500);
  assert.ok(shops.every(([x,z,name,kind]) => Math.max(Math.abs(x),Math.abs(z)) <= extent && name && kind));
});
