/* Keep granite footprints clear of the road and its painted shoulder. */
function createRoadClearance(roads, shoulder=1.3) {
  const cells = new Map(), cellSize = 32;
  const key = (x,z) => Math.floor(x/cellSize)+','+Math.floor(z/cellSize);
  for (const road of roads) {
    const pad = road.width/2 + shoulder;
    for (let i=1; i<road.points.length; i++) {
      const a=road.points[i-1], b=road.points[i];
      const segment=[a[0],a[2],b[0],b[2],pad,road];
      for (let x=Math.floor((Math.min(a[0],b[0])-pad)/cellSize); x<=Math.floor((Math.max(a[0],b[0])+pad)/cellSize); x++) {
        for (let z=Math.floor((Math.min(a[2],b[2])-pad)/cellSize); z<=Math.floor((Math.max(a[2],b[2])+pad)/cellSize); z++) {
          const k=x+','+z;
          if (!cells.has(k)) cells.set(k,[]);
          cells.get(k).push(segment);
        }
      }
    }
  }
  return (x,z,radius=0,ignore) => {
    for (let cx=Math.floor((x-radius)/cellSize); cx<=Math.floor((x+radius)/cellSize); cx++) {
      for (let cz=Math.floor((z-radius)/cellSize); cz<=Math.floor((z+radius)/cellSize); cz++) {
        for (const [ax,az,bx,bz,pad,road] of cells.get(key(cx*cellSize,cz*cellSize))||[]) {
          if(road===ignore)continue;
          const dx=bx-ax,dz=bz-az, length=dx*dx+dz*dz;
          const t=length ? Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/length)) : 0;
          if ((x-ax-t*dx)**2+(z-az-t*dz)**2 <= (pad+radius)**2) return false;
        }
      }
    }
    return true;
  };
}

/* Generated foliage and exposed granite for the district flight scene. */
// Exclude crowns as well as trunks from the elevated metro corridor.
function createMetroTreeClearance(lines, roads = []) {
  const cells=new Map(), size=48;
  const key=(x,z)=>Math.floor(x/size)+','+Math.floor(z/size);
  function segment(a,b,edge) {
    const pad=edge+32;
    for(let x=Math.floor((Math.min(a[0],b[0])-pad)/size);x<=Math.floor((Math.max(a[0],b[0])+pad)/size);x++)
      for(let z=Math.floor((Math.min(a[1],b[1])-pad)/size);z<=Math.floor((Math.max(a[1],b[1])+pad)/size);z++){
        const k=x+','+z;
        if(!cells.has(k))cells.set(k,[]);
        cells.get(k).push([a,b,edge]);
      }
  }
  for(const line of lines) for(let i=1;i<line.length;i++) segment(line[i-1],line[i],4);
  for(const road of roads) {
    if(!road.bridge) continue;
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1], b=road.points[i];
      segment([a[0],a[2]],[b[0],b[2]],road.width/2+2);
    }
  }
  return (x,z,radius)=>!(cells.get(key(x,z))||[]).some(([a,b,edge])=>{
    const dx=b[0]-a[0], dz=b[1]-a[1], d=dx*dx+dz*dz;
    const t=d?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/d)):0;
    return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)<=edge+radius;
  });
}

function createDistrictTrees(THREE, scene, ground, cover, extent, shade, roads, center, tracks) {
  'use strict';
  const [east,south] = center || [0,0];
  let seed = 74171 ^ Math.imul(east,73856093) ^ Math.imul(south,19349663);
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const tau = 2 * Math.PI;
  const group = new THREE.Group();
  group.name = 'Hyderabad vegetation and granite';
  scene.add(group);

  // Each atlas holds a tree in elevation and its crown as seen from above.
  function treeMap(palm) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    function stroke(x, y, endX, endY, width, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    }
    stroke(128, 256, 128, palm ? 49 : 113, 7, '#685744');
    stroke(130, 256, 130, palm ? 49 : 113, 2, '#917f65');
    const greens = ['#344626', '#405c30', '#507039', '#628543', '#75964b', '#95ac5d', '#aec16a'];
    for (const top of [false, true]) {
      if (palm) {
        for (let branch = 0; branch < 14; branch++) {
          const angle = branch * 2.4;
          const dx = 105 * Math.cos(angle);
          const dy = top ? 105 * Math.sin(angle) : -25 + 35 * Math.sin(angle);
          const color = greens[1 + (branch % 5)];
          for (let j = 0; j < 48; j++) {
            const t = j / 48;
            const x = 128 + dx * t;
            const y = (top ? 384 : 49) + dy * t + (top ? 0 : 59 * t * t);
            const length = (10 + random() * 12) * Math.sin(Math.PI * t);
            const side = j % 2 ? 1 : -1;
            stroke(x, y, x + dx * .05 + side * length * Math.sin(angle),
              y + (top ? -side * Math.cos(angle) * length : length), 2.4, color);
          }
        }
        continue;
      }
      const clusters = [];
      for (let i = 0; i < 38; i++) {
        const angle = i * 2.4;
        const r = Math.sqrt(random());
        const x = 128 + Math.cos(angle) * r * 91;
        const y = (top ? 384 : 88) + Math.sin(angle) * r * (top ? 90 : 54);
        if (!top) stroke(128, 140 + random() * 41, x, y, 2 + random() * 3, '#5d503b');
        clusters.push({ x, y, light: top ? 1 - r : (148 - y) / 130 });
      }
      clusters.sort((a, b) => a.light - b.light);
      for (const cluster of clusters) {
        const radius = 18 + 12 * random();
        for (let i = 0; i < 350; i++) {
          const angle = tau * random();
          const r = radius * Math.sqrt(random());
          const x = cluster.x + Math.cos(angle) * r;
          const y = cluster.y + Math.sin(angle) * r;
          const light = 2.8 * cluster.light + (cluster.y - y) / radius + 2.5 * random();
          ctx.fillStyle = greens[Math.max(0, Math.min(6, Math.floor(light + .5)))];
          const size = 2 + 5 * random();
          ctx.fillRect(x, y, size, size * .77);
        }
      }
    }
    const map = new THREE.CanvasTexture(canvas);
    // Preserve small leaf clusters as their silhouettes shrink in the distance.
    map.encoding = THREE.sRGBEncoding;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    return map;
  }

  // Crossed vertical silhouettes meet a shallow four-sided canopy for overhead views.
  function treeGeometry(palm) {
    const position = [], uv = [], index = [];
    for (let i = 0; i < 3; i++) {
      const x = .5 * Math.cos(i * Math.PI / 3);
      const z = .5 * Math.sin(i * Math.PI / 3);
      position.push(-x, 0, -z, x, 0, z, x, 1, z, -x, 1, -z);
      uv.push(0, .5, 1, .5, 1, 1, 0, 1);
      const n = 4 * i;
      index.push(n, n+1, n+2, n, n+2, n+3);
    }
    const h = palm ? .68 : .53;
    position.push(-.5,h,-.5, .5,h,-.5, .5,h,.5, -.5,h,.5, 0,.92,0);
    uv.push(0,.49, 1,.49, 1,0, 0,0, .5,.25);
    index.push(12,13,16, 13,14,16, 14,15,16, 15,12,16);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    return geometry;
  }

  const trees = [[], [], []], stones = [];
  const roadClear = createRoadClearance(roads);
  const metroClear = createMetroTreeClearance(tracks || [], roads);
  let treeCount = 0;
  const step = 8;
  function plant(x, z, type, height, width) {
    if(!metroClear(x,z,width*.71 + 1)) return;
    trees[type].push([x, ground(x,z)-.28, z, width, height, width]);
    if (shade) shade(x, z, width * .46, height);
    treeCount++;
  }
  const cells = Math.ceil(2 * extent / step);
  // Shuffle the grid so the instance budget is spread across the entire map.
  const order = new Uint32Array(cells * cells);
  for (let i = 0; i < order.length; i++) {
    const j = Math.floor(random() * (i + 1));
    order[i] = order[j];
    order[j] = i;
  }
  for (const cell of order) {
    const x = ((cell % cells) + .15 + random() * .7) * step - extent;
    const z = (Math.floor(cell / cells) + .15 + random() * .7) * step - extent;
    if (Math.abs(x) > extent - 6 || Math.abs(z) > extent - 6) continue;
    const kind = cover(x, z);
    if (kind === 'road' || kind === 'parking' || kind === 'water' || kind === 'building') continue;
    const wild = kind === 'rock' || kind === 'scrub' || kind === 'park';
    const shore = Math.abs(x + east - 430) < 720 && Math.abs(z + south - 660) < 860 &&
      (cover(x+38,z) === 'water' || cover(x-38,z) === 'water' ||
       cover(x,z+38) === 'water' || cover(x,z-38) === 'water');
    if ((kind === 'rock' || kind === 'scrub' || shore) && stones.length < 16000 &&
        random() < (kind === 'rock' ? .47 : shore ? .27 : .055)) {
      const size = 1.5 + 5.5 * random();
      const angle = random() * tau;
      for (let i = 0; i < 4 && stones.length < 16000; i++) {
        const sx = x + Math.cos(angle + i * 2.4) * i * size * .49;
        const sz = z + Math.sin(angle + i * 2.4) * i * size * .49;
        if (Math.max(Math.abs(sx), Math.abs(sz)) >= extent || cover(sx, sz) !== kind) continue;
        const r = size * (1 - i * .21);
        if (!roadClear(sx,sz,r) || !metroClear(sx,sz,r)) continue;
        stones.push([sx, ground(sx, sz), sz, r, r * (.5 + random() * .69), r * .87]);
        if (shade) shade(sx, sz, r);
      }
      continue;
    }
    if (treeCount >= 106000) continue;
    let density = .053;
    if (kind === 'park' || shore) density = .98;
    else if (kind === 'scrub') density = .76;
    else if (kind === 'rock') density = .39;
    else if (cover(x+5,z) === 'road' || cover(x-5,z) === 'road' ||
             cover(x,z+5) === 'road' || cover(x,z-5) === 'road') density = .78;
    if (random() >= density) continue;
    const choice = random();
    const type = choice < .07 && kind !== 'scrub' ? 2 : choice < .56 ? 1 : 0;
    const height = type === 2 ? 10 + random() * 7 :
      (kind === 'scrub' ? 4 : 6) + random() * (kind === 'park' ? 10 : 7);
    const width = height * (type === 2 ? .47 : .69 + random() * .56);
    if (!roadClear(x,z,.65)) continue;
    plant(x, z, type, height, width);
    // Short, spreading shrubs fill gaps below the mature canopy.
    const neighbours = shore ? 4 : wild ? 2 : 0;
    for (let i = 0; i < neighbours && treeCount < 106000; i++) {
      if (!shore && random() < .28) continue;
      const angle = random() * tau;
      const sx = x + 5 * Math.cos(angle), sz = z + 5 * Math.sin(angle);
      if (cover(sx, sz) !== kind) continue;
      const h = 1.7 + random() * 4;
      if (!roadClear(sx,sz,h*.25)) continue;
      plant(sx, sz, i % 2, h, h * (1.14 + random() * .6));
    }
  }
  const ranges=[];
  function batch(items, geometry, material, stone) {
    // Three r128 disables frustum culling for instanced meshes by default.
    // Give each tile its own bounding sphere in the instances' coordinate space.
    const tiles = new Map();
    for (const item of items) {
      const key = Math.floor(item[0] / 640) + 16 * Math.floor(item[2] / 640);
      if (!tiles.has(key)) tiles.set(key, []);
      tiles.get(key).push(item);
    }
    for (const tile of tiles.values()) addTile(tile, geometry.clone(), material, stone);
  }
  function addTile(items, geometry, material, stone) {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    const transform = new THREE.Object3D();
    const color = new THREE.Color();
    const bounds = new THREE.Box3();
    items.forEach(([x,y,z,w,h,d], i) => {
      transform.position.set(x,y,z);
      bounds.expandByPoint(transform.position);
      transform.scale.set(w,h,d);
      transform.rotation.y = random() * tau;
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
      if (stone) color.setHex(random() < .5 ? 0xb09e8a : 0xa38e82);
      else color.setHex(random() < .5 ? 0xdffff2 : 0xfff2ca);
      mesh.setColorAt(i, color.multiplyScalar(.75 + random() * .32));
    });
    geometry.boundingSphere = bounds.expandByScalar(20).getBoundingSphere(new THREE.Sphere());
    mesh.frustumCulled = true;
    ranges.push({mesh,stone,bounds});
    group.add(mesh);
  }
  trees.forEach((items, i) => batch(items, treeGeometry(i === 2),
    new THREE.MeshBasicMaterial({ map: treeMap(i === 2), alphaTest: .39, side: THREE.DoubleSide }), false));
  batch(stones, new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial(), true);
  // At long range two crossed planes retain a silhouette. Keep the
  // horizontal canopy and third plane for steep views and nearby trees.
  group.userData.updateLOD=(x,z)=>{
    for(const {mesh,stone,bounds:{min,max}} of ranges){
      const dx=Math.max(0,min.x-x,x-max.x),dz=Math.max(0,min.z-z,z-max.z);
      const distance2=dx*dx+dz*dz;
      mesh.visible=distance2<2600**2;
      if(!stone){
        const geo=mesh.geometry;
        const threshold=geo.drawRange.count===12?570:650;
        geo.setDrawRange(0,distance2>threshold**2?12:geo.index.count);
      }
    }
  };
  return group;
}
