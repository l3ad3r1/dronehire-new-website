// District buildings use the supplied map outlines. Finishes and roof equipment
// are procedural, seeded by position so the same block survives every reload.
(function (root) {
  'use strict';

  function facadeTexture(T, style) {
    const n = 512, bytes = new Uint8Array(n * n * 4);
    let seed = 12636;
    const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
    function rect(x, y, width, height, rgb, brightness = 1) {
      const r = Math.min(255, (rgb >> 16) * brightness);
      const g = Math.min(255, ((rgb >> 8) & 255) * brightness);
      const b = Math.min(255, (rgb & 255) * brightness);
      for (let row = y; row < y + height; row++) {
        let i = (row * n + x) * 4;
        for (let col = 0; col < width; col++) {
          bytes[i++] = r; bytes[i++] = g; bytes[i++] = b; bytes[i++] = 255;
        }
      }
    }
    // Texture rows start at the bottom of each floor.
    if (style === 'roof') {
      for (let y = 0; y < n; y += 64) for (let x = 0; x < n; x += 64) {
        rect(x, y, 64, 64, 0xb7afa0);
        rect(x + 1, y + 1, 63, 63, 0xe9e5d9, .94 + random() * .06);
      }
    } else if (style === 'glass') {
      for (let y = 0; y < n; y += 64) for (let x = 0; x < n; x += 32) {
        const brightness = .82 + random() * .25;
        rect(x, y, 32, 64, 0x273846);
        rect(x + 1, y + 1, 30, 12, 0x455966, brightness);
        for (let j = 14; j < 63; j++) {
          rect(x + 1, y + j, 30, 1, 0x88b0c7, brightness * (.78 + j * .005));
        }
        if (random() < .24) rect(x + 2, y + 43, 28, 19, 0x91a1a8, brightness);
        rect(x, y, 1, 64, 0xb2c5c8);
        rect(x, y + 13, 32, 1, 0xb8c5c8);
        if (x % 128 === 0) rect(x, y, 3, 64, 0xcfd8d6);
      }
    } else {
      const ribbon = style === 'ribbon';
      for (let y = 0; y < n; y += 64) for (let x = 0; x < n; x += 64) {
        rect(x, y, 64, 64, 0xf5f1e9, .96 + random() * .04);
        rect(x, y + 57, 64, 4, 0xc8c2b5);
        rect(x, y + 61, 64, 1, 0x867d70);
        const left = ribbon ? 0 : 12, width = 64 - left * 2;
        rect(x + left, y + 14, width, 37, 0x303b41);
        rect(x + left + 2, y + 16, width - 4, 30, 0x607885, .56 + random() * .65);
        if (random() < .35) rect(x + left + 3, y + 16, 15, 30, 0xc2b7a2, .6 + random() * .3);
        rect(x + 31, y + 14, 2, 37, 0x98a1a0);
        rect(x + left, y + 12, width, 2, 0xa09990);
        if (!ribbon && x % 192 === 0) {
          rect(x + 2, y + 4, 60, 8, 0x867e73);
          rect(x + 2, y + 8, 60, 4, 0xffffff);
          for (let j = 3; j < 62; j += 5) rect(x + j, y + 12, 1, 15, 0x454748);
          rect(x + 2, y + 26, 60, 2, 0x363e40);
        } else if (!ribbon && random() < .3) {
          rect(x + 43, y + 3, 18, 10, 0x756f6b);
          rect(x + 44, y + 6, 17, 9, 0xe0deda);
          for (let j = 0; j < 4; j++) rect(x + 51, y + 7 + 2 * j, 8, 1, 0x666d6b);
        }
      }
    }
    for (let i = 0; i < bytes.length; i += 4) {
      const noise = .92 + random() * .08;
      bytes[i] *= noise; bytes[i + 1] *= noise; bytes[i + 2] *= noise;
    }
    const map = new T.DataTexture(bytes, n, n, T.RGBAFormat);
    map.encoding = T.sRGBEncoding;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.generateMipmaps = true;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.magFilter = T.LinearFilter;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return map;
  }

  root.createDistrictBuildings = function (T, scene, buildings) {
    const group = new T.Group(), batches = new Map();
    group.name = 'Hyderabad • building footprints';
    const materials = {};
    for (const style of ['glass', 'ribbon', 'residential', 'roof']) {
      const glass = style === 'glass';
      materials[style] = new T.MeshPhongMaterial({
        map: facadeTexture(T, style), vertexColors: true,
        specular: glass ? 0x7393a3 : 0x101010, shininess: glass ? 65 : 7,
      });
    }
    // Bright sky in upper panes, muted reflections toward the street.
    materials.glass.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_fragment>', `
        vec3 reflected = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
        float sky = smoothstep(-0.28, 0.16, reflected.y);
        float glancing = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
        outgoingLight += diffuseColor.rgb * (0.12 + sky * 0.58 + glancing * 0.7);
      `);
    };
    function batch(cell, style) {
      const key = cell + '/' + style;
      if (!batches.has(key)) batches.set(key, { style, points: [], colors: [], uv: [], indices: [] });
      return batches.get(key);
    }
    function vertex(b, x, y, z, u, v, color, shade) {
      b.points.push(x, y, z); b.uv.push(u, v);
      b.colors.push(color.r * shade, color.g * shade, color.b * shade);
    }
    function side(b, a, c, bottom, top, color, u, v, shade, upperA = a, upperC = c) {
      const i = b.points.length / 3;
      vertex(b, a.x, bottom, a.y, 0, 0, color, shade);
      vertex(b, c.x, bottom, c.y, u, 0, color, shade);
      vertex(b, upperC.x, top, upperC.y, u, v, color, 1);
      vertex(b, upperA.x, top, upperA.y, 0, v, color, 1);
      b.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    function surface(b, ring, triangles, top, color) {
      const first = b.points.length / 3;
      for (const p of ring) vertex(b, p.x, top, p.y, p.x / 12, p.y / 12, color, 1);
      // Almost collinear survey points can invert at GPU (float32) precision.
      for (const [a, c, d] of triangles) {
        const p = ring[a], q = ring[c], r = ring[d];
        const x = Math.fround(p.x), y = Math.fround(p.y);
        const area = (Math.fround(q.x)-x)*(Math.fround(r.y)-y) - (Math.fround(q.y)-y)*(Math.fround(r.x)-x);
        if (area > 0) b.indices.push(first + a, first + d, first + c);
      }
    }
    const palette = colors => colors.map(c => new T.Color(c).convertSRGBToLinear());
    const plaster = palette([0xfffef8, 0xffedd4, 0xf3d1be, 0xe3e5de, 0xeae3cb, 0xdbe5e9, 0xe9bcc1]);
    const glazing = palette([0xd5ebff, 0xa8ffdb, 0x82929d, 0xfffcef, 0x8cceed,
      0xeec489, 0xffdbb8, 0xbdecbe, 0xa6a8c8, 0xf8f8df]);
    glazing[5].r *= 2;
    glazing[6].r *= 1.65;
    const concrete = palette([0xd3ccc1, 0xe5dfd5, 0xb3b4b1, 0xf4ede2, 0xb8b0a9]);
    const [blue, yellow, sandstone, copper, teal, silver] =
      palette([0x0064be, 0xffdb15, 0xffcb90, 0xca633f, 0x9ae8df, 0xffffff]);
    const [slate, steel, bronze, stone] = palette([0x32434b, 0x869496, 0xa06a48, 0xd5b18c]);
    const trims = [silver, slate, sandstone, steel, bronze, stone];
    function towerWall(walls, roof, a, c, base, top, tint, trim, floors, length, pattern) {
      const height = top - base;
      if (pattern === 0 || pattern === 1) {
        const bays = Math.max(1, Math.round(length / (pattern ? 22 : 12)));
        for (let i = 0; i < bays; i++) {
          const left = a.clone().lerp(c,i/bays);
          const right = a.clone().lerp(c,(i+1)/bays);
          const split = left.clone().lerp(right,pattern ? .82 : .92);
          side(walls,left,split,base,top,tint,length/bays/30,floors/8,.47);
          side(roof,split,right,base,top,trim,.125,height/12,.68);
        }
      } else {
        const tiers = pattern === 2 ? Math.ceil(floors/2) : 3;
        const band = Math.min(height/tiers*.2,pattern===2 ? .85 : 1.9);
        for (let i = 0; i < tiers; i++) {
          const lo = base + height*i/tiers, hi = base + height*(i+1)/tiers;
          side(walls,a,c,lo,hi-band,tint,length/27,Math.max(1,Math.round(floors/tiers))/8,.62);
          side(roof,a,c,hi-band,hi,trim,length/12,.1,.75);
        }
      }
    }
    function rooftopPlant(roof, center, direction, top, radius, id) {
      const size = Math.min(radius*.7, 16);
      const point = (x,z) => new T.Vector2(center.x + size*(x*direction.x-z*direction.y),
        center.y + size*(x*direction.y+z*direction.x));
      function block(x,z,w,d,lo,hi,wall,cap) {
        const corners = [point(x-w,z-d),point(x-w,z+d),point(x+w,z+d),point(x+w,z-d)];
        for (let j=0;j<4;j++) side(roof,corners[j],corners[(j+1)%4],top+lo,top+hi,wall,1,.25,.45);
        surface(roof,corners,[[0,2,1],[0,3,2]],top+hi,cap);
      }
      if (size > 7 && id % 11 === 0) {
        block(0,0,1,1,0,.25,steel,slate);
        for (const x of [-.3,.3]) block(x,0,.09,.53,.25,.35,silver,silver);
        block(0,0,.21,.08,.25,.35,silver,silver);
        for (const sign of [-1,1]) {
          block(0,sign*.9,.92,.025,.25,.34,yellow,yellow);
          block(sign*.9,0,.025,.87,.25,.34,yellow,yellow);
        }
      } else {
        block(-.61,0,.31,.91,0,2.35,steel,concrete[0]);
        block(.38,0,.56,.95,0,.22,slate,steel);
        for (const x of [.13,.62]) for (const z of [-.64,0,.64]) {
          block(x,z,.19,.25,.22,1.34,concrete[3],slate);
          block(x,z,.08,.12,1.34,1.49,steel,steel);
        }
      }
    }
    // Landmark panels reuse the district's cladding and glazing batches.
    function landmarkWall(landmark, walls, roof, a, c, base, height, length) {
      const panel = (from, to, color, start = 0, end = 1) => {
        const glass = color === teal || color === glazing[0];
        const span = (end - start) * length;
        side(glass ? walls : roof, a.clone().lerp(c, start), a.clone().lerp(c, end),
          base + height * from, base + height * to, color,
          span / (glass ? 28 : 12), glass ? Math.max(1, Math.round(height * (to - from) / 4)) / 8 : 1, .73);
      };
      if (landmark === 'ikea') {
        panel(0, .26, glazing[0]);
        panel(.26, .32, yellow);
        panel(.32, 1, blue);
        if (length > 32) {
          // Plain yellow block lettering on the broad blue elevations.
          const letters = ['11101100101111001110','01001101001100011011','01001110001110011111',
            '01001101001100011011','11101100101111011011'];
          const size = Math.min(length / 27, height * .082);
          const offset = new T.Vector2(a.y - c.y, c.x - a.x).multiplyScalar(.14 / length);
          const edge = x => a.clone().lerp(c, .5 + (x - 10) * size / length).add(offset);
          letters.forEach((row, y) => {
            const bottom = base + height * .66 + (1.5 - y) * size;
            for (let x = 0; x < row.length; x++) {
              if (row[x] === '1') side(roof, edge(x), edge(x + 1), bottom, bottom + size, yellow, .1, .1, 1);
            }
          });
        }
      } else if (landmark === 'inorbit') {
        panel(0, .26, teal);
        panel(.26, .31, silver);
        const spans = Math.max(1, Math.round(length / 21));
        for (let i = 0; i < spans; i++) {
          panel(.31, .94, i % 2 ? copper : sandstone, i / spans, (i + .73) / spans);
          panel(.31, .94, glazing[0], (i + .73) / spans, (i + 1) / spans);
        }
        panel(.94, 1, copper);
      } else if (landmark === 'sattva') {
        const spans = Math.max(1, Math.round(length / 14));
        for (let i = 0; i < spans; i++) {
          panel(0, .96, teal, i / spans, (i + .93) / spans);
          panel(0, .96, silver, (i + .93) / spans, (i + 1) / spans);
        }
        panel(.96, 1, silver);
      } else {
        // T-Hub: shift each glazed tier as a whole so the corners meet.
        const shift = Math.min(height * .06, 1.6);
        const levels = [[0,0],[.3,shift],[.33,shift],[.66,-shift],[.69,-shift],[1,0]];
        const moved = (p, dx) => new T.Vector2(p.x + dx, p.y - dx * .6);
        for (let i = 1; i < levels.length; i++) {
          const [lo, dx] = levels[i-1], [hi, dx2] = levels[i];
          side(i % 2 ? walls : roof, moved(a, dx), moved(c, dx), base + height*lo, base + height*hi,
            i % 2 ? glazing[0] : silver, length / 28, Math.max(1, Math.round(height * (hi-lo) / 3.7)) / 8,
            .68, moved(a, dx2), moved(c, dx2));
        }
      }
    }
    const tanks = palette([0x313538, 0x3c4141, 0x294863, 0xe6e4d7]);
    const tankFaces = [[0,2,1],[0,3,2],[0,4,3],[0,5,4],[0,6,5],[0,7,6]];
    function waterTank(roof, center, top, radius, tint) {
      const ring = [];
      for (let j = 0; j < 8; j++) {
        const angle = -j * Math.PI / 4;
        ring.push(new T.Vector2(center.x + Math.cos(angle) * radius, center.y + Math.sin(angle) * radius));
      }
      const cap = top + radius * 2.1;
      for (let j = 0; j < 8; j++) side(roof, ring[j], ring[(j+1)%8], top, cap, tint, .08, .12, .56);
      surface(roof, ring, tankFaces, cap, tint);
    }
    for (const building of buildings) {
      const { points, base, height, kind, name } = building;
      if (points.length < 3 || height <= 0) continue;
      const ring = points.map(([x,z]) => new T.Vector2(x,z));
      if (ring[0].equals(ring[ring.length - 1])) ring.pop();
      if (!T.ShapeUtils.isClockWise(ring)) ring.reverse();
      const triangles = T.ShapeUtils.triangulateShape(ring, []);
      if (!triangles.length) continue;
      const first = ring[0], top = base + height;
      const cell = Math.floor(first.x / 800) + ',' + Math.floor(first.y / 800);
      const seed = Math.imul(Math.round(first.x * 10), 73856093) ^ Math.imul(Math.round(first.y * 10), 19349663);
      const id = (seed ^ (seed >>> 16)) >>> 0;
      const area = Math.abs(T.ShapeUtils.area(ring));
      const office = /office|commercial|tech park|business|t-hub|corporate|cyber|mindspace/i.test(kind + ' ' + name);
      const housing = /apartment|residential|house|hostel|dormitory/i.test(kind);
      const landmark = name && (/\bikea\b/i.test(name) ? 'ikea' : /inorbit/i.test(name) ? 'inorbit'
        : /sattva knowledge|knowledge city/i.test(name) ? 'sattva' : /\bt[- ]?hub\b/i.test(name) ? 'thub' : '');
      const style = landmark ? 'glass' : !housing && (office || (height > 22 && area > 500)) && height > 8
        ? (id % 4 ? 'glass' : 'ribbon') : 'residential';
      const tints = style === 'glass' ? glazing : plaster;
      const walls = batch(cell, style), roof = batch(cell, 'roof');
      const tint = tints[(id >>> 5) % tints.length];
      const large = area > 740 && height > 12;
      const roofTint = large ? [steel,stone,concrete[2],concrete[4]][(id >>> 6) % 4] : concrete[(id >>> 3) % concrete.length];
      const trim = trims[(id >>> 9) % trims.length];
      const floorCount = Math.max(1, Math.round(height / (style === 'residential' ? 3.15 : 3.85)));
      const crown = style === 'residential' ? 0 : Math.min(height * .12, .6 + (id % 5) * .95);
      for (let j = 0; j < ring.length; j++) {
        const a = ring[j], c = ring[(j + 1) % ring.length];
        const length = a.distanceTo(c);
        if (length < .02) continue;
        if (landmark) {
          landmarkWall(landmark, walls, roof, a, c, base, height, length);
        } else if (style === 'glass' && large) {
          towerWall(walls,roof,a,c,base,top-crown,tint,trim,floorCount,length,(id >>> 12) % 4);
          side(roof,a,c,top-crown,top-.36,slate,length/12,crown/12,.55);
          side(roof,a,c,top-.36,top,silver,length/12,.05,.89);
        } else {
          const bays = Math.max(1, Math.round(length / (style === 'glass' ? 1.7 : 3.5)));
          const finish = length < 1.2 || height < 2.3 ? roof : walls;
          side(finish, a, c, base, top - crown, tint, bays / (style === 'glass' ? 16 : 8), floorCount / 8, .49);
          if (crown) side(roof, a, c, top - crown, top, concrete[3], length / 12, crown / 12, .69);
        }
        // A skirt meets the ground on the downhill side of sloping lots.
        side(roof, a, c, base - 5, base, roofTint, length / 12, .4, .25);
      }
      surface(roof, ring, triangles, top, roofTint);
      if (area < 50 || height < 4 || (!office && !large && id % 4 === 0)) continue;
      // A service enclosure inside the widest roof triangle, aligned to its
      // longest edge. The inradius also keeps concave lots clear of overhangs.
      let best = 0, center, direction;
      for (const [i,j,k] of triangles) {
        const a = ring[i], b = ring[j], c = ring[k];
        const u = b.distanceTo(c), v = c.distanceTo(a), w = a.distanceTo(b);
        const perimeter = u + v + w;
        const radius = Math.abs((b.x-a.x)*(c.y-a.y) - (c.x-a.x)*(b.y-a.y)) / perimeter;
        if (radius > best) {
          best = radius;
          center = a.clone().multiplyScalar(u).addScaledVector(b,v).addScaledVector(c,w).divideScalar(perimeter);
          direction = (u > v && u > w ? b.clone().sub(c) : v > w ? c.clone().sub(a) : a.clone().sub(b)).normalize();
        }
      }
      if (best < 1.15) continue;
      if (large && best > 4) {
        rooftopPlant(roof, center, direction, top, best, id);
        continue;
      }
      if (style === 'residential' && (id >>> 4) % 3 === 0) {
        waterTank(roof, center, top, .68 + (id % 3) * .1, tanks[(id >>> 7) % 4]);
        continue;
      }
      const w = Math.min(best * .78, 6), d = w * .65;
      const corners = [[-w,-d],[-w,d],[w,d],[w,-d]].map(([u,v]) =>
        new T.Vector2(center.x + u*direction.x - v*direction.y, center.y + u*direction.y + v*direction.x));
      const cap = top + Math.min(w, 2.5);
      for (let i = 0; i < 4; i++) side(roof, corners[i], corners[(i+1)%4], top, cap, concrete[2], 1, .25, .48);
      surface(roof, corners, [[0,2,1],[0,3,2]], cap, concrete[3]);
    }
    for (const b of batches.values()) {
      if (!b.indices.length) continue;
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(b.points, 3));
      geometry.setAttribute('color', new T.Float32BufferAttribute(b.colors, 3));
      geometry.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
      geometry.setIndex(b.indices);
      geometry.computeVertexNormals();
      const mesh = new T.Mesh(geometry, materials[b.style]);
      mesh.name = b.style; mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    scene.add(group);
    return group;
  };
})(typeof window === 'undefined' ? globalThis : window);
