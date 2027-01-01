/* Original training airframes. Dimensions are normalized to the shared pad and chase camera.
 * +Z is aft. The propeller hinges and inspection targets use the same units as mavic.js. */
function createFleetDrone(T,id){
  const race=id==='fpv', farm=id==='agri';
  if(!race&&!farm&&id!=='rescue')return createMavic(T);
  const model=new T.Group(), arms=[];
  model.scale.setScalar(.001);
  model.name=race?'FPV racer':farm?'Crop sprayer':'Search and rescue';
  const carbon=0x20242a, rubber=0x101418, steel=0x85939a, white=0xf3f2e9;
  const accent=race?0xebff22:farm?0x50b855:0xff5a12;
  const shell=new T.MeshPhongMaterial({vertexColors:true,shininess:32});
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
  const head=group(model,0,race?0:-25,race?-83:-69);
  const lens=(x,z,w,col,mat)=>add(head,tube,col,x,0,z,w,5,w,Math.PI/2,0,0,mat);
  add(head,round,carbon,0,0,0,race?40:62,36,39);
  lens(0,-16,30,steel);lens(0,-20,26,rubber);lens(0,-23,19,0x1e5879);
  add(head,round,0x90daff,-3,4,-26,6,3,1);
  let spray, lamps, sprayTime=0;
  const nozzles=[];
  if(race){
    // Twin carbon plates, exposed flight stack, strapped LiPo and diversity antennas.
    for(const y of [-16,12])body(carbon,0,y,0,57,5,167);
    for(const y of [-9,-2,5])body(0x345052,0,y,0,46,3,86);
    body(0x384256,0,29,5,47,30,118);
    for(const end of [-1,1]){
      body(accent,0,30,end*32,50,34,12);
      for(const s of [-1,1])cylinder(model,accent,s*23,0,end*60,7,32);
    }
    for(const s of [-1,1]){
      body(accent,s*23,0,-82,6,41,40,-.26);
      body(carbon,s*18,20,102,5,6,80,-.61,s*.47);
      add(model,round,accent,s*33,42,131,18,18,22);
      for(const end of [-1,1])cylinder(model,rubber,s*20,-40,end*51,13,44);
    }
    body(0xff263a,0,-1,84,38,7,4,0,0,0,lights);
  }else{
    for(const s of [-1,1]){
      body(carbon,s*47,-58,0,9,8,155);
      for(const end of [-1,1]){
        body(steel,s*40,-22,end*49,6,71,7,0,0,s*.22);
        body(accent,s*47,-58,end*61,10,8,13);
      }
    }
    body(carbon,0,6,0,89,24,142);
    add(model,round,farm?white:accent,0,20,0,110,46,177);
    body(carbon,0,33,38,51,19,64);
    for(let i=0;i<5;i++)body(steel,0,43,21+8*i,35,2,3);
    if(farm){
      // Baffled reservoir, filler cap and twin feed lines to the spray manifold.
      body(white,0,-21,5,66,46,93);
      for(const z of [-25,34])body(accent,0,-21,z,69,48,7);
      cylinder(model,carbon,0,41,-30,31,8);cylinder(model,accent,0,47,-30,29,6);
      body(steel,0,-33,82,213,5,5);
      for(const s of [-1,1]){
        body(0x258cbb,s*23,-32,65,5,5,40);
        for(const x of [59,100]){
          nozzles.push(s*x);
          cylinder(model,carbon,s*x,-37,82,11,13);
          cylinder(model,0xffba15,s*x,-46,82,15,5);
        }
      }
      // All four plumes share one point buffer, updated only when spraying.
      const geometry=new T.BufferGeometry();
      const positions=new T.BufferAttribute(new Float32Array(nozzles.length*80*3),3);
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
      body(white,0,40,-21,46,6,46);
      for(const yaw of [0,Math.PI/2])body(0x205883,0,44,-21,10,2,36,0,yaw);
      for(const s of [-1,1]){
        body(carbon,s*33,19,64,24,11,27);
        body(s<0?0xff2633:0x248aff,s*33,26,65,21,7,24,0,0,0,lights);
        lens(s*21,-14,17,steel);lens(s*21,-18,13,0xfff8c8,lamps);
      }
      body(accent,0,-22,9,60,35,73);
      for(const s of [-1,1])body(carbon,s*18,-22,9,7,37,76);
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
        82+Math.sin(i*2.3)*spread+age*age*42);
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
    const hinge=group(model,s*(race?23:42),end<0?11:-7,end*47);
    const dx=s*(race?103:112), dz=end*(race?78:91);
    const length=Math.hypot(dx,dz), yaw=Math.atan2(dx,dz);
    cylinder(hinge,accent,0,0,0,22,18);
    add(hinge,box,carbon,dx/2,0,dz/2,race?19:16,12,length,0,yaw);
    add(hinge,box,accent,dx*.76,0,dz*.76,20,14,21,0,yaw);
    cylinder(hinge,carbon,dx,0,dz,32,18);
    cylinder(hinge,0xd48042,dx,11,dz,26,6);
    cylinder(hinge,rubber,dx,18,dz,29,9);
    cylinder(hinge,steel,dx,24,dz,18,4);
    add(hinge,tube,end<0?0xff3730:0x23ff75,dx,-10,dz,25,5,25,0,0,0,lights);
    const hub=group(hinge,dx,28,dz), radius=race?99:112;
    const rest=Math.atan2(dz,-dx);
    hub.name='Propeller';hub.rotation.y=rest;
    cylinder(hub,rubber,0,0,0,12,10);
    add(hub,disc,carbon,0,0,0,radius,radius,1,-Math.PI/2,0,0,haze);
    const leaves=[];
    for(let i=0;i<(race?3:2);i++){
      const leaf=group(hub,0,i-1,0);leaves.push(leaf);
      add(leaf,box,race?0x72e9f4:carbon,radius*.48,0,0,radius*.91,2,14,.13,0,0,prop);
      add(leaf,box,accent,radius*.95,0,0,9,2,12,.13,0,0,prop);
    }
    const arm={name:(end<0?'Front':'Rear')+(s<0?' left':' right'),hinge,hub,extension:1,sign:s*end,
      setExtension(t){
        this.extension=T.MathUtils.clamp(t,0,1);
        if(this.extension<1){motors(false);hub.rotation.y=rest;}
        hinge.rotation.y=s*end*(end<0?2.01:1.78)*(1-this.extension);
      },
      setBlades(t){
        this.blades=T.MathUtils.clamp(t,0,1);
        if(this.blades<1)motors(false);
        leaves.forEach((leaf,i)=>leaf.rotation.y=(i-(leaves.length-1)/2)*T.MathUtils.lerp(.18,2*Math.PI/leaves.length,this.blades));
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
