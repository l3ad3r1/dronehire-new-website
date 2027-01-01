/* Original training airframes. Dimensions are normalized to the shared pad and chase camera.
 * Shape references: https://www.dji.com/dji-fpv, https://ag.dji.com/t25 and https://enterprise.dji.com/matrice-30
 * +Z is aft. The propeller hinges and inspection targets use the same units as mavic.js. */
function createFleetDrone(T,id){
  const race=id==='fpv', farm=id==='agri';
  if(!race&&!farm&&id!=='rescue')return createMavic(T);
  const model=new T.Group(), arms=[];
  model.scale.setScalar(.001);
  model.name=race?'DJI FPV':farm?'DJI Agras T25':'DJI Matrice 30T';
  const carbon=0x20242a, rubber=0x101418, steel=0x85939a, white=0xf3f2e9;
  const accent=race?0x92da36:farm?0xdddcd2:0x878e95;
  const shell=new T.MeshPhongMaterial({vertexColors:true,shininess:32});
  const glass=new T.MeshPhongMaterial({vertexColors:true,shininess:115,specular:0xb9dded});
  const lights=new T.MeshBasicMaterial({vertexColors:true});
  const prop=new T.MeshPhongMaterial({vertexColors:true,transparent:true,opacity:.5,depthWrite:false});
  const haze=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.09,depthWrite:false,side:T.DoubleSide});
  const box=new T.BoxGeometry(), tube=new T.CylinderGeometry(.5,.5,1,16);
  const round=new T.SphereGeometry(.5,16,10), disc=new T.CircleGeometry(1,32);
  const group=(parent,x,y,z)=>{
    const part=new T.Group();
    parent.add(part);part.position.set(x,y,z);
    return part;
  };
  // Merge fixed details at each joint, keeping draw calls independent of rivet count.
  const batches=new Map(), pose=new T.Object3D();
  function add(parent,shape,color,x,y,z,w,h,d,rx=0,ry=0,rz=0,mat=shell){
    const key=parent.id+':'+mat.id;
    if(!batches.has(key))batches.set(key,{parent,mat,p:[],n:[],c:[],indices:[]});
    const {p,n,c,indices}=batches.get(key), start=p.length/3;
    pose.position.set(x,y,z);pose.rotation.set(rx,ry,rz,'YXZ');pose.scale.set(w,h,d);pose.updateMatrix();
    const geo=shape.clone().applyMatrix4(pose.matrix), rgb=new T.Color(color).convertSRGBToLinear();
    p.push(...geo.attributes.position.array);n.push(...geo.attributes.normal.array);
    for(let i=0;i<geo.attributes.position.count;i++)c.push(rgb.r,rgb.g,rgb.b);
    for(const j of geo.index.array)indices.push(start+j);
    geo.dispose();
  }
  const body=(...a)=>add(model,box,...a);
  const cylinder=(part,col,x,y,z,w,h)=>add(part,tube,col,x,y,z,w,h,w);
  const head=group(model,0,race?-4:farm?0:-32,race?-82:farm?-62:-74);
  const lens=(x,z,w,col,mat)=>add(head,tube,col,x,0,z,w,5,w,Math.PI/2,0,0,mat);
  add(head,round,carbon,0,0,0,race?49:farm?35:62,36,39);
  lens(0,-16,30,steel);lens(0,-20,26,rubber);lens(0,-23,19,0x1e5879,glass);
  add(head,round,0x173950,0,0,-25,16,16,5,0,0,0,glass);
  add(head,round,0x90daff,-3,4,-26,6,3,1);
  let spray, lamps, sprayTime=0;
  const nozzles=[];
  if(race){
    // Smoked canopy, lower battery cassette and forward binocular vision sensors.
    add(model,round,0x424950,0,2,0,115,87,197);
    add(model,round,rubber,0,19,-11,109,76,170);
    add(model,round,0x28333b,0,23,-10,105,73,166,0,0,0,glass);
    body(0x454b50,0,-25,35,69,54,127);
    body(rubber,0,-28,96,63,41,13);
    body(steel,0,-27,104,34,14,3);
    for(const x of [-10,-3,3,10])body(accent,x,-27,106,4,4,2,0,0,0,lights);
    for(const side of [-1,1]){
      body(carbon,side*29,-55,69,10,14,24);
      add(model,round,carbon,side*30,20,-76,31,32,33);
      add(model,tube,0x122333,side*30,20,-91,17,5,17,Math.PI/2,0,0,glass);
      // Seat the forward status strip in the canopy lip above the sensors.
      body(carbon,side*22,30,-70,15,8,19,-.36,side*.18);
      body(accent,side*22,33,-72,11,3,15,-.36,side*.18,0,lights);
      for(let i=0;i<6;i++)body(rubber,side*50,0,-18+i*7,9,18,3,.3);
      for(let i=0;i<6;i++)body(steel,side*52,8,-18+i*7,5,2,3,.3);
      body(carbon,side*38,-32,32,8,19,48);
      for(const z of [16,49])body(steel,side*42,-29,z,3,5,5);
    }
    body(carbon,0,26,-81,39,10,12);
    body(accent,0,26,-87,33,3,2,0,0,0,lights);
  }else{
    for(const side of [-1,1]){
      body(carbon,side*47,-58,0,9,8,155);
      for(const end of [-1,1]){
        body(carbon,side*40,-22,end*49,7,71,8,0,0,side*.22);
        body(rubber,side*47,-58,end*61,11,8,13);
      }
    }
    body(carbon,0,6,0,89,24,142);
    if(farm){
      // Moulded chemical hopper, stepped sump, filler neck and dorsal radar.
      body(white,0,20,14,78,63,92);
      add(model,round,white,0,47,14,78,28,91);
      add(model,round,white,0,-9,14,78,61,91);
      cylinder(model,carbon,0,60,35,34,8);
      cylinder(model,0xedae32,0,65,35,30,4);
      body(0x51575d,0,27,-51,66,28,39);
      cylinder(model,carbon,0,44,-50,38,11);
      cylinder(model,white,0,51,-50,37,4);
      for(const side of [-1,1]){
        body(steel,side*40,15,14,4,45,72);
        for(const z of [-15,43])body(carbon,side*41,20,z,5,44,5);
        body(0x3b484e,side*21,-22,50,19,27,22);
        // Recessed tank ribs and the supply line down to the pump.
        for(const z of [-5,9,23,37])body(0xc3c5bd,side*43,17,z,3,31,3);
        body(rubber,side*33,-15,43,6,30,6,0,0,side*.32);
        body(steel,side*29,-27,46,8,6,9);
        for(let i=0;i<4;i++)body(carbon,side*31,-24+i*5,52,3,2,13);
      }
      // Both centrifugal atomizers share a single particle draw.
      const geometry=new T.BufferGeometry();
      const positions=new T.BufferAttribute(new Float32Array(320*3),3);
      positions.setUsage(T.DynamicDrawUsage);
      geometry.setAttribute('position',positions);
      spray=new T.Points(geometry,new T.PointsMaterial({
        size:2.3,sizeAttenuation:false,color:0xb4eeff,transparent:true,opacity:.68,depthWrite:false
      }));
      spray.name='Water spray';
      spray.visible=false;
      spray.frustumCulled=false;
      model.add(spray);
    }else{
      lamps=new T.MeshBasicMaterial({vertexColors:true});
      lamps.color.setScalar(.045);
      // Dual removable batteries, nose sensors and a separate roof-mounted spotlight.
      body(accent,0,14,0,86,37,160);
      add(model,round,accent,0,16,-51,97,53,88);
      body(carbon,0,19,-85,66,20,12);
      for(const side of [-1,1]){
        const x=side*20;
        body(0x454b50,x,18,42,38,39,102);
        body(carbon,x,37,42,32,4,91);
        body(steel,x,39,72,22,4,10);
        for(let i=0;i<5;i++)body(0x697278,x,39,12+i*9,29,3,4);
        add(model,tube,rubber,x,19,-92,14,6,14,Math.PI/2);
        add(model,tube,0x324863,x,19,-96,10,2,10,Math.PI/2,0,0,glass);
        body(carbon,side*23,-8,-69,8,35,13);
      }
      add(head,box,carbon,0,0,0,65,37,32);
      for(const x of [-21,21]){
        lens(x,-18,17,steel);lens(x,-21,14,x<0?0x21192d:0x142b34,glass);
        add(head,round,0x89a9c0,x-2,2,-24,4,3,1);
      }
      body(carbon,0,46,-36,48,21,35);
      for(const x of [-11,11]){
        add(model,tube,steel,x,46,-54,18,6,18,Math.PI/2);
        add(model,tube,0xfff8c8,x,46,-58,14,3,14,Math.PI/2,0,0,lamps);
      }
    }
  }
  let powered=true, spinning=true;
  function payload(on){
    const enabled=!!on&&powered&&spinning;
    if(lamps)lamps.color.setScalar(enabled?1:.045);
    if(spray){
      spray.visible=enabled;
      if(!enabled)sprayTime=0;
    }
  }
  function sprayWater(dt){
    sprayTime+=dt*2.3;
    const points=spray.geometry.attributes.position;
    for(let i=0;i<points.count;i++){
      const phase=(sprayTime+i*.618034)%1;
      const age=phase>sprayTime?0:phase;
      const x=nozzles[i%nozzles.length];
      const spread=age*(12+i%47);
      points.setXYZ(i,x+Math.cos(i*2.3)*spread,-49-age*(120+180*age),
        138+Math.sin(i*2.3)*spread+age*age*42);
    }
    points.needsUpdate=true;
  }
  function motors(on){
    spinning=!!on&&powered&&arms.every(a=>a.extension===1&&a.blades===1);
    if(!spinning)payload(false);
    haze.visible=spinning;prop.opacity=spinning?.5:1;prop.depthWrite=!spinning;
  }
  function power(on){
    powered=!!on;lights.color.setScalar(powered?1:.035);
    if(!powered)motors(false);
  }
  for(const end of [-1,1])for(const s of [-1,1]){
    const hinge=group(model,s*(race?38:42),race?0:end<0?11:-7,end*47);
    const dx=s*(race?88:farm?98:112), dz=end*(race?78:91);
    const length=Math.hypot(dx,dz), yaw=Math.atan2(dx,dz);
    cylinder(hinge,race?carbon:accent,0,0,0,22,18);
    cylinder(hinge,steel,0,10,0,12,3);
    add(hinge,box,rubber,0,12,0,8,1,2);
    if(farm){
      add(hinge,tube,carbon,dx/2,0,dz/2,14,length,14,Math.PI/2,yaw);
      add(hinge,box,steel,dx*.24,0,dz*.24,18,17,17,0,yaw);
      if(end===1){
        nozzles.push(hinge.position.x+dx);
        add(hinge,tube,0x52626c,dx/2,-10,dz/2,4,length,4,Math.PI/2,yaw);
        cylinder(hinge,carbon,dx,-21,dz,13,30);
        cylinder(hinge,steel,dx,-34,dz,24,8);
        cylinder(hinge,rubber,dx,-39,dz,34,4);
        cylinder(hinge,0xe99825,dx,-41,dz,28,2);
      }
    }else{
      add(hinge,box,race?0x41494f:accent,dx/2,0,dz/2,22,16,length,0,yaw);
      add(hinge,box,race?accent:carbon,dx*.76,0,dz*.76,23,17,9,0,yaw);
      add(hinge,box,carbon,dx*.46,8,dz*.46,10,2,length*.48,0,yaw);
      for(const t of [.23,.68])cylinder(hinge,steel,dx*t,10,dz*t,6,3);
      if(race&&end<0){
        add(hinge,box,carbon,dx,-32,dz+4,11,54,15,-.16);
        add(hinge,box,rubber,dx,-59,dz+8,13,6,19);
        add(hinge,box,accent,dx,-42,dz-2,9,10,3,-.16,0,0,lights);
      }
    }
    cylinder(hinge,carbon,dx,0,dz,32,18);
    cylinder(hinge,0xd48042,dx,11,dz,26,6);
    cylinder(hinge,rubber,dx,18,dz,29,9);
    cylinder(hinge,steel,dx,24,dz,18,4);
    // Motor cooling slots and fasteners stay attached to the folding joint.
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      add(hinge,box,carbon,dx+Math.sin(a)*14,16,dz+Math.cos(a)*14,3,7,3,0,a);
    }
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2+Math.PI/4;
      cylinder(hinge,steel,dx+Math.sin(a)*10,23,dz+Math.cos(a)*10,4,3);
    }
    add(hinge,tube,end<0?0xff3730:0x23ff75,dx,-10,dz,25,5,25,0,0,0,lights);
    const hub=group(hinge,dx,28,dz), radius=race?99:farm?124:112;
    const rest=Math.atan2(dz,-dx);
    hub.name='Propeller';hub.rotation.y=rest;
    cylinder(hub,rubber,0,0,0,12,10);
    add(hub,disc,carbon,0,0,0,radius,radius,1,-Math.PI/2,0,0,haze);
    // Motion blur at the blade tips shares the translucent rotor batch.
    const rim=new T.RingGeometry(radius*.93,radius,32);
    add(hub,rim,steel,0,.2,0,1,1,1,-Math.PI/2,0,0,haze);
    rim.dispose();
    const leaves=[];
    for(let i=0;i<(race?3:2);i++){
      const leaf=group(hub,0,i-1,0);leaves.push(leaf);
      add(leaf,box,carbon,radius*.48,0,0,radius*.91,2,14,.13,0,0,prop);
      add(leaf,box,accent,radius*.95,0,0,9,2,12,.13,0,0,prop);
    }
    const arm={name:(end<0?'Front':'Rear')+(s<0?' left':' right'),hinge,hub,extension:1,sign:s*end,
      setExtension(t){
        if(race)return;
        this.extension=T.MathUtils.clamp(t,0,1);
        if(this.extension<1){motors(false);hub.rotation.y=rest;}
        hinge.rotation.y=s*end*(end<0?2.01:1.78)*(1-this.extension);
      },
      setBlades(t){
        this.blades=T.MathUtils.clamp(t,0,1);
        if(this.blades<1)motors(false);
        if(race){
          // Rigid arms take a whole quick-release propeller, not folding leaves.
          hub.visible=this.blades>0;
          hub.position.y=this.blades===0?28:28+22*(1-this.blades);
          leaves.forEach((leaf,i)=>leaf.rotation.y=i*2*Math.PI/3);
        }else{
          const spread=T.MathUtils.lerp(.18,Math.PI,this.blades);
          leaves.forEach((leaf,i)=>leaf.rotation.y=(i-.5)*spread);
        }
      }};
    arm.setBlades(1);arms.push(arm);
  }
  for(const {parent,mat,p,n,c,indices} of batches.values()){
    const geometry=new T.BufferGeometry();
    for(const [key,values] of [['position',p],['normal',n],['color',c]])
      geometry.setAttribute(key,new T.Float32BufferAttribute(values,3));
    geometry.setIndex(indices);parent.add(new T.Mesh(geometry,mat));
  }
  for(const shape of [box,tube,round,disc])shape.dispose();
  return {model,arms,power,motors,payload,update(dt,pitch=0){
    if(spray?.visible)sprayWater(dt);
    head.rotation.x=race?.28:T.MathUtils.clamp(pitch,-Math.PI/2,.55);
    if(spinning)for(const arm of arms)arm.hub.rotation.y+=arm.sign*dt*(race?68:farm?32:42);
  }};
}
