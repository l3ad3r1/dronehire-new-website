/* Original, stylized Hyderabad training scenery. Coordinates are compressed
 * for the 65 m simulator field and are not a surveyed map. No external assets.
 * Integration: createHyderabadWorld(THREE, scene) adds scenery to scene and
 * returns { landmarks, obstacles, dispose() }. Obstacles are approximate
 * axis-aligned boxes with min/max [x,y,z] coordinates. The caller owns lighting
 * and the aircraft.
 */
(function (root) {
  'use strict';

  function createHyderabadWorld(THREE, scene) {
    const world = new THREE.Group();
    world.name = 'Stylized Hyderabad training field';
    scene.add(world);
    const obstacles = [];
    function obstacle(name, min, max) { obstacles.push({ name, min, max }); }
    let seed = 63321;
    function random() {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const geometries = {
      box: new THREE.BoxGeometry(1, 1, 1),
      cylinder: new THREE.CylinderGeometry(1, 1, 1, 8),
      trunk: new THREE.CylinderGeometry(.65, 1, 1, 7),
      crown: new THREE.IcosahedronGeometry(1, 1),
      rock: new THREE.DodecahedronGeometry(1, 0),
      cone: new THREE.ConeGeometry(1, 1, 8),
    };
    const materials = {
      matte: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .88, flatShading: true }),
      glass: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .29, metalness: .32 }),
      water: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .26, metalness: .18 }),
    };
    const batches = new Map();
    const transform = new THREE.Object3D();
    function instance(shape, material, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, quaternion = null) {
      const key = shape + ':' + material;
      if (!batches.has(key)) batches.set(key, []);
      transform.position.set(x, y, z);
      transform.scale.set(sx, sy, sz);
      transform.rotation.set(rx, ry, rz);
      if (quaternion) transform.quaternion.copy(quaternion);
      transform.updateMatrix();
      batches.get(key).push({ matrix: transform.matrix.clone(), color: new THREE.Color(color) });
    }
    function box(color, x, y, z, w, h, d, angle = 0, material = 'matte') {
      instance('box', material, color, x, y, z, w, h, d, 0, angle, 0);
    }
    function beam(color, a, b, radius, material = 'matte') {
      const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
      const direction = end.clone().sub(start);
      const length = direction.length();
      if (!length) return;
      const middle = start.addScaledVector(direction, .5);
      const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
      instance('cylinder', material, color, middle.x, middle.y, middle.z, radius, length, radius, 0, 0, 0, rotation);
    }
    function surface(geometry, material, x, y, z, rotation = 0) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.rotation.x = rotation;
      mesh.receiveShadow = true;
      world.add(mesh);
      return mesh;
    }

    // Seeded texture supplies fine ground variation without a network request.
    const size = 128, pixels = new Uint8Array(size * size * 4);
    for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
      const i = (z * size + x) * 4;
      const v = Math.round(184 + 13 * Math.sin(x * Math.PI / 16) * Math.cos(z * Math.PI / 16) + 19 * random());
      pixels.set([v - 17, v + 7, v - 33, 255], i);
    }
    const groundTexture = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
    groundTexture.wrapS = groundTexture.wrapT = THREE.RepeatWrapping;
    groundTexture.repeat.set(38, 38);
    groundTexture.magFilter = THREE.LinearFilter;
    groundTexture.minFilter = THREE.LinearMipMapLinearFilter;
    groundTexture.generateMipmaps = true;
    if (THREE.sRGBEncoding !== undefined) groundTexture.encoding = THREE.sRGBEncoding;
    groundTexture.needsUpdate = true;
    const groundMaterial = new THREE.MeshStandardMaterial({ map: groundTexture, roughness: 1 });
    surface(new THREE.PlaneGeometry(600, 600), groundMaterial, 0, 0, 0, -Math.PI / 2);
    // Paved observation apron around the independently rendered landing pad.
    const paving = new THREE.MeshStandardMaterial({ color: 0x9c9f90, roughness: .96, side: THREE.DoubleSide });
    const edging = new THREE.MeshStandardMaterial({ color: 0xc2beaa, roughness: .95, side: THREE.DoubleSide });
    surface(new THREE.RingGeometry(5.6, 8.2, 64), paving, 0, .023, 0, -Math.PI / 2);
    surface(new THREE.RingGeometry(8.05, 8.23, 64), edging, 0, .027, 0, -Math.PI / 2);
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * Math.PI * 2;
      box(0x81867b, Math.sin(a) * 6.85, .031, Math.cos(a) * 6.85, .025, .012, 2.4, a);
    }

    // Roads follow a few connected bends. Markings are individual instances.
    const roadSegments = [];
    function road(points, width) {
      for (let i = 1; i < points.length; i++) {
        const [ax, az] = points[i - 1], [bx, bz] = points[i];
        const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
        roadSegments.push({ ax, az, bx, bz, width });
        const angle = Math.atan2(dx, dz), x = (ax + bx) / 2, z = (az + bz) / 2;
        box(0xaaa796, x, .025, z, width + .65, .05, length + .25, angle);
        box(0x898e84, x, .028, z, width + 1.55, .055, length + .2, angle);
        box(0x555b59, x, .059, z, width, .025, length + .18, angle);
        for (let d = 1.5; d < length - .5; d += 3.5) {
          const t = d / length;
          box(0xe4dfbf, ax + dx * t, .078, az + dz * t, .085, .012, 1.35, angle);
        }
        // Alternating kerbstones and slender edge lines define the carriageway.
        const nx = Math.cos(angle), nz = -Math.sin(angle);
        for (const side of [-1, 1]) {
          const offset = side * (width / 2 + .14);
          box(0xd1cbb7, x + nx * (width / 2 - .12) * side, .079,
            z + nz * (width / 2 - .12) * side, .055, .012, length, angle);
          for (let d = .75; d < length - .3; d += 1.5) {
            const t = d / length;
            box(Math.floor(d / 1.5) % 2 ? 0xd4d1bb : 0x657b70,
              ax + dx * t + nx * offset, .085, az + dz * t + nz * offset,
              .21, .15, 1.42, angle);
          }
        }
      }
    }
    road([[-110, 14], [-63, 5], [-28, 1], [-13, -9], [2, -36], [10, -65], [0, -105]], 4.2);
    road([[-110, -65], [-61, -62], [-24, -62], [12, -58], [57, -55], [100, -64]], 5);
    road([[12, -58], [15, -42], [19, -29]], 3.5);
    road([[53, -29], [62, -38], [70, -55]], 3.5);

    // Durgam Cheruvu-inspired lake, shore and granite outcrops.
    function lake(rx, rz, y, color, material) {
      const vertices = [36, y, -29], indices = [];
      const n = 80;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2;
        const irregular = 1 + .035 * Math.sin(5 * a) + .025 * Math.cos(9 * a);
        vertices.push(36 + Math.cos(a) * rx * irregular, y, -29 + Math.sin(a) * rz * irregular);
        indices.push(0, (i + 1) % n + 1, i + 1);
      }
      const geo = new THREE.BufferGeometry();
      geo.setIndex(indices);
      geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      geo.computeVertexNormals();
      return surface(geo, new THREE.MeshStandardMaterial({ color, roughness: material ? .25 : .95, metalness: material ? .2 : 0, side: THREE.DoubleSide }), 0, 0, 0);
    }
    lake(20, 17, .035, 0x958969, false);
    lake(19.4, 16.2, .055, 0x427e83, true);
    for (let i = 0; i < 55; i++) {
      const a = random() * Math.PI * 2, r = Math.sqrt(random()) * .85;
      instance('box', 'water', i % 3 ? 0x649498 : 0x80a5a3,
        36 + Math.cos(a) * 18 * r, .062, -29 + Math.sin(a) * 15 * r,
        .3 + random() * 1.5, .006, .035 + random() * .04);
    }
    // A narrow shoreline path and reeds catch light beside the water.
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * Math.PI * 2;
      if (Math.abs(Math.sin(a)) < .18) continue;
      const x = 36 + Math.cos(a) * 20.8, z = -29 + Math.sin(a) * 17.7;
      box(0xa09b84, x, .047, z, .8, .08, 1.15, a);
      if (i % 3 === 0) {
        for (let j = 0; j < 4; j++) {
          const rx = x + (random() - .5) * .7, rz = z + (random() - .5) * .7;
          instance('trunk', 'matte', 0x677e45, rx, .24, rz, .025, .48 + random() * .25, .025, 0, 0, (random() - .5) * .35);
        }
      }
    }
    for (let i = 0; i < 34; i++) {
      const a = random() * Math.PI * 2;
      const x = 36 + Math.cos(a) * (20 + random() * 2), z = -29 + Math.sin(a) * (17 + random() * 2);
      if (Math.abs(z + 29) < 3) continue;
      const r = .35 + random() * 1.15;
      instance('rock', 'matte', i % 2 ? 0x9e8e79 : 0xb1a18a, x, r * .42, z, r, r * .75, r * .85, 0, random() * 6, .15);
      if (i % 2 === 0) instance('rock', 'matte', 0x8e826f,
        x + .8, .18, z + .7, r * .58, r * .38, r * .52, 0, random() * 6, .2);
    }

    // A cable-stayed bridge evokes the lake crossing. Deck and fan cables are
    // modelled separately so the silhouette reads from an elevated camera.
    box(0x777e79, 36, .76, -29, 38, .5, 3.8);
    box(0x525b59, 36, 1.02, -29, 38, .06, 3.2);
    obstacle('Cable bridge deck', [17, .5, -30.9], [55, 1.05, -27.1]);
    for (let x = 18; x <= 54; x += 3) {
      box(0xeee8cd, x, 1.06, -29, 1.25, .015, .075);
      for (const z of [-30.75, -27.25]) box(0xa7aaa0, x, 1.5, z, .07, .9, .07);
    }
    for (const z of [-30.75, -27.25]) box(0xc0bfb0, 36, 1.9, z, 38, .07, .07);
    for (const x of [28, 44]) {
      obstacle('Cable bridge pylon', [x - .3, 0, -31.3], [x + .3, 11.8, -26.7]);
      for (const z of [-31, -27]) {
        beam(0xc7c5b5, [x, .1, z], [x, 11.5, -29 + (z + 29) * .35], .29);
        for (const dx of [-8, -5, -2, 2, 5, 8]) {
          const deckX = x + dx;
          if (deckX < 17 || deckX > 55) continue;
          beam(0xbfc6bf, [x, 10.6, -29 + (z + 29) * .35], [deckX, 1.35, z], .035);
        }
      }
      beam(0xc7c5b5, [x, 9.3, -30], [x, 9.3, -28], .18);
      box(0x9d9c8f, x, .24, -29, 1.5, .48, 5.1);
      for (const z of [-31, -27]) {
        box(0xd4cbb2, x, 11.5, -29 + (z + 29) * .35, .68, .35, .7);
      }
    }
    // Low piers, parapet details and landings give the crossing depth.
    for (const x of [20, 24, 32, 36, 40, 48, 52]) {
      box(0x96988c, x, .38, -29, .32, .76, 2.8);
      for (const z of [-30.8, -27.2]) box(0xced0be, x, 1.82, z, .11, .08, .14);
    }

    // Knowledge City / HITEC-style office cluster. Window panels and fins
    // provide recognizable scale without relying on copyrighted models.
    function tower(x, z, w, d, h, tint, detailed = false) {
      obstacle('Office tower', [x - w / 2 - 1, 0, z - d / 2 - 1],
        [x + w / 2 + 1, h + 1.2, z + d / 2 + 1]);
      box(0xa09d91, x, .22, z, w + 2, .44, d + 2);
      if (detailed) {
        box(0xaaa595, x, .8, z, w + 1.4, 1.1, d + 1.4);
        box(0x777f79, x, 1.43, z, w + 1.55, .17, d + 1.55);
        for (let dx = -w / 2 + .4; dx < w / 2; dx += 1.05) {
          box(0x4d6667, x + dx, .93, z + d / 2 + .72, .67, .66, .045, 0, 'glass');
        }
        // Entrance canopy and columns on the near facade.
        box(0xb6b8ab, x, 1.42, z + d / 2 + 1, w * .54, .18, 1.1);
        for (const dx of [-w * .23, w * .23]) {
          box(0xb0afa2, x + dx, .8, z + d / 2 + 1.38, .12, 1.22, .12);
        }
      }
      box(tint, x, h / 2 + .4, z, w, h, d, 0, 'glass');
      box(0xbfc3b5, x, h + .48, z, w + .35, .28, d + .35);
      box(0x727d7a, x, h + .85, z, w * .45, .55, d * .52);
      for (let y = 2.1; y < h; y += 1.8) {
        box(0x9faeac, x, y, z + d / 2 + .012, w, .085, .05);
        box(0x8d9c99, x + w / 2 + .012, y, z, .05, .085, d);
      }
      for (let dx = -w / 2 + .65; dx < w / 2; dx += 1.15) {
        box(0xb1b9b3, x + dx, h / 2 + .4, z + d / 2 + .035, .045, h, .06);
      }
      for (let dz = -d / 2 + .65; dz < d / 2; dz += 1.15) {
        box(0xa0aaa5, x + w / 2 + .035, h / 2 + .4, z + dz, .06, h, .045);
      }
      if (detailed) {
        // Subtle alternating glazed bays and sun shades break up the flat walls.
        const shades = [0x587b87, 0x76959c, 0x486b79, 0x829da1];
        for (let y = 2.35; y < h - .7; y += 1.8) {
          for (let dx = -w / 2 + .58; dx < w / 2 - .35; dx += 1.15) {
            const shade = shades[Math.floor(random() * shades.length)];
            box(shade, x + dx, y + .58, z + d / 2 + .021, .96, 1.29, .035, 0, 'glass');
          }
          for (let dz = -d / 2 + .58; dz < d / 2 - .35; dz += 1.15) {
            const shade = shades[Math.floor(random() * shades.length)];
            box(shade, x + w / 2 + .021, y + .58, z + dz, .035, 1.29, .96, 0, 'glass');
          }
        }
        for (const side of [-1, 1]) {
          box(0x9ca69e, x + side * (w / 2 - .06), h + .75, z, .14, .46, d);
          box(0x9ca69e, x, h + .75, z + side * (d / 2 - .06), w, .46, .14);
        }
      }
    }
    // The foreground cluster has a raised connecting volume and stepped roofs.
    tower(-41, -42, 4, 7, 21, 0x577f8d, true);
    tower(-34, -42, 3.5, 7, 21, 0x567b88, true);
    box(0x60818c, -37.55, 18.6, -42, 7.4, 3.4, 6.5, 0, 'glass');
    box(0xb2b6aa, -37.55, 20.4, -42, 7.7, .22, 6.8);
    obstacle('Office skybridge', [-41.25, 16.9, -45.25], [-33.85, 20.51, -38.75]);
    tower(-50, -44, 7, 8, 16, 0x66878e, true);
    tower(-29, -50, 6, 7, 24, 0x507888, true);
    tower(-59, -48, 6, 7, 12, 0x788f93, true);
    tower(-43, -54, 9, 6, 14, 0x648187, true);
    // Lower terraced blocks, roof plant and a rounded glazed atrium.
    box(0xa6a290, -50, 1.7, -36, 11, 3.4, 4);
    box(0x777f78, -50, 3.48, -36, 11.4, .2, 4.3);
    box(0x607e85, -50, 3.85, -36, 8, .6, 2.7, 0, 'glass');
    obstacle('Terraced office podium', [-55.7, 0, -38.2], [-44.3, 4.2, -33.8]);
    instance('cylinder', 'glass', 0x77969a, -57, 1.7, -39, 2.5, 3.4, 2.5);
    instance('cylinder', 'matte', 0xb5b3a4, -57, 3.44, -39, 2.7, .22, 2.7);
    obstacle('Round office atrium', [-59.7, 0, -41.7], [-54.3, 3.55, -36.3]);
    for (let i = 0; i < 15; i++) {
      const x = -94 + i * 12, z = -80 - random() * 15;
      tower(x, z, 5 + random() * 3, 5 + random() * 3, 10 + random() * 18,
        [0x628590, 0x6e9299, 0x879b9b][i % 3]);
    }
    // Granite boulders and roadside trees remain clear of the pad and targets.
    function tree(x, z, height, type) {
      const greens = [0x50783f, 0x648744, 0x77934e, 0x486e41];
      if (type === 1) {
        // Slender roadside trees have staggered clusters instead of one sphere.
        instance('trunk', 'matte', 0x766146, x, height * .33, z, .055 * height, height * .66, .055 * height);
        for (let j = 0; j < 4; j++) {
          const t = j / 4;
          instance('crown', 'matte', greens[j], x + (random() - .5) * height * .1,
            height * (.48 + t * .58), z, height * (.2 - t * .1), height * .24, height * (.2 - t * .1), 0, random() * 6, 0);
        }
      } else {
        // Broad, irregular crowns and visible branch forks suggest rain trees.
        instance('trunk', 'matte', 0x756044, x, height * .3, z, .07 * height, height * .6, .07 * height);
        for (let j = 0; j < 3; j++) {
          const a = j * Math.PI * 2 / 3 + type * .7;
          const bx = x + Math.cos(a) * height * .25, bz = z + Math.sin(a) * height * .25;
          beam(0x756044, [x, height * .38, z], [bx, height * .72, bz], height * .027);
          instance('crown', 'matte', greens[(type + j) % greens.length], bx, height * (.69 + random() * .12), bz,
            height * .27, height * (.16 + random() * .08), height * .27, 0, random() * 6, 0);
        }
        instance('crown', 'matte', greens[(type + 1) % greens.length], x, height * .87, z,
          height * .3, height * .22, height * .3, 0, random() * 6, 0);
      }
    }
    function nearRoad(x, z, margin) {
      return roadSegments.some(({ ax, az, bx, bz, width }) => {
        const dx = bx - ax, dz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(x - ax - t * dx, z - az - t * dz) < width / 2 + margin;
      });
    }
    function nearBuilding(x, z) {
      return obstacles.some(({ min, max }) => x > min[0] - 1 && x < max[0] + 1 && z > min[2] - 1 && z < max[2] + 1);
    }
    for (let i = 0; i < 180; i++) {
      const x = (random() - .5) * 200, z = (random() - .5) * 175;
      if (Math.hypot(x, z) < 21) continue;
      if (((x - 36) / 23) ** 2 + ((z + 29) / 20) ** 2 < 1) continue;
      if (x > -65 && x < -24 && z < -35 && z > -59) continue;
      if (nearRoad(x, z, 1.2) || nearBuilding(x, z)) continue;
      tree(x, z, 2.3 + random() * 3.2, i % 4);
    }
    // Ordered avenue planting and low shrubs around the lake promenade.
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2;
      const x = 36 + Math.cos(a) * 22.2, z = -29 + Math.sin(a) * 19;
      if (Math.abs(z + 29) < 4 || nearRoad(x, z, .8) || nearBuilding(x, z)) continue;
      if (i % 2 === 0) tree(x, z, 2.8 + random() * 1.1, i % 4);
      else {
        for (let k = -1; k <= 1; k++) instance('crown', 'matte', k === 0 ? 0x72854d : 0x597542,
          x + k * .38, .32, z, .46, .36, .45, 0, random() * 6, 0);
      }
    }
    // Streetlights, median posts and small signboards along the main roads.
    for (let i = 0; i < roadSegments.length; i++) {
      const { ax, az, bx, bz, width } = roadSegments[i];
      const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
      const nx = dz / length, nz = -dx / length;
      for (let d = 4; d < length - 2; d += 12) {
        const t = d / length, x = ax + dx * t + nx * (width / 2 + .55), z = az + dz * t + nz * (width / 2 + .55);
        beam(0x727974, [x, .07, z], [x, 3.25, z], .045);
        beam(0x727974, [x, 3.25, z], [x - nx * .6, 3.48, z - nz * .6], .035);
        box(0xabb4a8, x - nx * .64, 3.47, z - nz * .64, .28, .11, .46, Math.atan2(nx, nz));
        box(0xddd0aa, x, .13, z, .22, .22, .22);
      }
    }
    for (let i = 0; i < 24; i++) {
      const x = -70 + random() * 45, z = -23 - random() * 12, r = .35 + random() * 1.05;
      instance('rock', 'matte', 0x9a8d79, x, r * .4, z, r, r * .7, r * .82, 0, random() * 6, 0);
    }

    // The existing Flight Lab draws the pad and lesson beacons on top.
    for (const [key, items] of batches) {
      const [shape, material] = key.split(':');
      const mesh = new THREE.InstancedMesh(geometries[shape], materials[material], items.length);
      items.forEach((item, i) => { mesh.setMatrixAt(i, item.matrix); mesh.setColorAt(i, item.color); });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.receiveShadow = true;
      mesh.castShadow = shape !== 'box' || material === 'glass';
      world.add(mesh);
    }
    const landmarks = {
      skyline: { name: 'Knowledge City skyline', x: -38, z: -42 },
      lake: { name: 'Durgam Cheruvu', x: 36, z: -29 },
      bridge: { name: 'Cable bridge', x: 36, z: -29 },
    };
    return {
      landmarks,
      obstacles,
      dispose() {
        scene.remove(world);
        const disposed = new Set();
        world.traverse(object => {
          if (!object.isMesh) return;
          for (const resource of [object.geometry, object.material]) {
            if (resource && !disposed.has(resource)) { resource.dispose(); disposed.add(resource); }
          }
        });
        groundTexture.dispose();
      },
    };
  }

  root.createHyderabadWorld = createHyderabadWorld;
})(typeof window !== 'undefined' ? window : globalThis);
