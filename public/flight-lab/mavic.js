/* Original Mavic 3 Pro study. Geometry is authored in millimetres, returned in metres.
 * Overall airframe proportions follow https://www.dji.com/mavic-3-pro/specs */
function createMavic(T) {
  const model = new T.Group(), head = new T.Group();
  model.name = 'Mavic 3 Pro';
  model.scale.setScalar(.001);
  head.name = 'Three-camera stabilizer';
  head.position.set(0,-22,-91);
  model.add(head);
  const graphite=0x494d51, grey=0x777b80, top=0x909498, black=0x181b1f;
  const rubber=0x272a2e, metal=0xa6abb0, glass=0x0a1522;
  const opaque=new T.MeshPhongMaterial({vertexColors:true,shininess:34,specular:0x252525});
  const lens=new T.MeshPhongMaterial({vertexColors:true,shininess:104,specular:0x999999});
  const led=new T.MeshBasicMaterial({vertexColors:true});
  const rotor=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,
    transparent:true,opacity:.54,depthWrite:false,shininess:20});
  const batches=new Map();
  const pose=new T.Object3D(), vertex=new T.Vector3(), normal=new T.Matrix3();
  const cube=new T.BoxGeometry(), drum=new T.CylinderGeometry(.5,.5,1,28);
  const oval=new T.SphereGeometry(.5,18,12);
  // Bake all static details into one indexed buffer per material and moving part.
  function add(group,geo,col,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0,mat=opaque) {
    const key=group.id+':'+mat.id;
    if(!batches.has(key)) batches.set(key,{group,mat,p:[],n:[],c:[],idx:[]});
    const {p,n,c,idx}=batches.get(key), first=p.length/3;
    const color=new T.Color(col).convertSRGBToLinear();
    pose.position.set(x,y,z); pose.scale.set(w,h,d);
    pose.rotation.set(rx,ry,rz,'YXZ'); pose.updateMatrix();
    normal.getNormalMatrix(pose.matrix);
    const a=geo.attributes;
    for(let i=0;i<a.position.count;i++){
      vertex.fromBufferAttribute(a.position,i).applyMatrix4(pose.matrix);
      p.push(vertex.x,vertex.y,vertex.z);
      vertex.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal);
      n.push(vertex.x,vertex.y,vertex.z);
      c.push(color.r,color.g,color.b);
      if(!geo.index)idx.push(first+i);
    }
    if(geo.index)for(const j of geo.index.array)idx.push(first+j);
  }

  // Rounded cross-sections along a contoured fuselage, or between arm joints.
  function shell(col,sections,group=model) {
    const p=[],idx=[],count=24;
    const bevel=v=>Math.sign(v)*Math.pow(Math.abs(v),.44);
    for(const [x,y,z,w,h] of sections) {
      const start=p.length/3;
      for(let i=0;i<count;i++) {
        const a=i*Math.PI*2/count;
        p.push(x+w*.5*bevel(Math.cos(a)),y+h*.5*bevel(Math.sin(a)),z);
        if(!start)continue;
        const j=start+i,k=start+(i+1)%count;
        idx.push(j-count,k-count,j,k-count,k,j);
      }
    }
    const end=p.length/3-count;
    for(let i=1;i<count-1;i++)idx.push(0,i+1,i,end,end+i,end+i+1);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setIndex(idx);geo.computeVertexNormals();
    add(group,geo,col,0,0,0);
    geo.dispose();
  }
  // Arm meshes use the same millimetre coordinates as the stationary body.
  // The translated inner group puts the rotating origin at the shoulder pin.
  const arms=[];
  for(const end of [-1,1])for(const s of [-1,1]){
    const front=end===-1, hinge=new T.Group(), body=new T.Group();
    const name=(front?'Front':'Rear')+(s<0?' left':' right');
    hinge.name=name+' hinge';
    hinge.position.set(s*(front?40:35),front?2:-21,front?-69:15);
    body.position.copy(hinge.position).negate();
    hinge.add(body);model.add(hinge);
    arms.push({name,hinge,body,extension:1,blades:1});
  }
  const box=(...args)=>add(model,cube,...args);
  const cyl=(...args)=>add(model,drum,...args);
  const disc=(col,x,y,z,r,h,m)=>cyl(col,x,y,z,r,h,r,0,0,0,m);
  shell(graphite,[[0,1,-103,57,17],[0,-6,-75,77,42],[0,-9,-42,78,53],
    [0,-7,39,76,49],[0,-4,92,68,39],[0,-3,102,57,31]]);
  shell(rubber,[[0,7,-110,50,10],[0,11,-78,84,14],[0,10,18,80,17],[0,9,98,67,13]]);
  shell(grey,[[0,15,-114,48,9],[0,19,-104,65,15],[0,21,-76,83,19],
    [0,22,-48,85,22],[0,22,24,79,23],[0,19,73,74,20],[0,15,96,67,15],[0,13,101,58,11]]);
  // Recessed detachable battery, power switch, charge indicators and rear ports.
  shell(black,[[0,28,-4,55,10],[0,26,37,64,16],[0,23,73,60,14],[0,18,98,55,11]]);
  shell(top,[[0,30,-2,53,7],[0,29,12,62,13],[0,26,42,62,16],[0,23,75,58,15],[0,19,97,54,11]]);
  shell(grey,[[0,-3,83,65,42],[0,-3,100,62,40],[0,-4,105,55,33]]);
  disc(graphite,0,33,43,15,2);disc(grey,0,34.2,43,12.6,1.2);
  disc(metal,0,34.95,43,6,.25);disc(grey,0,35.12,43,4.7,.16);
  box(metal,0,35.35,40.5,.7,.35,3);
  for(const x of [-9,-3,3,9]){
    box(graphite,x,32.7,57,4.6,.8,2.8);
    box(0x7dff92,x,33.2,57,3.55,.62,1.85,0,0,0,led);
  }
  box(rubber,0,-3,104.9,29,11,2);
  box(black,0,-3,106,21,2.4,1);
  box(graphite,0,8,105,20,1,1);
  for(let i=-6;i<=6;i++)box(black,i*3.55,-17,102.4,1.65,5,3);
  for(const s of [-1,1]){
    box(graphite,s*37.8,2,36,2.2,19,40,.04,s*.06);
    box(grey,s*39,2,36,1.5,16,36,.04,s*.06);
    for(let i=-4;i<=4;i++)box(graphite,s*39.8,2,36+i*3,1.5,11,1,.04,s*.06);
    // Wide-angle obstacle sensors at the shoulders, on the roof and aft.
    for(const end of [-1,1]){
      const x=s*(end<0?31:28),z=end*94;
      add(model,oval,graphite,x,17,z,26,24,35);
      cyl(black,x+s*2.6,17,z+end*13,20,6,20,Math.PI/2,s*end*.25);
      cyl(glass,x+s*3.6,17,z+end*16,14,3,14,Math.PI/2,s*end*.25,0,lens);
      add(model,oval,0x849db6,x+s*3,20,z+end*17.6,3,2,.8);
    }
    disc(graphite,s*25,31,-40,16,3);
    disc(glass,s*25,32.7,-40,11,1.2,lens);
    disc(black,s*20,-34,-27,13,4);
    for(let i=0;i<9;i++)box(black,s*38,-11,-47+i*4.5,3,16,2,.24);
    // Folding shoulders sit on different planes, as do the two pairs of motors.
    disc(graphite,s*40,2,-69,28,29);
    disc(grey,s*40,16.5,-69,25,2);
    disc(rubber,s*40,-13,-69,25,2);
    const front=arms[s<0?0:1].body, rear=arms[s<0?2:3].body;
    shell(grey,[[s*132,16,-163,14,11],[s*121,15,-147,25,14],
      [s*78,10,-103,26,19],[s*48,5,-72,30,22],[s*40,3,-60,17,16]],front);
    shell(graphite,[[s*126,10,-156,13,6],[s*104,5,-129,17,6],[s*51,-6,-75,26,8]],front);
    cyl(graphite,s*35,-21,15,23,19,23,0,0,Math.PI/2);
    shell(grey,[[s*37,-22,9,18,19],[s*53,-21,35,22,21],
      [s*98,-5,109,19,16],[s*128,1,154,19,15],[s*131,3,164,15,11]],rear);
    shell(graphite,[[s*40,-30,14,18,6],[s*74,-22,71,17,7],[s*130,-5,159,16,5]],rear);
    // Front antenna legs and rubber feet.
    const leg=(...args)=>add(front,cube,...args);
    leg(grey,s*132,-24,-152,8,72,13,-.15,0,s*.04);
    leg(rubber,s*133,-59,-147,9,5,15,-.15);
    for(const y of [-44,-49])leg(graphite,s*132,y,-152-y*.15,8.5,1.7,13.5,-.15);
    leg(graphite,s*132,-13,-159,5,12,2,-.15);
    leg(0xff4431,s*132,-46,-145,7,4,2,0,0,0,led);
    box(graphite,s*30,-40,30,11,37,16,-.25);
    box(rubber,s*30,-59,35,12,5,19);
  }

  // Articulated triple-lens camera, with separate anodised rings and glass.
  add(model,oval,black,0,-11,-82,66,27,47);
  shell(rubber,[[0,0,-23,46,42],[0,0,-18,54,48],[0,0,4,53,48],[0,0,19,40,36]],head);
  for(const [x,y,d] of [[-8,-7,27],[-10,12,14],[11,10,18]]){
    for(const [z,k,col] of [[-23,1,graphite],[-24,.89,metal],[-25,.8,black],[-26,.61,glass]]){
      add(head,drum,col,x,y,z,d*k,1.7,d*k,Math.PI/2,0,0,lens);
    }
    add(head,drum,0x142b40,x,y,-27,d*.47,.7,d*.47,Math.PI/2,0,0,lens);
    add(head,drum,0x060912,x,y,-27.4,d*.32,.55,d*.32,Math.PI/2,0,0,lens);
    add(head,oval,0x799bae,x-d*.11,y+d*.11,-27.9,d*.18,d*.09,.8,0,0,.32,lens);
  }

  // Print on the top shell, aligned to the very shallow rise of the panel.
  if(typeof document!=='undefined'){
    const label=document.createElement('canvas');
    label.width=256;label.height=128;
    const ctx=label.getContext('2d');
    ctx.fillStyle='#e2e3e4';ctx.textAlign='center';
    ctx.font='italic 1000 128px Arial, sans-serif';
    ctx.fillText('dji',128,97);
    const ink=new T.CanvasTexture(label);
    ink.encoding=T.sRGBEncoding;
    const decal=new T.Mesh(new T.PlaneGeometry(27,13.5),
      new T.MeshBasicMaterial({map:ink,transparent:true,depthWrite:false}));
    decal.position.set(0,33.47,-23);
    decal.rotation.x=-Math.PI/2-.007;
    model.add(decal);
  }
  const spinners=[];
  // Curved blades and a tapered swept sector rather than opaque propeller discs.
  const blur=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,
    transparent:true,opacity:.095,depthWrite:false});
  let powered=true, spinning=true;
  function motors(on){
    spinning=!!on && powered && arms.every(a=>a.extension===1 && a.blades===1);
    blur.visible=spinning;
    rotor.opacity=spinning ? .54 : 1;
    rotor.depthWrite=!spinning;
  }
  function power(on){
    powered=!!on;
    led.color.setScalar(powered?1:.025);
    if(!powered)motors(false);
  }
  for(const end of [-1,1])for(const s of [-1,1]){
    const arm=arms[spinners.length], {hinge,body}=arm;
    const disc=(col,x,y,z,r,h)=>add(body,drum,col,x,y,z,r,h,r);
    const box=(...args)=>add(body,cube,...args);
    const x=s*131,z=end*159.05,y=end<0?11.1:1;
    disc(grey,x,y,z,28.8,22);disc(graphite,x,y+11,z,28,3.5);
    disc(black,x,y+17,z,25,10);disc(metal,x,y+22,z,24,1);
    disc(rubber,x,y+24,z,22,4);disc(black,x,y+29,z,13,10);
    if(end===1)box(0x64ff81,x,y,z+14,11,4,2,0,0,0,led);
    // Narrow cooling apertures under the outrunner motor caps.
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      box(0x4f4035,x+12.4*Math.sin(a),y+17,z+12.4*Math.cos(a),2,5,.4,0,a);
    }
    const hub=new T.Group();
    hub.name='Propeller';
    hub.position.set(x,y+28,z);
    hub.rotation.y=s*.76+end*.4;
    model.add(hub);
    spinners.push([hub,s*end]);
    const blades=[];
    for(const side of [-1,1]){
      const leaf=new T.Group();
      leaf.name='Blade';
      leaf.position.y=side*.38;
      hub.add(leaf);blades.push(leaf);
      const wing=new T.Shape();
      wing.moveTo(4,-4);wing.quadraticCurveTo(35,-13,82,-8);
      wing.lineTo(116,-2);wing.lineTo(116,4);wing.lineTo(55,10);
      wing.quadraticCurveTo(36,13,4,4);wing.closePath();
      const blade=new T.ShapeGeometry(wing);
      add(leaf,blade,black,0,0,0,1,1,1,-Math.PI/2,0,0,rotor);
      blade.dispose();
      add(leaf,cube,0xff9225,117,0,0,5,1,6,0,0,0,rotor);
    }
    // Keep each rotor as a separate root under the airframe for independent
    // spin, hotspot projection and airframe-only dimension measurements.
    const localHub=hub.position.clone().sub(hinge.position);
    const restAngle=Math.atan2(localHub.z,-localHub.x);
    arm.hub=hub;
    arm.setExtension=t=>{
      arm.extension=T.MathUtils.clamp(t,0,1);
      if(arm.extension<1 && spinning)motors(false);
      hinge.rotation.y=s*end*(end<0?2.145:2.23)*(1-arm.extension);
      hub.position.copy(localHub).applyQuaternion(hinge.quaternion).add(hinge.position);
      if(!spinning)hub.rotation.y=restAngle+hinge.rotation.y;
    };
    arm.setBlades=t=>{
      arm.blades=T.MathUtils.clamp(t,0,1);
      if(arm.blades<1 && spinning)motors(false);
      const spread=T.MathUtils.lerp(.15,Math.PI/2,arm.blades);
      blades[0].rotation.y=-spread;
      blades[1].rotation.y=spread;
    };
    arm.setBlades(1);
    for(const radius of [0,Math.PI]){
      const arc=new T.RingGeometry(115,119,16,1,radius-.86,.86);
      add(hub,arc,0xff9c3a,0,.1,0,1,1,1,-Math.PI/2,0,0,blur);
      arc.dispose();
      const swept=new T.RingGeometry(12,119,24,1,radius-Math.PI*.45,Math.PI*.9);
      add(hub,swept,black,0,-.1,0,1,1,1,-Math.PI/2,0,0,blur);
      swept.dispose();
    }
  }
  for(const {group,mat,p,n,c,idx} of batches.values()){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
    geo.setIndex(idx);
    group.add(new T.Mesh(geo,mat));
  }
  cube.dispose();drum.dispose();oval.dispose();
  return {model,arms,power,motors,update(dt,pitch=0){
    head.rotation.x=T.MathUtils.clamp(pitch,-Math.PI/2,.55);
    if(spinning)for(const [hub,sign] of spinners)hub.rotation.y+=sign*dt*39;
  }};
}
