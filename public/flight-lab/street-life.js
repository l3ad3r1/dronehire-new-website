/* Traffic and pedestrians use one city-wide metre frame, +z south. */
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
  // Retain the same vehicle while it queues. Probe ahead along its mapped
  // lane, then test the actual proposed move against cross traffic as well.
  function advanceVehicle(v, dt, blocked, time) {
    let lane=v.lane, {sign,offset}=lane;
    const line=root.TrafficFlow.signalDistance(v.edge,sign,v.t,time)-v.halfLength;
    const desired=Math.min(v.cruise,root.TrafficFlow.queueSpeed(v.speed,line,lane.profile,dt));
    const look = (v.speed===0 ? 2 : 1.25) + v.speed * .75;
    const ahead = {...v, x:v.x+Math.sin(v.yaw)*look/2, z:v.z+Math.cos(v.yaw)*look/2,
      halfLength:v.halfLength+look/2};
    const following = blocked(ahead,v,true);
    let speed=following ? Math.max(0,v.speed-5*dt) : Math.min(Math.max(desired,v.speed-5*dt),v.speed+2.2*dt);
    if(dt>0 && line<speed*dt)speed=Math.max(0,line/dt);
    let edge=v.edge, t=v.t+sign*speed*dt;
    while (t<0 || t>=edge.span) {
      const overflow=sign>0?t-edge.span:-t;
      const adjacent=sign>0?edge.next:edge.prev;
      if(adjacent)edge=adjacent;
      else {
        const exit=sign>0?edge.exitNext:edge.exitPrev;
        if(!exit||v.halfWidth*2>exit.edge.laneWidth)return false;
        edge=exit.edge;
        sign=exit.sign;
        // Map the lateral position into the receiving carriageway, even
        // when the next way was surveyed in the opposite direction.
        const target=lane.sign*offset;
        let best=Infinity;
        for(const option of edge.lanes){
          if(option.foot||option.sign!==sign)continue;
          const error=Math.abs(sign*option.offset-target);
          if(error<best){best=error;lane=option;}
        }
        if(best===Infinity)return false;
        offset=lane.offset;
      }
      t=sign>0?overflow:Math.min(edge.span-1e-8,edge.span-overflow);
    }
    const mix=(edge.s+t)/edge.length;
    const ox=edge.from.x+mix*(edge.to.x-edge.from.x);
    const oz=edge.from.z+mix*(edge.to.z-edge.from.z);
    const next={...v,edge,t,speed,
      x:edge.x+edge.ux*t+ox*offset, z:edge.z+edge.uz*t+oz*offset,
      y:edge.y+edge.grade*t+.035, yaw:Math.atan2(-oz*sign,ox*sign),
      pitch:-Math.atan(edge.grade)*sign};
    // A new centreline can shift sideways or change grade at a district
    // seam. Carry the previous pose into it, then blend over travelled metres.
    if(lane!==v.lane){
      const travel=speed*dt;
      const turn=v.yaw-next.yaw;
      next.join={x:v.x+Math.sin(v.yaw)*travel-next.x,
        z:v.z+Math.cos(v.yaw)*travel-next.z,y:v.y-next.y,
        yaw:Math.atan2(Math.sin(turn),Math.cos(turn)),remaining:10};
    }
    if(next.join){
      const join=next.join;
      const remaining=Math.max(0,join.remaining-speed*dt),weight=remaining/10;
      next.x+=join.x*weight;next.z+=join.z*weight;
      next.y+=join.y*weight;next.yaw+=join.yaw*weight;
      next.join=remaining?{...join,remaining}:null;
    }
    if (blocked(next,v,false)) v.speed=0;
    else {
      if(lane!==v.lane){
        v.lane.active.delete(v.id);
        next.lane=lane;
        next.id=Symbol();
        lane.active??=new Set();
        lane.active.add(next.id);
        next.cruise=lane.speed*(.88+(v.priority%17)/100);
      }
      Object.assign(v,next);
    }
    return true;
  }
  function peakPeriod(now){
    const ist=new Date(now+330*60000),hour=ist.getUTCHours(),day=ist.getUTCDay();
    return day>0 && day<6 && ((hour>=8&&hour<11)||(hour>=17&&hour<21));
  }
  root.hyderabadPeakPeriod=peakPeriod;
  function createStreetLife(T, scene, roads, parked = [], peak=peakPeriod(Date.now())) {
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
    // Eight-sided body panels with inset upper edges and a raked windscreen.
    function panel(part, tint, y, height, width, back, front, topWidth=width, topBack=back, topFront=front) {
      const shape = new T.BufferGeometry(), vertices = [], indices = [];
      function ring(w,a,b,h) {
        const x=w/2, k=Math.min(w*.12,(b-a)*.15);
        return [[-x+k,h,a],[x-k,h,a],[x,h,a+k],[x,h,b-k],[x-k,h,b],[-x+k,h,b],[-x,h,b-k],[-x,h,a+k]];
      }
      const low=ring(width,back,front,y), high=ring(topWidth,topBack,topFront,y+height);
      for(let i=0;i<8;i++) {
        const j=(i+1)%8, n=4*i;
        vertices.push(...low[i],...high[i],...high[j],...low[j]);
        indices.push(n,n+1,n+2,n,n+2,n+3);
      }
      for(const p of high)vertices.push(...p);
      for(let i=1;i<7;i++)indices.push(32,33+i,32+i);
      shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      shape.setIndex(indices);
      shape.computeVertexNormals();
      part(tint,0,0,0,1,1,1,0,shape);
      shape.dispose();
    }
    const cars = [0xeeeede, 0x133954, 0xb51e19, 0x929ca1].map((paint, i) => design(80, part => {
      const suv=i%2===1, roof=suv?1.67:1.46, rear=suv?-1.84:-1.18;
      part(black,0,.36,0,1.65,.22,3.92);
      panel(part,paint,.38,.44,1.78,-2.05,2.06,1.86,-2.07,2.03);
      panel(part,paint,.82,.18,1.86,-2.07,2.03,1.76,-2,1.72);
      panel(part,glass,1,roof-1,1.72,-1.93,1.24,1.48,rear,.59);
      panel(part,paint,roof,.085,1.52,rear-.04,.63,1.38,rear+.06,.54);
      for(const s of [-1,1]) {
        part(black,s*.814,(roof+1)/2,-.33,.04,roof-1,.095,0,box,s*.12/(roof-1));
        part(paint,s*.94,1.05,.85,.22,.11,.16);
        for(const z of [-1.28,-.14])part(chrome,s*.914,.85,z,.04,.04,.21);
        if(suv)part(black,s*.59,roof+.102,-.59,.045,.055,1.99);
      }
      if(i===3)part(glass,0,roof+.09,-.38,1.08,.02,1.24);
      part(black,0,.62,2.06,1.01,.24,.04);
      part(chrome,0,.71,2.086,1.05,.035,.025);
      part(i===0?0xeebf29:0xe8e7df,0,.53,2.09,.44,.12,.025);
      lamps(part,.65,.76,2.04,-2.065);
      for(const z of [-1.32,1.32])axle(part,.835,z,.33);
    }));
    const auto = design(90, part => {
      panel(part,0x087136,.31,.51,1.34,-1.23,1.11,1.39,-1.24,1.14);
      panel(part,0xffb115,.82,.21,1.39,-1.24,1.14,1.37,-1.24,1.08);
      part(black,0,1.37,-1.14,1.38,.81,.18);
      part(0x435766,0,1.4,-1.24,.93,.34,.025);
      part(black,0,1.04,-.75,1.15,.16,.55);
      part(black,0,1.35,-.08,1.25,.63,.08);
      panel(part,0xffb115,1.73,.23,1.47,-1.27,.94,1.29,-1.18,.78);
      part(glass,0,1.39,.967,1.24,.76,.09,-.31);
      for(const s of [-1,1]){
        part(0xffac0a,s*.635,1.38,.96,.066,.79,.08,-.31);
        part(black,s*.64,1.4,-.12,.075,.73,.083);
        part(black,s*.72,1.28,.88,.13,.16,.08);
      }
      part(0xe1ccab,0,1.19,.33,.46,.54,.36);
      part(0x63331a,0,1.56,.38,.25,.3,.24,0,oval);
      part(black,0,.27,1.07,.21,.27,.27,0,wheel);
      part(0x0b662d,0,.53,1.16,.33,.15,.36);
      axle(part,.59,-.79,.27);
      lamps(part,.42,.7,1.135,-1.24);
    });
    const bus = design(24, part => {
      const cream=0xf0deb9, scarlet=0xb92619;
      panel(part,scarlet,.34,1.17,2.46,-4.7,4.7);
      part(cream,0,1.51,0,2.48,.32,9.32);
      part(glass,0,2.15,0,2.44,1.02,9.32);
      for(let z=-4.53;z<4.6;z+=1.13)part(cream,0,2.17,z,2.46,1.01,.095);
      panel(part,cream,2.65,.36,2.51,-4.72,4.72,2.36,-4.64,4.64);
      for(const s of [-1,1]){
        part(cream,s*1.232,1.17,0,.026,.08,8.94);
        part(black,s*1.228,2.38,0,.027,.036,8.95);
        part(black,s*1.29,2.2,4.49,.14,.36,.13);
        part(black,0,.51,s*4.71,1.94,.14,.075);
      }
      for(const z of [-3.9,3.94]){
        part(black,1.25,1.54,z,.05,2.28,1.08);
        for(const d of [-.25,.25])part(0x395568,1.283,1.79,z+d,.025,1.47,.42);
        part(chrome,1.29,.46,z,.04,.088,1.03);
      }
      part(cream,0,2.15,4.67,.074,1,.04);
      part(black,0,2.8,4.7,1.87,.28,.06);
      // Amber destination board, route 10.
      for(const x of [-.28,-.075,.06])part(0xffb525,x,2.8,4.74,.029,.18,.02);
      for(const y of [2.72,2.88])part(0xffb525,0,y,4.74,.145,.024,.02);
      part(black,0,1.03,4.706,1.2,.28,.04);
      for(const y of [.99,1.08])part(chrome,0,y,4.74,1.08,.025,.025);
      part(0xc7c9c0,0,3.1,-1,1.53,.21,2.8);
      for(const z of [-1.68,-.32])part(0x526267,0,3.21,z,1.13,.025,.68);
      for(const z of [2.97,-2.85])axle(part,1.14,z,.49);
      lamps(part,.84,.88,4.7,-4.7);
    });
    const truck = design(26,part=>{
      part(black,0,.59,0,2.1,.38,6.88);
      part(0xd06529,0,1.2,2.34,2.34,1.4,2.08);
      panel(part,glass,1.9,.81,2.31,1.37,3.37,2.24,1.37,3.2);
      part(0xffc245,0,2.77,2.32,2.4,.16,2.05);
      part(black,0,1.32,3.4,1.4,.64,.06);
      for(const y of [1.17,1.34,1.51])part(chrome,0,y,3.444,1.36,.045,.03);
      part(0xded8b8,0,.66,3.44,2.36,.23,.16);
      part(0x893617,0,1.53,-1.14,2.42,1.39,4.54);
      panel(part,0x185c69,2.22,.85,2.45,-3.43,1.15,2.16,-3.32,1.06);
      for(const side of [-1,1]){
        part(black,side*1.225,2.21,3.09,.15,.36,.1);
        part(0xf3b62e,side*1.22,1.08,-1.14,.035,.085,4.54);
        for(let z=-3.32;z<1.15;z+=.88)part(0xbc602d,side*1.225,1.58,z,.064,1.32,.093);
        part(0xffc342,side*.67,1.32,-3.433,.77,.28,.05);
      }
      for(const z of [-2.63,-1.53,2.33])axle(part,1.086,z,.49);
      lamps(part,.89,1.09,3.39,-3.42);
    });
    function twoWheeler(motorcycle){
      return design(90,part=>{
        const paint=motorcycle?0xb82620:0x256cb0, r=motorcycle ? .31 : .25;
        for(const z of [-.61,.61]){
          part(black,0,r,z,.155,r,r,0,wheel);
          part(chrome,0,r,z,.16,r*.62,r*.62,0,wheel);
        }
        part(black,0,.745,-.23,.44,.14,.83);
        if(motorcycle){
          part(0x60666b,0,.5,0,.38,.43,.57);
          part(paint,0,.8,.15,.49,.41,.62,0,oval);
          part(paint,0,.66,-.48,.38,.2,.56,.16);
          part(chrome,0,.68,.55,.12,.77,.11,-.25);
          part(chrome,-.23,.39,-.4,.11,.12,.66,.18);
        }else{
          part(paint,0,.52,-.33,.54,.46,1.12,0,oval);
          part(black,0,.31,.13,.42,.09,.72);
          part(paint,0,.69,.49,.47,.72,.16,-.25);
        }
        part(black,0,1.05,.42,.74,.07,.08);
        part(0xfff3c7,0,1,.55,.24,.17,.13);
        part(red,0,.64,-.76,.23,.11,.05);
        part(motorcycle?0xf1e2cb:0xf2a52c,0,1.1,-.05,.4,.63,.3,motorcycle ? .3 : .16);
        part(black,0,1.55,.04,.36,.4,.4,0,oval);
        part(0x425565,0,1.57,.176,.335,.17,.156,0,oval);
        for(const s of [-1,1]){
          part(0x192b44,s*.232,.74,.016,.132,.17,.46,.37);
          part(0x192b44,s*.232,.529,.152,.138,.36,.16,.1);
          part(black,s*.23,.37,.2,.138,.1,.264);
          part(0x834929,s*.246,1.16,.222,.106,.49,.111,-1.09);
          part(black,s*.34,1.18,.44,.035,.22,.04);
          part(black,s*.34,1.29,.44,.133,.075,.051);
        }
      });
    }
    const scooter=twoWheeler(false), bike=twoWheeler(true);
    function vehicleSpec(n,edge){
      const roll=n%100, wide=edge.major&&edge.width>=5.6&&edge.laneWidth>=2.8;
      if(wide&&roll<5)return {vehicle:bus,halfLength:4.9,halfWidth:1.38,w:4.6,d:15};
      if(wide&&roll<10)return {vehicle:truck,halfLength:3.68,halfWidth:1.36,w:4.4,d:11};
      if(roll<37)return {vehicle:roll<23?bike:scooter,halfLength:1,halfWidth:.45,w:1.5,d:3};
      if(roll<55)return {vehicle:auto,halfLength:1.45,halfWidth:.95,w:2.7,d:4.3};
      return {vehicle:cars[(n>>>8)%cars.length],halfLength:2.3,halfWidth:1.1,w:3.6,d:7};
    }

    const outfits = [0x0b6588, 0xe5dad1, 0xc3193f, 0x04764b, 0xf8a50a, 0x522473];
    const torsos = outfits.map((tint, i) => design(100, part => {
      const skin = i % 2 ? 0x793615 : 0xb66230;
      part(tint, 0, 1.143, 0, .4, .62, .265);
      part(tint, 0, 1.37, 0, .46, .18, .29, 0, oval);
      part(skin, 0, 1.61, .143, .05, .063, .042);
      if (i===0 || i===4) {
        part(0x182536, 0, 1.652, .13, .21, .049, .032);
        part(0x182536, 0, 1.76, .03, .27, .08, .32, 0, oval);
      }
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
      part(0xa75c34, 0, -.601, .089, .104, .143, .117, 0, oval);
    });
    const leg = design(500, part => {
      part(0x192633, 0, -.205, 0, .163, .425, .19);
    });
    const shin = design(500, part => {
      part(0x141f2c, 0, -.18, 0, .143, .39, .16);
      part(black, 0, -.375, .05, .154, .118, .27);
      part(0xa1a29a, 0, -.428, .05, .155, .027, .27);
    });
    const distantPeople = outfits.slice(0,3).map(tint => design(290, part => {
      part(0x24201d, 0, .42, 0, .34, .82, .21);
      part(tint, 0, 1.14, 0, .47, .75, .29);
      part(black, 0, 1.63, 0, .235, .26, .22);
    }));
    box.dispose(); wheel.dispose(); oval.dispose();

    // One soft footprint per actor, aligned with the surface and shared across all designs.
    const ink = new Uint8Array(32 * 32 * 4);
    for (let i = 0; i < 1024; i++) {
      const x = (i % 32 - 15.5) / 16, z = (Math.floor(i / 32) - 15.5) / 16;
      // Rounded contact patch and a softer penumbra share one lookup.
      const distance=Math.hypot(Math.max(0,Math.abs(x)-.37),Math.max(0,Math.abs(z)-.46));
      ink[i * 4 + 1]=255*Math.max(0,1-distance/.5)**1.5;
    }
    const alphaMap = new T.DataTexture(ink, 32, 32, T.RGBAFormat);
    alphaMap.magFilter = alphaMap.minFilter = T.LinearFilter;
    alphaMap.needsUpdate = true;
    const shadows = new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0x080d15, transparent: true, opacity: .72,
        alphaMap, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 480);
    // Project the actor height into the road plane. Both patches share
    // the original draw, so additional traffic needs no new shadow passes.
    shadows.material.onBeforeCompile=shader=>{
      const varying='varying vec2 vCast;\n';
      shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec3 across=instanceMatrix[0].xyz, along=instanceMatrix[2].xyz;
        float depth=length(along);
        float height=depth<2.0?1.6:(depth>9.0?3.0:1.45);
        vec3 sunOffset=vec3(.54,0.,.26)*height;
        vCast=vec2(dot(sunOffset,across)/dot(across,across),
                   dot(sunOffset,along)/dot(along,along));
        transformed.xz=transformed.xz*(1.+abs(vCast))+vCast*.5;
      `);
      shader.fragmentShader=varying+shader.fragmentShader.replace('#include <alphamap_fragment>', `
        vec2 shift=vCast*vec2(1.,-1.);
        vec2 foot=(vUv-.5)*(1.+abs(shift))+.5+shift*.5;
        float contact=texture2D(alphaMap,foot).g;
        float projectedShade=texture2D(alphaMap,foot-shift*.72).g;
        diffuseColor.a*=max(contact*.87,projectedShade*.56);
      `);
    };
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
    const districts=new Map();
    let dirty=false;
    let period=peak?'peak':'off-peak', intensity=Number(peak);
    function configureLane(lane,road,major){
      const profile=root.TrafficFlow.laneProfile(road,peak,lane.sign,lane.index,period,intensity);
      lane.profile=profile;
      lane.speed=profile.speed;
      const gap=major?1000/profile.density:road.kind==='service'?135:55-15*intensity;
      lane.spacing=gap*(1+lane.variation*.22);
    }
    function setPeak(value,mode=value?'peak':'off-peak',amount=Number(value)){
      if(peak===value&&period===mode&&intensity===amount)return;
      peak=value;period=mode;intensity=amount;
      for(const {ends} of districts.values())for(const {first,last,road} of ends){
        for(const lane of first.lanes)if(!lane.foot){
          // Preserve the arrival phase at the entrance when speed and
          // spacing change, including each automatic rush-hour ramp step.
          const start=lane.sign>0?0:last.start+last.span;
          const progress=(lane.sign*lane.speed*time-start)/lane.spacing;
          configureLane(lane,road,first.major);
          lane.phase+=progress-(lane.sign*lane.speed*time-start)/lane.spacing;
        }
      }
      // Change targets, never replace a vehicle already waiting in a queue.
      for(const v of moving)v.cruise=v.lane.speed*(.88+(v.priority%17)/100);
    }
    function addTile(tileKey,roads,parking,cx0=0,cz0=0){
      const cells=new Set(),ends=[];
      districts.set(tileKey,{cells,ends,parking:cx0||cz0?parking.map(car=>({...car,x:car.x+cx0,z:car.z+cz0})):parking});
      dirty=true;
      let seed = 9242;
      const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      for (const source of roads) {
        const road={kind:source.kind,name:source.name,width:source.width,bridge:source.bridge,
          works:source.works,oneway:source.oneway,tileKey,
          points:source.points.map(([x,y,z])=>[x+cx0,y,z+cz0])};
        const kind = road.kind, width = road.width;
        const path = /^(path|pedestrian|footway|living_street|steps)$/.test(kind);
        const major = /^(primary|secondary|trunk|motorway|tertiary)/.test(kind);
        if (!path && !major && !/^(residential|unclassified|service|road)$/.test(kind)) continue;
        const walk = path || (!/^(motorway|trunk)/.test(kind) && width >= 4 && kind !== 'service');
        const oneWay = [true, 1, 'yes', '1', -1, '-1'].includes(road.oneway);
        const cable = road.bridge && road.name === 'Durgam Cheruvu Bridge';
        const totalLanes = major && width>=5.8 ? (width>=12 ? 4 : width>=8 && oneWay ? 3 : oneWay ? 1 : 2) : oneWay ? 1 : 2;
        const laneWidth = width/totalLanes;
        const lanes = [];
        for (const sign of [-1, 1]) {
          // Both mapped carriageways run with the outer sidewalk on their left.
          if (walk && (!cable || sign > 0)) lanes.push({ sign, foot: true,
            offset: sign>0 && road.works ? road.works.footOffset : sign * (path ? .32 : width / 2 + (cable ? .3 : .78)),
            curb: road.bridge ? .12 : 0,
            speed: 1.14 + random() * .35, spacing: (path ? 14 : major ? 21 : 45) + random() * 6, phase: random() });
          if (path || width < 2.8) continue;
          if (oneWay && sign !== (Number(road.oneway) === -1 ? -1 : 1)) continue;
          const count = oneWay ? totalLanes : totalLanes/2;
          for (let i = 0; i < count; i++) {
            const offset = oneWay ? ((i + .5) / count - .5) * width : (i + .5) * width / (count * 2);
            const lane={sign,foot:false,index:i,offset:road.works?sign*2.05-.75:sign*offset,
              variation:random(),phase:random()};
            configureLane(lane,road,major);
            lanes.push(lane);
          }
        }
        if (!lanes.length) continue;
        let distance = 0, previous = null, lastSpan = null, first = null;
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
            const edge = { x: x + ux * s, y: y + grade * s, z: z + uz * s, ux, uz, grade, cx, cz,
              span, start: distance + s, lanes, major, width, laneWidth, tileKey, road,
              from, to: previous.to, s, length, prev:lastSpan };
            if(lastSpan)lastSpan.next=edge;
            first??=edge;
            cells.add(id);
            lastSpan=edge;
            grid.get(id).push(edge);
          }
          distance += length;
        }
        if(first&&!path)ends.push({first,last:lastSpan,road});
      }
      // Mapped divided ways sometimes include the median in both widths.
      // Reserve the inside lane where opposing vehicle footprints would meet.
      for(const {first,road} of ends){
        const lanes=first.lanes;
        if(!first.major||!road.oneway||first.laneWidth===road.width)continue;
        const inner=lanes.find(l=>!l.foot&&l.offset*l.sign<0&&
          Math.abs(l.offset)>(road.width-first.laneWidth)/2-.01);
        if(!inner)continue;
        const sign=inner.sign;
        if(lanes.some(l=>!l.foot&&l.sign!==sign))continue;
        let conflict=false;
        for(let e=first;e&&!conflict;e=e.next){
          const px=e.cx+e.uz*inner.offset,pz=e.cz-e.ux*inner.offset;
          // Each span is at most 70 m. Search only cells within half a span
          // plus the width of a carriageway, including the opposite tangent.
          for(let i=Math.floor((px-48)/tile);i<=Math.floor((px+48)/tile)&&!conflict;i++)
          for(let j=Math.floor((pz-48)/tile);j<=Math.floor((pz+48)/tile)&&!conflict;j++){
            for(const other of grid.get(key(i,j))||[]){
              if(!other.major||other.road===road||other.tileKey!==tileKey||
                 ![true,1,'yes','1',-1,'-1'].includes(other.road.oneway))continue;
              const facing=Number(other.road.oneway)===-1?-1:1;
              if(sign*facing*(e.ux*other.ux+e.uz*other.uz)>-.94)continue;
              const dx=px-other.x,dz=pz-other.z,t=dx*other.ux+dz*other.uz;
              if(t<0||t>other.span||Math.abs(other.y+t*other.grade-e.y-e.grade*e.span/2)>1.5)continue;
              const across=facing*(dx*other.uz-dz*other.ux);
              if(Math.abs(across+(other.width-other.laneWidth)/2)<3){
                conflict=true;break;
              }
            }
          }
        }
        if(conflict)lanes.splice(lanes.indexOf(inner),1);
      }
      root.TrafficFlow.planNetwork(ends);
    }
    function removeTile(tileKey){
      const tile=districts.get(tileKey);
      if(!tile)return;
      for(const id of tile.cells){
        const keep=grid.get(id).filter(edge=>edge.tileKey!==tileKey);
        if(keep.length)grid.set(id,keep);
        else grid.delete(id);
      }
      moving=moving.filter(v=>v.edge.tileKey!==tileKey);
      districts.delete(tileKey);
      dirty=true;
    }
    if(roads.length||parked.length)addTile('local',roads,parked);
    let time = 0, lastX = Infinity, lastZ = Infinity, nearby = [];
    function draw(mesh, x, y, z, yaw, pitch, scale = 1, depth = scale) {
      if (mesh.count === mesh.instanceMatrix.count) return;
      transform.position.set(x, y, z);
      transform.rotation.set(pitch, yaw, 0, 'YXZ');
      transform.scale.set(scale, scale, depth);
      transform.updateMatrix();
      mesh.setMatrixAt(mesh.count++, transform.matrix);
    }
    let moving = [], initialized = false;
    // Cull only drawing. Offscreen vehicles still advance and reserve their lanes.
    const frustum=new T.Frustum(),matrix=new T.Matrix4(),sphere=new T.Sphere();
    function visible(x,y,z,radius){
      sphere.center.set(x,y,z).add(scene.position);
      sphere.radius=radius;
      return frustum.intersectsSphere(sphere);
    }
    function update(dt, x, z, camera) {
      if(dirty){
        const ends=Array.from(districts.values()).flatMap(tile=>tile.ends);
        root.linkTrafficEdges(ends);
        for(const {first,last} of ends)first.inForward=last.inReverse=false;
        for(const {first,last} of ends){
          for(const exit of [first.exitPrev,last.exitNext]){
            if(exit)exit.edge[exit.sign>0?'inForward':'inReverse']=true;
          }
        }
        nearby=[];
        dirty=false;
      }
      if(camera){
        matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        frustum.setFromProjectionMatrix(matrix);
      }
      if (!camera && !dt && x === lastX && z === lastZ) return;
      time += dt;
      if(Math.hypot(x-lastX,z-lastZ)>700)initialized=false;
      if (!nearby.length || Math.hypot(x - lastX, z - lastZ) > 24) {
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
      const limit=Math.round(175+50*intensity);
      let people = 0, vehicles = 0;
      const candidates = [], occupied = new Map();
      function blocked(v, self, following) {
        const ix=Math.floor(v.x/16), iz=Math.floor(v.z/16);
        for(let i=ix-1;i<=ix+1;i++) for(let j=iz-1;j<=iz+1;j++) {
          const list=occupied.get(key(i,j));
          if(!list)continue;
          for(const other of list) {
            if(other===self || Math.abs(v.y-other.y)>=2.5)continue;
            if(following && Math.cos(other.yaw-v.yaw)<.7)continue;
            if(vehiclesOverlap(v,other))return true;
          }
        }
        return false;
      }
      function reserve(v) {
        const id=key(Math.floor(v.x/16), Math.floor(v.z/16));
        if(!occupied.has(id))occupied.set(id,[]);
        occupied.get(id).push(v);
        return id;
      }
      for(const {parking} of districts.values())for(const car of parking) if((car.x-x)**2+(car.z-z)**2<370**2)
        reserve({...car,halfLength:2.35,halfWidth:1.15});
      moving=moving.filter(v=>{
        if((v.x-x)**2+(v.z-z)**2>360**2){
          v.lane.active.delete(v.id);
          return false;
        }
        v.cell=reserve(v);
        return true;
      });
      moving=moving.filter(v=>{
        if(!advanceVehicle(v,dt,blocked,time)){
          v.lane.active.delete(v.id);
          return false;
        }
        // Old cell references expire at the end of this frame.
        if(v.cell!==key(Math.floor(v.x/16),Math.floor(v.z/16)))reserve(v);
        return true;
      });
      vehicles=moving.length;
      for (const edge of nearby) {
        if ((edge.cx - x) ** 2 + (edge.cz - z) ** 2 > 395 ** 2) continue;
        for (const lane of edge.lanes) {
          const { sign, offset, spacing, foot } = lane;
          if (foot ? people >= 245 : vehicles >= limit) continue;
          const walkTime = foot ? time + .52*Math.sin(time*.42+lane.phase*17) : time;
          const cursor = lane.phase * spacing + sign * lane.speed * walkTime - edge.start;
          for (let id = Math.ceil(-cursor / spacing); id * spacing + cursor < edge.span; id++) {
            const t = id * spacing + cursor;
            const mix = (edge.s + t) / edge.length;
            const ax = edge.x + edge.ux * t + (edge.from.x + mix * (edge.to.x - edge.from.x)) * offset;
            const az = edge.z + edge.uz * t + (edge.from.z + mix * (edge.to.z - edge.from.z)) * offset;
            const r2 = (ax - x) ** 2 + (az - z) ** 2;
            if (r2 > (foot ? 240 ** 2 : 350 ** 2)) continue;
            const ay = edge.y + t * edge.grade + (foot ? lane.curb : 0) + .035;
            const yaw = Math.atan2(-sign*(edge.from.z+mix*(edge.to.z-edge.from.z)),
              sign*(edge.from.x+mix*(edge.to.x-edge.from.x)));
            const pitch = -Math.atan(edge.grade) * sign;
            const n = (Math.imul(id, 2654435761) + Math.floor(lane.phase * 4294967296)) >>> 0;
            if (!foot) {
              // Seed the first view, then admit traffic at the lane entrance
              // or at the edge of visibility. Never retry mid-queue spawns.
              const entering=sign>0 ? !edge.prev && !edge.inForward && t<lane.speed*dt : !edge.next && !edge.inReverse && edge.span-t<=lane.speed*dt;
              if(initialized && !entering && r2<325**2)continue;
              if(lane.active?.has(id))continue;
              const spec=vehicleSpec(n,edge);
              if(spec.halfWidth*2>edge.laneWidth)continue;
              const cruise=lane.speed*(.88+(n%17)/100);
              candidates.push({x:ax,y:ay,z:az,yaw,pitch,...spec,priority:n,
                edge,lane,id,t,cruise,speed:cruise});
              continue;
            }
            people++;
            if(camera&&!visible(ax,ay+1,az,2))continue;
            draw(shadows, ax, ay - .01, az, yaw, pitch, 1, 1.4);
            if (r2 > 130 ** 2) { draw(distantPeople[n % distantPeople.length], ax, ay, az, yaw, 0); continue; }
            const scale = .89 + (n % 14) / 100;
            const cycle = walkTime * lane.speed * 4.8 / scale + n % 17;
            const swing = Math.sin(cycle) * .39;
            const hip = ay + scale * (.842 - .34 * swing * swing);
            draw(torsos[n % torsos.length], ax, hip - .845 * scale, az, yaw, -.035, scale);
            for (const side of [-1, 1]) {
              const dx = Math.cos(yaw) * side * scale, dz = -Math.sin(yaw) * side * scale;
              const knee = .4 * scale * Math.sin(side*swing);
              const bend = .57 * Math.max(0,-side*Math.cos(cycle));
              draw(leg, ax + dx * .093, hip, az + dz * .093, yaw, side * swing, scale);
              draw(shin, ax + dx*.093 - Math.sin(yaw)*knee, hip-.4*scale*Math.cos(swing),
                az + dz*.093 - Math.cos(yaw)*knee, yaw, side*swing+bend, scale);
              draw(arm, ax + dx * .235, hip + .563 * scale, az + dz * .235, yaw, -side * swing * .8, scale);
            }
          }
        }
      }
      // Resolve intersecting lanes and overlapping mapped ways with stable priorities.
      // Use the full vehicle length, particularly for buses at junctions.
      initialized=true;
      candidates.sort((a,b)=>a.priority-b.priority);
      for(const v of candidates) {
        if(vehicles>=limit)break;
        if(blocked(v))continue;
        reserve(v);
        v.lane.active??=new Set();
        v.lane.active.add(v.id);
        moving.push(v);
        vehicles++;
      }
      for(const v of moving){
        if(camera&&!visible(v.x,v.y+1,v.z,v.d*.65+1))continue;
        draw(v.vehicle,v.x,v.y,v.z,v.yaw,v.pitch);
        draw(shadows,v.x,v.y-.01,v.z,v.yaw,v.pitch,v.w,v.d);
      }
      for(const {parking} of districts.values())for (const car of parking) {
        if ((car.x-x)**2+(car.z-z)**2 > 350**2) continue;
        if(camera&&!visible(car.x,car.y+1,car.z,5))continue;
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
    return { update, addTile, removeTile, setPeak, vehicles:()=>moving };
  }
  root.createStreetLife = createStreetLife;
})(typeof window !== 'undefined' ? window : globalThis);
