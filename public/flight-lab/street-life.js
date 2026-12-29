/* Original street traffic for Flight Lab. Road centre lines use local metres, with +z south.
 * These are ambient actors following mapped curves, not a traffic simulation. */
(function (root) {
  'use strict';
  // Separating axes of two oriented vehicle footprints, including a safety gap.
  function vehiclesOverlap(a, b) {
    const dx=b.x-a.x, dz=b.z-a.z;
    const ax=Math.sin(a.yaw), az=Math.cos(a.yaw);
    const bx=Math.sin(b.yaw), bz=Math.cos(b.yaw);
    for (const [ux,uz] of [[ax,az], [az,-ax], [bx,bz], [bz,-bx]]) {
      const extent = v => Math.abs(ux*Math.sin(v.yaw)+uz*Math.cos(v.yaw))*v.halfLength +
        Math.abs(ux*Math.cos(v.yaw)-uz*Math.sin(v.yaw))*v.halfWidth;
      if (Math.abs(dx*ux+dz*uz) >= extent(a)+extent(b)) return false;
    }
    return true;
  }
  root.vehiclesOverlap = vehiclesOverlap;
  function createStreetLife(T, scene, roads, parked = []) {
    const group = new T.Group();
    group.name = 'Street life';
    scene.add(group);

    // Bake the small details once per design. Only the pose matrices change during a flight.
    const material = new T.MeshLambertMaterial({ vertexColors: true });
    const box = new T.BoxGeometry(1, 1, 1);
    const wheel = new T.CylinderGeometry(1, 1, 1, 10).rotateZ(Math.PI / 2);
    const oval = new T.SphereGeometry(.5, 8, 5);
    const transform = new T.Object3D(), point = new T.Vector3(), normal = new T.Matrix3();
    const batches = [];
    const black = 0x111317, glass = 0x142938, chrome = 0x868b89, red = 0xff1407;
    function design(limit, build) {
      const vertices = [], normals = [], colours = [], indices = [];
      function part(color, x, y, z, w, h, d, pitch = 0, shape = box, roll = 0) {
        const tint = new T.Color(color).convertSRGBToLinear();
        transform.position.set(x, y, z);
        transform.rotation.set(pitch, 0, roll);
        transform.scale.set(w, h, d);
        transform.updateMatrix();
        normal.getNormalMatrix(transform.matrix);
        const base = vertices.length / 3;
        for (let i = 0; i < shape.attributes.position.count; i++) {
          point.fromBufferAttribute(shape.attributes.position, i).applyMatrix4(transform.matrix);
          vertices.push(point.x, point.y, point.z);
          point.fromBufferAttribute(shape.attributes.normal, i).applyNormalMatrix(normal);
          normals.push(point.x, point.y, point.z);
          colours.push(tint.r, tint.g, tint.b);
        }
        for (const index of shape.index.array) indices.push(base + index);
      }
      build(part);
      const geometry = new T.BufferGeometry();
      geometry.setIndex(indices);
      geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
      geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
      geometry.setAttribute('color', new T.Float32BufferAttribute(colours, 3));
      const mesh = new T.InstancedMesh(geometry, material, limit);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      group.add(mesh);
      batches.push(mesh);
      return mesh;
    }
    function axle(part, halfWidth, z, r) {
      for (const side of [-1, 1]) {
        part(black, side * halfWidth, r, z, .23, r, r, 0, wheel);
        part(chrome, side * halfWidth, r, z, .245, r * .6, r * .6, 0, wheel);
      }
    }
    function lamps(part, x, y, nose, tail) {
      for (const side of [-1, 1]) {
        part(0xfff4bd, side * x, y, nose, .3, .15, .045);
        part(red, side * x, y, tail, .28, .18, .045);
      }
      part(0xe5ab12, 0, y - .22, tail, .44, .12, .05);
    }
    const cars = [0xededdf, 0x0e314c, 0xb01c15, 0x919a9e].map((paint, i) => design(80, part => {
      const suv = i === 1 || i === 3, roof = suv ? 1.7 : 1.42, rear = suv ? -1.86 : -1.48;
      part(black, 0, .38, 0, 1.68, .25, 3.78);
      part(paint, 0, .72, 0, 1.82, .63, 4.1);
      part(glass, 0, (roof + 1) / 2, (rear + .78) / 2, 1.68, roof - 1, .78 - rear);
      part(glass, 0, (roof + 1) / 2, .78, 1.62, roof - .78, .49, -.72);
      part(paint, 0, roof, (rear + .75) / 2, 1.68, .095, .82 - rear);
      for (const z of [rear, -.35, .64]) part(paint, 0, (roof + 1) / 2, z, 1.7, roof - 1, .09);
      part(black, 0, .66, 2.055, .96, .24, .04);
      lamps(part, .69, .79, 2.05, -2.05);
      for (const z of [-1.32, 1.32]) axle(part, .835, z, .33);
    }));
    const auto = design(90, part => {
      part(0x075326, 0, .58, -.06, 1.34, .54, 2.3);
      part(0xf1a006, 0, .93, -.15, 1.36, .35, 2.08);
      part(black, 0, 1.39, -.98, 1.4, .88, .4);
      part(black, 0, 1.82, -.14, 1.45, .25, 2.24);
      part(0xf7ae08, 0, 1.9, -.12, 1.48, .16, 2.25);
      part(glass, 0, 1.41, .91, 1.29, .71, .12, -.23);
      part(black, 0, 1.45, -.07, 1.28, .65, .08);
      part(0xd9d1b6, 0, 1.16, .38, .46, .5, .34);
      part(0x492013, 0, 1.51, .42, .27, .34, .26, 0, oval);
      part(black, 0, .27, 1.05, .24, .27, .27, 0, wheel);
      axle(part, .59, -.79, .27);
      lamps(part, .44, .66, 1.08, -1.2);
    });
    const bus = design(20, part => {
      part(0xab170e, 0, 1.02, 0, 2.46, 1.36, 9.4);
      part(0xe6d5ad, 0, 1.56, 0, 2.48, .26, 9.42);
      part(glass, 0, 2.17, 0, 2.44, 1, 9.32);
      for (let z = -4.5; z <= 4.5; z += 1.12) part(0xf1dcb5, 0, 2.12, z, 2.47, .98, .115);
      part(0xe7c69a, 0, 2.78, 0, 2.49, .37, 9.4);
      part(0x647775, 0, 3.02, -1, 1.53, .2, 2.8);
      part(black, 0, 2.79, 4.71, 1.96, .24, .08);
      axle(part, 1.14, 2.97, .49);
      axle(part, 1.14, -2.85, .49);
      lamps(part, .88, .87, 4.7, -4.7);
    });
    const scooter = design(120, part => {
      for (const z of [-.61, .61]) part(black, 0, .26, z, .19, .26, .26, 0, wheel);
      part(0x185499, 0, .46, -.16, .5, .39, 1.07);
      part(black, 0, .71, -.21, .48, .15, .79);
      part(0x185499, 0, .74, .51, .49, .72, .15, -.32);
      part(0xfff3c7, 0, 1, .54, .27, .15, .1);
      part(0xee2110, 0, .59, -.7, .24, .14, .06);
      part(0xeca13d, 0, 1.05, -.05, .38, .62, .29, .22);
      part(black, 0, 1.49, .03, .34, .36, .37, 0, oval);
      for (const side of [-1, 1]) {
        part(0x172134, side * .24, .57, 0, .13, .52, .21, .2);
        part(0x7d3d22, side * .22, 1.13, .22, .11, .5, .11, -1.18);
      }
    });

    const outfits = [0x0b6588, 0xe5dad1, 0xc3193f, 0x04764b, 0xf8a50a, 0x522473];
    const torsos = outfits.map((tint, i) => design(100, part => {
      const skin = i % 2 ? 0x793615 : 0xb66230;
      part(tint, 0, 1.143, 0, .4, .62, .265);
      part(skin, 0, 1.476, 0, .13, .16, .13);
      part(skin, 0, 1.62, .018, .237, .298, .25, 0, oval);
      part(0x100c09, 0, 1.704, -.006, .26, .194, .27, 0, oval);
      if (i >= 2) {
        part(tint, 0, .748, 0, .44, .34, .305);
        part(0xffb948, 0, 1.15, .137, .115, .73, .04, 0, box, -.46);
        part(0x180e07, 0, 1.464, -.116, .195, .395, .146, 0, oval);
      } else {
        part(0x192526, 0, 1.165, -.168, .32, .426, .16);
        part(0xc17527, 0, 1.105, -.262, .19, .052, .044);
      }
    }));
    const arm = design(500, part => {
      part(0x834425, 0, -.152, 0, .113, .313, .128);
      part(0x9e552c, 0, -.438, .046, .093, .303, .104, -.28);
    });
    const leg = design(500, part => {
      part(0x141f2c, 0, -.38, 0, .155, .77, .175);
      part(black, 0, -.775, .05, .154, .118, .27);
    });
    const distantPerson = design(290, part => {
      part(0x24201d, 0, .42, 0, .34, .82, .21);
      part(0xaa5941, 0, 1.14, 0, .47, .75, .29);
      part(black, 0, 1.63, 0, .235, .26, .22);
    });
    box.dispose(); wheel.dispose(); oval.dispose();

    // One soft footprint per actor, aligned with the surface and shared across all designs.
    const ink = new Uint8Array(32 * 32 * 4);
    for (let i = 0; i < 1024; i++) {
      const x = (i % 32 - 15.5) / 16, z = (Math.floor(i / 32) - 15.5) / 16;
      ink[i * 4 + 1] = 255 * Math.max(0, 1 - x * x - z * z) ** 1.4;
    }
    const alphaMap = new T.DataTexture(ink, 32, 32, T.RGBAFormat);
    alphaMap.magFilter = alphaMap.minFilter = T.LinearFilter;
    alphaMap.needsUpdate = true;
    const shadows = new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0x080d15, transparent: true, opacity: .72,
        alphaMap, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 480);
    shadows.name = 'Contact shadows';
    shadows.frustumCulled = false;
    shadows.instanceMatrix.setUsage(T.DynamicDrawUsage);
    shadows.count = 0;
    group.add(shadows);
    batches.push(shadows);

    // Divide the road network into short visible spans. Distances keep their phase
    // across bends and while the drone crosses a tile boundary.
    const grid = new Map(), tile = 128;
    const key = (x, z) => x * 65536 + z;
    let seed = 9242;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (const road of roads) {
      const kind = road.kind, width = road.width;
      const path = /^(path|pedestrian|footway|living_street|steps)$/.test(kind);
      const major = /^(primary|secondary|trunk|motorway|tertiary)/.test(kind);
      if (!path && !major && !/^(residential|unclassified|service|road)$/.test(kind)) continue;
      const walk = path || (!/^(motorway|trunk)/.test(kind) && width >= 4 && kind !== 'service');
      const oneWay = [true, 1, 'yes', '1', -1, '-1'].includes(road.oneway);
      const cable = road.bridge && road.name === 'Durgam Cheruvu Bridge';
      const lanes = [];
      for (const sign of [-1, 1]) {
        // Both mapped carriageways run with the outer sidewalk on their left.
        if (walk && (!cable || sign > 0)) lanes.push({ sign, foot: true,
          offset: sign * (path ? .32 : width / 2 + (cable ? .3 : .78)), curb: road.bridge ? .12 : 0,
          speed: 1.14 + random() * .35, spacing: (path ? 14 : major ? 21 : 45) + random() * 6, phase: random() });
        if (path || width < 2.8) continue;
        if (oneWay && sign !== (Number(road.oneway) === -1 ? -1 : 1)) continue;
        const count = width >= (oneWay ? 6.6 : 13.2) && major ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const offset = oneWay ? ((i + .5) / count - .5) * width : (i + .5) * width / (count * 2);
          lanes.push({ sign, foot: false, offset: sign * offset, speed: (major ? 7.4 : 3.6) + random() * 2.2 + i,
            spacing: (major ? 23 : kind === 'service' ? 135 : 49) + random() * 10, phase: random() });
        }
      }
      if (!lanes.length) continue;
      let distance = 0, previous = null;
      for (let i = 1; i < road.points.length; i++) {
        const [x, y, z] = road.points[i - 1], [bx, by, bz] = road.points[i];
        const length = Math.hypot(bx - x, bz - z);
        if (length < .2) continue;
        const ux = (bx - x) / length, uz = (bz - z) / length, grade = (by - y) / length;
        // A shared offset at the bend keeps both pavements and traffic continuous.
        const from = previous ? previous.to : { x: uz, z: -ux };
        if (previous) {
          const divisor = Math.max(.75, 1 + previous.ux * ux + previous.uz * uz);
          from.x = (previous.uz + uz) / divisor;
          from.z = -(previous.ux + ux) / divisor;
        }
        previous = { ux, uz, to: { x: uz, z: -ux } };
        for (let s = 0; s < length; s += 70) {
          const span = Math.min(70, length - s), cx = x + ux * (s + span / 2), cz = z + uz * (s + span / 2);
          const id = key(Math.floor(cx / tile), Math.floor(cz / tile));
          if (!grid.has(id)) grid.set(id, []);
          grid.get(id).push({ x: x + ux * s, y: y + grade * s, z: z + uz * s, ux, uz, grade, cx, cz,
            angle: Math.atan2(ux, uz), span, start: distance + s, lanes, major, width,
            from, to: previous.to, s, length });
        }
        distance += length;
      }
    }
    let time = 0, lastX = Infinity, lastZ = Infinity, nearby = [];
    function draw(mesh, x, y, z, yaw, pitch, scale = 1, depth = scale) {
      if (mesh.count === mesh.instanceMatrix.count) return;
      transform.position.set(x, y, z);
      transform.rotation.set(pitch, yaw, 0, 'YXZ');
      transform.scale.set(scale, scale, depth);
      transform.updateMatrix();
      mesh.setMatrixAt(mesh.count++, transform.matrix);
    }
    function update(dt, x, z) {
      if (!dt && x === lastX && z === lastZ) return;
      time += dt;
      if (Math.hypot(x - lastX, z - lastZ) > 24) {
        lastX = x; lastZ = z; nearby = [];
        for (let i = Math.floor((x - 420) / tile); i <= Math.floor((x + 420) / tile); i++) {
          for (let j = Math.floor((z - 420) / tile); j <= Math.floor((z + 420) / tile); j++) {
            const spans = grid.get(key(i, j));
            if (spans) nearby.push(...spans);
          }
        }
        const distance = span => (span.cx - x) ** 2 + (span.cz - z) ** 2;
        nearby.sort((a, b) => distance(a) - distance(b));
      }
      for (const mesh of batches) mesh.count = 0;
      let people = 0, vehicles = 0;
      const candidates = [], occupied = new Map();
      function reserve(v) {
        const ix=Math.floor(v.x/16), iz=Math.floor(v.z/16);
        for(let i=ix-1;i<=ix+1;i++) for(let j=iz-1;j<=iz+1;j++) {
          const list=occupied.get(i+','+j);
          if(list && list.some(other=>Math.abs(v.y-other.y)<2.5 && vehiclesOverlap(v,other))) return false;
        }
        const key=ix+','+iz;
        if(!occupied.has(key))occupied.set(key,[]);
        occupied.get(key).push(v);
        return true;
      }
      for(const car of parked) if((car.x-x)**2+(car.z-z)**2<370**2)
        reserve({...car,halfLength:2.35,halfWidth:1.15});
      for (const edge of nearby) {
        if ((edge.cx - x) ** 2 + (edge.cz - z) ** 2 > 395 ** 2) continue;
        for (const lane of edge.lanes) {
          const { sign, offset, spacing, foot } = lane;
          if (foot ? people >= 245 : vehicles >= 225) continue;
          const cursor = lane.phase * spacing + sign * lane.speed * time - edge.start;
          for (let id = Math.ceil(-cursor / spacing); id * spacing + cursor < edge.span; id++) {
            const t = id * spacing + cursor;
            const mix = (edge.s + t) / edge.length;
            const ax = edge.x + edge.ux * t + (edge.from.x + mix * (edge.to.x - edge.from.x)) * offset;
            const az = edge.z + edge.uz * t + (edge.from.z + mix * (edge.to.z - edge.from.z)) * offset;
            const r2 = (ax - x) ** 2 + (az - z) ** 2;
            if (r2 > (foot ? 240 ** 2 : 350 ** 2)) continue;
            const ay = edge.y + t * edge.grade + (foot ? lane.curb : 0) + .035;
            const yaw = edge.angle + (sign < 0 ? Math.PI : 0);
            const pitch = -Math.atan(edge.grade) * sign;
            const n = (Math.imul(id, 2654435761) + Math.floor(lane.phase * 4294967296)) >>> 0;
            if (!foot) {
              const roll = n % 100;
              const vehicle = roll < 5 && edge.major && edge.width > 5 ? bus :
                roll < 31 ? scooter : roll < 51 ? auto : cars[(n >>> 8) % cars.length];
              const halfLength = vehicle===bus ? 4.9 : vehicle===scooter ? .9 : vehicle===auto ? 1.4 : 2.3;
              const halfWidth = vehicle===bus ? 1.38 : vehicle===scooter ? .42 : vehicle===auto ? .95 : 1.08;
              candidates.push({x:ax,y:ay,z:az,yaw,pitch,vehicle,halfLength,halfWidth,
                priority:n, w:vehicle===bus?4.6:vehicle===scooter?1.5:vehicle===auto?2.7:3.6,
                d:vehicle===bus?15:vehicle===scooter?2.9:vehicle===auto?4.3:7});
              continue;
            }
            people++;
            draw(shadows, ax, ay - .01, az, yaw, pitch, 1, 1.4);
            if (r2 > 130 ** 2) { draw(distantPerson, ax, ay, az, yaw, 0); continue; }
            const scale = .89 + (n % 14) / 100;
            const swing = Math.sin(time * lane.speed * 4.8 + n % 17) * .4;
            const hip = ay + scale * (.845 - .32 * swing * swing);
            draw(torsos[n % torsos.length], ax, hip - .845 * scale, az, yaw, -.035, scale);
            for (const side of [-1, 1]) {
              const dx = edge.uz * side * scale, dz = -edge.ux * side * scale;
              draw(leg, ax + dx * .093, hip, az + dz * .093, yaw, side * swing, scale);
              draw(arm, ax + dx * .235, hip + .563 * scale, az + dz * .235, yaw, -side * swing * .8, scale);
            }
          }
        }
      }
      // Resolve intersecting lanes and overlapping mapped ways with stable priorities.
      // Use the full vehicle length, particularly for buses at junctions.
      candidates.sort((a,b)=>a.priority-b.priority);
      for(const v of candidates) {
        if(vehicles>=225 || !reserve(v)) continue;
        draw(v.vehicle,v.x,v.y,v.z,v.yaw,v.pitch);
        draw(shadows,v.x,v.y-.01,v.z,v.yaw,v.pitch,v.w,v.d);
        vehicles++;
      }
      for (const car of parked) {
        if ((car.x-x)**2+(car.z-z)**2 > 350**2) continue;
        const mesh = cars[car.paint];
        if (mesh.count === mesh.instanceMatrix.count) continue;
        draw(mesh, car.x, car.y, car.z, car.yaw, car.pitch);
        draw(shadows, car.x, car.y-.01, car.z, car.yaw, car.pitch, 3.2, 6);
      }
      for (const mesh of batches) {
        mesh.visible = mesh.count > 0;
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
      }
    }
    return { update };
  }
  root.createStreetLife = createStreetLife;
})(typeof window !== 'undefined' ? window : globalThis);
