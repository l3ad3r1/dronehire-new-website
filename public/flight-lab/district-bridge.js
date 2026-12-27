/* Durgam Cheruvu. Span, median stays and girder proportions follow IRC:SP:137-2023 §6.5.2.
 * Local x follows the mapped road west to east, y=0 is the top of the carriageway. */
(function (root) {
  'use strict';
  root.createCableBridge = function (T, scene) {
    const length = Math.hypot(389, 99), half = length / 2, tower = 233.85 / 2;
    const ivory = 0xe7dfcf, white = 0xfff8eb, steel = 0x747e85, concrete = 0xafa99e;
    const blue = 0x355476, charcoal = 0x434b56;
    const box = new T.BoxGeometry(), tube = new T.CylinderGeometry(1, 1, 1, 8);
    const pose = new T.Object3D(), point = new T.Vector3(), normal = new T.Matrix3();
    const positions = [], colors = [], normals = [], indices = [];

    // Bake the static mesh, including the individual rail posts, for one draw call.
    function add(geometry, color, x, y, z, width = 1, height = 1, depth = 1, roll = 0, pitch = 0) {
      const tint = new T.Color(color).convertSRGBToLinear(), first = positions.length / 3;
      pose.position.set(x, y, z);
      pose.rotation.set(pitch, 0, roll);
      pose.scale.set(width, height, depth);
      pose.updateMatrix();
      normal.getNormalMatrix(pose.matrix);
      const { position, normal: n } = geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i).applyMatrix4(pose.matrix);
        positions.push(point.x, point.y, point.z);
        point.fromBufferAttribute(n, i).applyNormalMatrix(normal);
        normals.push(point.x, point.y, point.z);
        colors.push(tint.r, tint.g, tint.b);
        if (!geometry.index) indices.push(first + i);
      }
      if (geometry.index) for (const i of geometry.index.array) indices.push(first + i);
    }
    function cutout(points, depth, bevel) {
      const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
      const slab = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: !!bevel,
        bevelSegments: 1, bevelThickness: bevel, bevelSize: bevel });
      return slab.translate(0, 0, -depth / 2);
    }

    // Recessed soffit with ribs and haunches deepening under each pylon.
    add(box, ivory, 0, -.39, 0, length, .75, 26);
    add(box, concrete, 0, -1.02, 0, length, .68, 22);
    add(box, 0x9c988d, 0, -2.12, 0, length, 1.6, 17);
    add(box, concrete, 0, -3.65, 0, length, 1.7, 11.3);
    const haunch = cutout([[-25,-4.4],[-13,-5.25],[-4,-7.5],[4,-7.5],[13,-5.25],
      [25,-4.4],[25,-4],[-25,-4]], 11.1, 0);
    const pier = cutout([[-4,-24],[4,-24],[3.1,-15],[3.4,-10],[5,-7],[5,-6],
      [-5,-6],[-5,-7],[-3.4,-10],[-3.1,-15]], 10.4, .32);
    const pylon = cutout([[-4,.2],[-3,4],[-2.36,9],[-2.25,12],[-2.75,21],
      [-3.45,27.6],[3.45,27.6],[2.75,21],[2.25,12],[2.36,9],[3,4],[4,.2]], 1.75, .25);
    const panel = cutout([[-2.55,1],[-1.55,6],[-1.18,12],[-1.55,21],
      [-2.15,26.7],[2.15,26.7],[1.55,21],[1.18,12],[1.55,6],[2.55,1]], .055, 0);

    for (const side of [-1, 1]) {
      const x = side * tower;
      add(haunch, concrete, x, 0, 0);
      add(pier, concrete, x, 0, 0);
      add(box, 0x878279, x, -22, 0, 11.75, 2.3, 13);
      add(box, concrete, side * (half - 2), -13.8, 0, 4, 19, 10.8);
      add(pylon, white, x, 0, 0);
      for (const face of [-1, 1]) {
        add(panel, 0xc7c0b3, x, 0, face * 1.13);
        add(box, ivory, x, 13.92, face * 1.17, 1.04, 26, .11);
      }
      add(box, steel, x, 28, 0, 6.8, .36, 2);
      for (let i = -3; i <= 3; i++) add(box, white, x + i * .92, 28.47, 0, .5, .62, 1.4);
      add(box, 0xdb4529, x, 28.94, 0, .38, .38, .38);

      // The two fans share one vertical plane over the median. Fit the outer
      // anchors to the shortened approach spans of the district road model.
      for (const direction of [-1, 1]) {
        for (let i = 0; i < 13; i++) {
          const run = direction === side ? 19.45 + 5.05 * i : 19.45 + 7 * i;
          const rise = 12 + i, span = Math.hypot(run, rise);
          const angle = direction * Math.atan2(run, rise);
          add(tube, white, x + direction * run / 2, 1 + rise / 2, 0, .146, span, .146, angle);
          add(tube, steel, x + direction * run * (1 - 1.2 / span), 1 + rise * 1.2 / span,
            0, .238, 2.6, .238, angle);
          add(box, concrete, x + direction * run, .56, 0, 2.6, 1.14, 1.18);
        }
      }

      for (let i = -46; i <= 46; i++) {
        const u = i * length / 94;
        add(box, 0xc9c4b8, u, -2.55, side * 8.94, .39, .46, 7.78, 0, -side * .465);
      }
      add(box, blue, 0, -.49, side * 13, length, .16, .09);
      for (let i = 0; i <= 180; i++) {
        add(box, steel, -half + i * length / 180, .77, side * 12.89, .09, 1.54, .105);
      }
      for (const h of [.47, .77, 1.07, 1.47]) {
        add(box, h === 1.47 ? white : steel, 0, h, side * 12.89, length, .075, .1);
      }
      for (let i = -7; i <= 7; i++) {
        const u = i * 27;
        add(box, charcoal, u, .59, side * 12.58, .32, 1.15, .32);
        add(tube, steel, u, 4.52, side * 12.58, .101, 8.64, .101);
        add(tube, steel, u, 9.25, side * 11.33, .087, 2.78, .087, 0, -side * 1.22);
        add(box, charcoal, u, 9.72, side * 9.64, .52, .2, 1.28);
        add(box, 0xffedb7, u, 9.58, side * 9.64, .42, .1, .95);
      }
    }
    for (const part of [box, tube, pier, haunch, panel, pylon]) part.dispose();
    const geometry = new T.BufferGeometry();
    geometry.setIndex(indices);
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const bridge = new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true }));
    bridge.name = 'Durgam Cheruvu Cable Bridge';
    bridge.rotation.y = Math.atan2(99, 389);
    bridge.position.set(411.5, 22, 587.5);
    scene.add(bridge);
  };
})(typeof window !== 'undefined' ? window : globalThis);
