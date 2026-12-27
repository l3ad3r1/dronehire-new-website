(function (root) {
  function create(THREE, scene) {
    const lights = [];
    scene.traverse(object => { if (object.isLight) lights.push(object); });
    const original = lights.map(light => ({
      color: light.color.clone(), intensity: light.intensity,
      ground: light.isHemisphereLight ? light.groundColor.clone() : null,
    }));
    const sky = scene.background.clone();
    const fog = scene.fog ? { color: scene.fog.color.clone(), near: scene.fog.near, far: scene.fog.far } : null;
    const count = 700;
    const positions = new Float32Array(count * 6);
    const drops = Array.from({ length: count }, (_, i) => ({
      x: ((i * 73.31) % 48) - 24,
      y: (i * 17.13) % 28,
      z: ((i * 37.71) % 48) - 24,
    }));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const rain = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
      color: 0xbad1d8, transparent: true, opacity: .48, depthWrite: false,
    }));
    rain.frustumCulled = false;
    rain.visible = false;
    scene.add(rain);
    let mode = 'day';
    function setMode(next) {
      mode = next;
      const sunset = mode === 'sunset', monsoon = mode === 'monsoon';
      scene.background.copy(sky);
      if (sunset) scene.background.set(0xe7b58e);
      if (monsoon) scene.background.set(0x82969d);
      if (scene.fog && fog) {
        scene.fog.color.copy(scene.background);
        scene.fog.near = monsoon ? 45 : fog.near;
        scene.fog.far = monsoon ? 160 : fog.far;
      }
      lights.forEach((light, i) => {
        light.color.copy(original[i].color);
        light.intensity = original[i].intensity * (monsoon ? .65 : sunset ? .85 : 1);
        if (sunset && light.isDirectionalLight) light.color.set(0xffbd82);
        if (monsoon) light.color.lerp(new THREE.Color(0xa6bfcd), .4);
        if (original[i].ground) light.groundColor.copy(original[i].ground);
      });
      rain.visible = monsoon;
    }
    function update(dt, x, z) {
      if (mode !== 'monsoon') return;
      drops.forEach((drop, i) => {
        drop.y = (drop.y - dt * 17 + 28) % 28;
        const j = i * 6;
        positions[j] = x + drop.x; positions[j + 1] = drop.y;
        positions[j + 2] = z + drop.z;
        positions[j + 3] = x + drop.x - .08; positions[j + 4] = drop.y - .48;
        positions[j + 5] = z + drop.z;
      });
      geometry.attributes.position.needsUpdate = true;
    }
    return { setMode, update };
  }
  root.HyderabadAtmosphere = { create };
})(typeof window !== 'undefined' ? window : globalThis);
