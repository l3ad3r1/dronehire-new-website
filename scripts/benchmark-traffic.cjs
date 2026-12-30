/* Run node scripts/benchmark-traffic.cjs. Measures simulated traversal times
 * over fixed 150 m sections using mapped roads and a flat elevation plane. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const lab = path.resolve(__dirname, '../public/flight-lab');
const THREE = require(path.join(lab, 'vendor/three.min.js'));
const context = vm.createContext({});
for (const file of ['traffic-flow.js', 'traffic-links.js', 'street-life.js']) {
  vm.runInContext(fs.readFileSync(path.join(lab, file), 'utf8'), context, { filename: file });
}

function projection(points, x, z) {
  let station = 0, best = { distance: Infinity };
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i];
    const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
    if (!length) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (length * length)));
    const distance = Math.hypot(x - ax - t * dx, z - az - t * dz);
    if (distance < best.distance) best = { distance, station: station + t * length, dx: dx / length, dz: dz / length };
    station += length;
  }
  return best;
}

function pointAt(points, distance) {
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i];
    const length = Math.hypot(bx - ax, bz - az);
    if (length && distance <= length) return [ax + (bx - ax) * distance / length, az + (bz - az) * distance / length];
    distance -= length;
  }
  throw Error('Section extends beyond mapped road');
}

function measure(tile, name, startPoint, start) {
  const data = JSON.parse(fs.readFileSync(path.join(lab, 'map', tile + '.json'), 'utf8'));
  const target = data.roads.find(r => r[4] === name && r[5][0][0] === startPoint[0] && r[5][0][1] === startPoint[1]);
  if (!target) throw Error('Mapped section missing: ' + name);
  const points = target[5], [cx, cz] = pointAt(points, start + 75);
  const roads = data.roads.filter(r => projection(r[5], cx, cz).distance < 430).map(([kind, width, oneway, bridge, name, p]) => {
    const points = [];
    for (let i = 1; i < p.length; i++) {
      const [ax, az] = p[i - 1], [bx, bz] = p[i];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 10);
      for (let j = 0; j < n; j++) points.push([ax + (bx - ax) * j / n, 0, az + (bz - az) * j / n]);
    }
    points.push([p.at(-1)[0], 0, p.at(-1)[1]]);
    const works = tile === '4_3' && name === 'Darul Shifa Road' && p[0][0] === 207.7 && p[0][1] === -179.5;
    return { kind, width, oneway, bridge, name, points, works: works ? { footOffset: 6.02 } : undefined };
  });
  return [false, true].map(peak => {
    const traffic = context.createStreetLife(THREE, new THREE.Scene(), roads, [], peak);
    const previous = new Map(), trips = [];
    let speedSum = 0, samples = 0;
    const dt = .2, warmup = 30, duration = 150;
    for (let step = 0; step <= (warmup + duration) / dt; step++) {
      const time = step * dt;
      traffic.update(dt, cx, cz);
      for (const vehicle of traffic.vehicles()) {
        if (vehicle.edge.road?.name !== name && vehicle.edge.flowRoad?.name !== name) continue;
        const p = projection(points, vehicle.x, vehicle.z);
        if (p.distance > target[1] / 2 + 1.5) continue;
        const direction = Math.sin(vehicle.yaw) * p.dx + Math.cos(vehicle.yaw) * p.dz >= 0 ? 1 : -1;
        const old = previous.get(vehicle);
        if (time >= warmup && p.station >= start && p.station <= start + 150) {
          speedSum += vehicle.speed;
          samples++;
        }
        if (old && old.direction === direction) {
          const entry = direction > 0 ? start : start + 150;
          const exit = direction > 0 ? start + 150 : start;
          const crossing = s => direction * (old.station - s) < 0 && direction * (p.station - s) >= 0;
          const when = s => old.time + dt * (s - old.station) / (p.station - old.station);
          if (crossing(entry)) old.entered = when(entry);
          if (crossing(exit) && old.entered >= warmup) trips.push(when(exit) - old.entered);
        }
        previous.set(vehicle, { station: p.station, direction, time, entered: old?.entered });
      }
    }
    if (!samples || !trips.length) throw Error('No complete traversal for ' + name + ' ' + (peak ? 'peak' : 'off-peak'));
    return { road: name, period: peak ? 'peak' : 'off-peak', sectionMetres: 150, trips: trips.length,
      meanSeconds: +(trips.reduce((a, b) => a + b, 0) / trips.length).toFixed(2),
      meanKph: +(speedSum / samples * 3.6).toFixed(2) };
  });
}

console.table([
  ...measure('0_0', 'HITEC City Road', [-748.5, -1250], 150),
  ...measure('4_3', 'Darul Shifa Road', [207.7, -179.5], 50)
]);
