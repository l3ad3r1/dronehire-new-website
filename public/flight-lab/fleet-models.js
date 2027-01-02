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
  const shell=new T.MeshPhongMaterial({vertexColors:true,shininess:32});
  const glass=new T.MeshPhongMaterial({vertexColors:true,shininess:115,specular:0xb9dded});
  const lights=new T.MeshBasicMaterial({vertexColors:true});
  const prop=new T.MeshPhongMaterial({vertexColors:true,transparent:true,opacity:.5,depthWrite:false});
  const haze=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
  const box=new T.BoxGeometry(), tube=new T.CylinderGeometry(.5,.5,1,16);
  const round=new T.SphereGeometry(.5,16,10);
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
  // Closely spaced end sections roll the shoulders of moulded shells into flat faces.
  function loft(parent,color,sections,mat=shell){
    const points=[],indices=[],count=24;
    const curve=n=>Math.sign(n)*Math.pow(Math.abs(n),.57);
    sections.forEach(([z,y,w,h],i)=>{
      for(let j=0;j<count;j++){
        const a=j*2*Math.PI/count;
        points.push(w*curve(Math.cos(a)),y+h*curve(Math.sin(a)),z);
        if(i){
          const u=(i-1)*count+j,v=(i-1)*count+(j+1)%count;
          indices.push(u,v,u+count,v,v+count,u+count);
        }
      }
    });
    // Separate cap normals keep the end faces flat without creasing the sides.
    const start=points.length/3,end=start+count;
    points.push(...points.slice(0,count*3),...points.slice(-count*3));
    for(let j=1;j<count-1;j++)indices.push(start,start+j+1,start+j,end,end+j,end+j+1);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setIndex(indices);g.computeVertexNormals();
    add(parent,g,color,0,0,0,1,1,1,0,0,0,mat);
    g.dispose();
  }
  function strut(parent,color,a,b,diameter,tip=diameter){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a));
    const mid=new T.Vector3(...a).addScaledVector(v,.5);
    const shape=new T.CylinderGeometry(tip/2,diameter/2,v.length(),16);
    shape.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(model.up,v.normalize())));
    add(parent,shape,color,mid.x,mid.y,mid.z,1,1,1);
    shape.dispose();
  }
  const head=group(model,0,race?10:farm?-8:-28,race?-79:farm?-67:-72);
  function optic(parent,x,y,z,d,tint=0x231d2d){
    for(const [k,depth,color] of [[1,0,rubber],[.87,1,0x52565b],[.77,1.6,0x101216],[.58,2,tint]]){
      add(parent,tube,color,x,y,z-depth,d*k,2,d*k,Math.PI/2,0,0,k<.7?glass:shell);
    }
    add(parent,round,0x131d27,x,y,z-3,d*.45,d*.45,2,0,0,0,glass);
    add(parent,round,0x97b8cd,x-d*.09,y+d*.11,z-4,d*.07,d*.045,.4);
  }
  let spray, droplets, lamps, spotlight, sprayTime=0;
  const nozzles=[];
  if(race){
    // Narrow arched nose, smoked canopy and a lower battery that protrudes aft.
    const graphite=0x37393d;
    loft(model,graphite,[[-87,6,28,32],[-83,6,35,39],[-61,3,41,38],[-24,1,45,38],[23,2,43,37],[64,1,36,29],[85,-2,29,23],[89,-2,26,20]]);
    const canopy=new T.MeshPhongMaterial({vertexColors:true,shininess:65,specular:0x383f47});
    loft(model,0x26282d,[[-78,33,23,8],[-61,32,36,17],[-28,31,43,22],[0,30,44,23],[38,25,40,18],[72,20,30,10],[77,18,16,5]],canopy);
    body(rubber,0,1,89,37,17,2);
    for(let x=-15;x<=15;x+=5)body(0x4c4c51,x,1,90,2,15,2,-.09);
    for(const side of [-1,1])body(steel,side*21,-7,89,2,2,2);
    loft(model,0x303134,[[-34,-36,28,10],[-25,-36,33,18],[68,-36,33,22],[90,-35,31,21],[96,-35,27,17]]);
    body(rubber,0,-34,96,43,24,3);
    body(0x48494c,0,-32,98,37,17,2);
    for(const x of [-10,-3,3,10])body(0x72ec99,x,-32,99.5,4,2,1,0,0,0,lights);
    for(const side of [-1,1]){
      body(rubber,side*24,-57,67,10,10,26);
      strut(model,graphite,[side*27,10,-76],[side*35,10,-76],24);
      cylinder(model,carbon,side*35,-24,-60,16,24);
      optic(model,side*35,-24,-68,11);
      for(let i=0;i<6;i++)body(0x17191c,side*42,2,-13+i*7,5,19,3,.35);
      for(const y of [-13,29])optic(model,side*26,y,-86,4);
    }
    body(rubber,0,34,-83,29,10,10,-.25);
    for(let i=-3;i<=3;i++)body(0x606266,i*3.4,34,-88,1,8,1,-.25);
    body(rubber,0,8,-86,43,38,5);
    loft(head,0x212329,[[-17,0,14,12],[-15,0,18,15],[10,0,18,15],[15,0,12,10]]);
    for(const side of [-1,1])strut(head,steel,[side*16,0,0],[side*23,0,0],20,17);
    optic(head,0,0,-18,24);
    // Light guides embedded along the sides of the upper cover.
    for(const side of [-1,1])strut(model,0x85898d,[side*35,31,-53],[side*36,26,42],2);
  }else if(farm){
    const ivory=0xbec4c5;
    // Broad electronics tray over a stepped, translucent-looking central reservoir.
    loft(model,carbon,[[-66,10,26,10],[-57,10,40,13],[55,10,40,13],[64,10,30,11]]);
    loft(model,ivory,[[-76,19,25,12],[-73,20,33,15],[-54,21,39,17],[-19,24,37,17],[3,24,32,14]]);
    loft(model,0xbfc3bb,[[-19,10,23,32],[-10,12,31,41],[4,12,32,45],[51,14,31,44],[62,16,27,38],[65,16,22,32]]);
    // Tank saddle, drain connection and the aft hose down to the pump.
    body(0x737b7c,0,-9,65,28,14,3);
    strut(model,carbon,[0,-7,66],[0,-7,73],10);
    strut(model,0x414c50,[0,-7,73],[0,-35,66],6);
    strut(model,rubber,[0,-35,66],[0,-38,21],6);
    for(const y of [0,8,16,24,32])body(0xa4a9a6,0,y,65,14,1.2,1);
    cylinder(model,0x56575a,-8,60,40,25,7);
    cylinder(model,0x404348,-8,64,40,27,4);
    for(let i=0;i<14;i++){
      const a=i*Math.PI/7;
      body(0x727478,-8+13*Math.sin(a),64,40+13*Math.cos(a),2,4,2,0,a);
    }
    body(steel,0,42,-26,39,8,33);
    cylinder(model,rubber,0,49,-29,28,10);
    cylinder(model,white,0,55,-29,27,3);
    body(0x4a4f52,0,-5,-58,40,23,27);
    add(head,round,carbon,0,0,0,28,23,19);
    optic(head,0,0,-9,15);
    for(const side of [-1,1]){
      body(carbon,side*21,20,-76,18,9,3);
      optic(model,side*24,20,-78,7);
      optic(model,side*16,20,-78,6);
      // Splayed landing struts and cross-braced pump support.
      for(const end of [-1,1]){
        strut(model,carbon,[side*29,10,end*38],[side*46,-59,end*44],5.6);
        strut(model,rubber,[side*29,10,end*38],[side*32,-3,end*39],8);
        strut(model,rubber,[side*46,-59,end*44-6],[side*46,-59,end*44+6],7);
      }
      strut(model,carbon,[side*46,-59,-66],[side*46,-59,66],5);
      strut(model,carbon,[side*41,-39,-43],[side*41,-39,43],4);
      for(const z of [-6,13,33,52])body(0xc6c8c2,side*31,10,z,3,54,3);
      cylinder(model,carbon,side*23,-28,38,14,19);
      strut(model,0x526875,[side*23,-33,38],[side*32,-26,57],4);
      strut(model,carbon,[side*32,-26,57],[side*36,1,47],4);
    }
    for(const z of [-31,31])strut(model,carbon,[-41,-39,z],[41,-39,z],4);
    body(steel,0,-37,0,32,14,67);
    strut(model,0xb1b5b3,[0,-38,-25],[0,-38,25],21);
    // Two soft particle layers share a radial texture. Per-particle alpha fades
    // the mist in at the atomizer and out as droplets disperse.
    const pixels=new Uint8Array(32*32*4);
    for(let y=0;y<32;y++)for(let x=0;x<32;x++){
      const i=(y*32+x)*4, r=Math.hypot((x+.5)/16-1,(y+.5)/16-1);
      pixels[i]=pixels[i+1]=pixels[i+2]=255;
      pixels[i+3]=Math.round(255*Math.pow(Math.max(0,1-r*r),3));
    }
    const texture=new T.DataTexture(pixels,32,32,T.RGBAFormat);
    texture.magFilter=texture.minFilter=T.LinearFilter;texture.needsUpdate=true;
    function particleLayer(count,size,opacity,name){
      const geometry=new T.BufferGeometry();
      for(const [key,dimension] of [['position',3],['lifeAlpha',1]]){
        const attribute=new T.BufferAttribute(new Float32Array(count*dimension),dimension);
        attribute.setUsage(T.DynamicDrawUsage);geometry.setAttribute(key,attribute);
      }
      const material=new T.PointsMaterial({
        size,sizeAttenuation:true,map:texture,color:0xd5ebf1,transparent:true,opacity,depthWrite:false
      });
      material.onBeforeCompile=shader=>{
        shader.vertexShader='attribute float lifeAlpha; varying float vLifeAlpha;\n'+shader.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\n vLifeAlpha = lifeAlpha;');
        shader.fragmentShader='varying float vLifeAlpha;\n'+shader.fragmentShader
          .replace('#include <alphatest_fragment>','diffuseColor.a *= vLifeAlpha;\n #include <alphatest_fragment>');
      };
      const points=new T.Points(geometry,material);
      points.name=name;points.frustumCulled=false;
      return points;
    }
    spray=particleLayer(640,.085,.24,'Water spray');
    droplets=particleLayer(240,.014,.55,'Water droplets');
    spray.add(droplets);spray.visible=false;model.add(spray);
  }else{
    lamps=new T.MeshBasicMaterial({vertexColors:true});
    lamps.color.setScalar(.045);
    // Deep central chassis with a raised brow above the open gimbal bay.
    loft(model,0x414448,[[-72,12,31,18],[-55,4,40,34],[-12,0,42,40],
      [51,0,40,38],[88,3,35,30],[99,5,29,23]]);
    loft(model,0x53565a,[[-100,40,32,10],[-93,41,39,13],[-76,40,42,13],
      [-53,34,40,15],[-35,30,37,15]]);
    // Recess the rear sensors and cooling slots into the battery shoulder.
    body(0x24272a,0,14,99,49,13,3);
    const aft=group(model,0,14,101);
    aft.rotation.y=Math.PI;
    for(const x of [-17,17])optic(aft,x,0,0,10);
    for(let y=-11;y<=3;y+=3)body(0x26282c,0,y,99,32,1.6,2);
    for(const x of [-21,21])body(steel,x,-5,99,2,2,2);
    // Brow sensor bezels face forward, with small neutral glass reflections.
    for(const x of [-29,29])optic(model,x,41,-98,10,0x242832);
    optic(model,-8,42,-100,15,0x272732);
    body(carbon,10,42,-100,8,20,4);
    for(const y of [37,47])add(model,tube,rubber,10,y,-103,5,2,5,Math.PI/2);
    // Two removable TB30 packs sit flush on the rear deck.
    for(const s of [-1,1]){
      const pack=group(model,s*19,0,0);
      loft(pack,0x292c30,[[-5,37,16,8],[1,41,18,11],[70,40,18,11],[85,36,15,8]]);
      loft(pack,0x494d51,[[0,42,15,8],[6,44,16,10],[67,43,16,10],[79,39,14,8]]);
      for(let j=0;j<6;j++){
        body(0x575b5e,s*19,52-j*.12,12+j*9,26,2,3);
        body(0x303337,s*36,38,12+j*9,3,10,3);
      }
      body(carbon,s*19,51,73,25,5,10);
      body(steel,s*19,53,74,15,2,5);
      // Side panel seams, hinge bosses and battery latch recesses.
      body(0x303338,s*40,2,20,4,40,99);
      body(0x484b4f,s*42,4,20,3,33,89);
      for(const z of [-43,47]){
        body(carbon,s*42,-8,z,5,15,19);
        add(model,tube,steel,s*45,-8,z,6,3,6,0,0,Math.PI/2);
      }
      for(let j=0;j<5;j++)body(carbon,s*43,-7,2+j*7,2,10,3);
      // Short protected belly feet and gimbal cage rails.
      body(0x34373b,s*33,-30,-64,8,39,16,0,0,s*.12);
      body(carbon,s*30,-51,-64,9,13,19);
      body(rubber,s*30,-59,-64,10,5,21);
      body(carbon,s*28,-43,66,9,23,14);
      body(rubber,s*28,-55,66,11,5,17);
    }
    body(carbon,0,-54,-64,59,5,9);
    // Gimbal suspension, rectangular payload and recessed 2 x 2 optics.
    add(model,tube,carbon,0,-6,-71,22,19,22);
    add(model,tube,steel,0,-12,-71,17,4,17);
    add(head,box,0x303338,0,0,0,46,39,20);
    add(head,box,0x55595d,0,0,-10,43,36,4);
    add(head,box,carbon,0,0,-12,39,32,3);
    add(head,box,0x3b3d41,-10,9,-14,17,12,3);
    add(head,box,0x25242d,-10,9,-16,14,9,2,0,0,0,glass);
    optic(head,10,9,-14,8,0x30303a);
    optic(head,-9,-8,-14,13,0x302035);
    optic(head,10,-8,-14,10,0x272c31);
    for(const x of [-20,20])for(const y of [-16,16])
      add(head,tube,steel,x,y,-13,3,2,3,Math.PI/2);
    for(let i=0;i<9;i++)add(head,box,carbon,-17+i*4,-20,0,2,3,15);
    // Compact auxiliary searchlight on the dorsal mounting rail.
    body(carbon,0,48,-42,23,10,24);
    spotlight=group(model,0,59,-45);
    spotlight.name='Spotlight pitch pivot';
    add(spotlight,box,0x42464a,0,0,0,19,14,19);
    add(spotlight,tube,steel,0,0,-9,13,4,13,Math.PI/2);
    add(spotlight,tube,0xffeac2,0,0,-11,10,2,10,Math.PI/2,0,0,lamps);
  }
  let powered=true, spinning=true, rotorSpeed=0;
  function payload(on){
    const enabled=!!on&&powered&&spinning;
    if(lamps)lamps.color.setScalar(enabled?1:.045);
    if(spray){
      spray.visible=enabled;
      if(!enabled)sprayTime=0;
    }
  }
  function sprayWater(dt,flight){
    sprayTime+=Math.max(0,dt);
    const yaw=flight?.yaw||0, sn=Math.sin(yaw), cs=Math.cos(yaw);
    const vx=flight?.vx||0, vz=flight?.vz||0;
    const right=vx*cs+vz*sn, aft=-vx*sn+vz*cs;
    const pitch=flight?.pitch||0, roll=flight?.roll||0;
    const gx=-Math.sin(roll), gy=-Math.cos(pitch)*Math.cos(roll), gz=Math.sin(pitch);
    for(let layer=0;layer<2;layer++){
      const geometry=(layer?droplets:spray).geometry;
      const points=geometry.attributes.position, alpha=geometry.attributes.lifeAlpha;
      for(let i=0;i<points.count;i++){
        // Use a separate sequence for emission time so particles of the
        // same age fan out around the nozzle instead of forming a spiral.
        const seed=i*Math.SQRT2+layer*.37;
        const phase=(sprayTime*(layer?1.6:1.35)+seed)%1;
        const age=phase/(layer?1.6:1.35);
        const angle=i*2.39996+layer;
        const spread=(.22+.78*((i*37%101)/100))*age*430;
        // Air resistance leaves a wake behind a moving aircraft.
        const lag=1000*(age-.18*(1-Math.exp(-age/.18)));
        const fall=age*(1050+age*1150)*(.8+(i%19)/48);
        const x=nozzles[i%nozzles.length];
        points.setXYZ(i,x+Math.cos(angle)*spread+gx*fall-right*lag,
          -49+gy*fall,138+Math.sin(angle)*spread+gz*fall-aft*lag);
        alpha.setX(i,age>sprayTime?0:Math.min(1,age*35)*Math.pow(1-phase,1.35));
      }
      points.needsUpdate=true;alpha.needsUpdate=true;
    }
  }
  function motors(on){
    spinning=!!on&&powered&&arms.every(a=>a.extension===1&&a.blades===1);
    if(!spinning)payload(false);
    if(!powered||!arms.every(a=>a.extension===1&&a.blades===1)){
      rotorSpeed=0;haze.opacity=0;prop.opacity=1;prop.depthWrite=true;
    }
  }
  function power(on){
    powered=!!on;lights.color.setScalar(powered?1:.035);
    if(!powered)motors(false);
  }
  for(const end of [-1,1])for(const s of [-1,1]){
    const front=end<0, inverted=!race&&!farm&&!front;
    const hinge=group(model,s*(race?35:36),race?(front?-20:1):farm?(front?12:0):(front?-21:17),end*47);
    const dx=s*(race?97:farm?104:118), dz=end*(race?49:91);
    const length=Math.hypot(dx,dz), yaw=Math.atan2(dx,dz);
    if(race){
      const span=group(hinge,0,0,0);
      span.rotation.y=yaw;
      loft(span,0x393b3f,[[-8,0,12,9],[10,0,16,11],[length*.62,0,11,8],[length-3,0,13,9],[length+6,0,10,7]]);
      if(front){
        strut(hinge,0x34363b,[dx,0,dz],[dx,-39,dz+6],17,7);
        strut(hinge,rubber,[dx,-38,dz+6],[dx,-42,dz+6],8,6);
        add(hinge,box,0xe5ecf6,dx,-21,dz-3,3,27,2,-.24,0,0,lights);
      }
    }else{
      // Carbon tubes run between collars and individually hinged motor carriers.
      const diameter=farm?11:12;
      strut(hinge,0x303338,[0,0,0],[dx,0,dz],diameter);
      cylinder(hinge,carbon,0,0,0,23,22);
      cylinder(hinge,steel,0,12,0,13,2);
      add(hinge,box,rubber,0,13,0,8,1,2);
      for(const [a,b,d,col] of [[0,.2,20,carbon],[.18,.21,21,farm?0xf9c23d:0x63676b],[.83,1,17,carbon]]){
        strut(hinge,col,[dx*a,0,dz*a],[dx*b,0,dz*b],d);
      }
      if(farm&&!front){
        nozzles.push(hinge.position.x+dx);
        strut(hinge,0x52626c,[0,-9,0],[dx,-9,dz],3);
        cylinder(hinge,carbon,dx,-24,dz,9,37);
        cylinder(hinge,steel,dx,-38,dz,13,7);
        cylinder(hinge,rubber,dx,-43,dz,21,5);
        cylinder(hinge,0x898d8f,dx,-46,dz,18,2);
        strut(hinge,0x4b939c,[dx-6*s,-13,dz],[dx-6*s,-36,dz],3);
      }else if(!farm&&front){
        strut(hinge,carbon,[dx,0,dz],[dx,-38,dz],18,12);
        cylinder(hinge,rubber,dx,-39,dz,13,4);
      }
    }
    // Rear M30T props sit below the raised rear booms and antenna pods.
    const motor=group(hinge,dx,0,dz);
    if(inverted){
      motor.rotation.x=Math.PI;
      strut(hinge,0x404246,[dx,6,dz],[dx,29,dz],24,21);
      cylinder(hinge,carbon,dx,29,dz,21,2);
    }
    const bell=race?30:farm?21:24;
    add(motor,round,0x303236,0,0,0,bell+1,18,bell+1);
    cylinder(motor,rubber,0,6,0,bell,6);
    cylinder(motor,race?0xc3c5c7:0x46494d,0,12,0,bell,9);
    cylinder(motor,carbon,0,17,0,bell-2,3);
    cylinder(motor,steel,0,19,0,10,2);
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,r=bell*.34;
      add(motor,box,rubber,Math.sin(a)*r,18.5,Math.cos(a)*r,2,1,5,0,a);
    }
    add(motor,box,front?0xff463f:0x53df8e,0,5,end*(inverted?-1:1)*bell*.49,8,2,1,0,0,0,lights);
    const hub=group(motor,0,22,0), radius=race?91:farm?124:107;
    const rest=Math.atan2(inverted?-dz:dz,-dx);
    hub.name='Propeller';hub.rotation.y=rest;
    cylinder(hub,rubber,0,0,0,12,10);
    // Short tapered arcs trail each blade. Their gaps keep the rotor readable
    // at oblique angles without the flicker of a solid transparent disc.
    const count=race?3:2, direction=(inverted?-1:1)*s*end;
    for(let bladeIndex=0;bladeIndex<count;bladeIndex++){
      for(const [r,span,width] of [[.93,1.18,.025],[.72,.77,.018]]){
        const positions=[],normals=[],indices=[],steps=12;
        const startAngle=Math.PI/2+(bladeIndex-(count-1)/2)*2*Math.PI/count;
        for(let j=0;j<=steps;j++){
          const t=j/steps,a=startAngle-direction*span*t;
          const w=radius*width*Math.sin(Math.PI*t);
          for(const d of [-w,w]){
            const rad=radius*r+d;
            positions.push(Math.sin(a)*rad,.25,Math.cos(a)*rad);
            normals.push(0,1,0);
          }
          if(j){const k=j*2;indices.push(k-2,k-1,k,k-1,k+1,k);}
        }
        const arc=new T.BufferGeometry();
        arc.setAttribute('position',new T.Float32BufferAttribute(positions,3));
        arc.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
        arc.setIndex(indices);
        add(hub,arc,steel,0,0,0,1,1,1,0,0,0,haze);
        arc.dispose();
      }
    }
    const leaves=[];
    for(let i=0;i<(race?3:2);i++){
      const leaf=group(hub,0,i-1,0);leaves.push(leaf);
      // Taper the blade at the root and tip, with opposite pitch on paired rotors.
      const blade=group(leaf,0,0,0);
      blade.rotation.y=Math.PI/2;
      const r=radius;
      loft(blade,0x34363a,[[3,0,3,1],[r*.16,0,4,1.6],[r*.46,1,8,1.6],
        [r*.67,1,9,1.4],[r*.9,0,6,1],[r*.96,-.5,5,.9]],prop);
      loft(blade,race?0xe76051:0xbfb9a4,[[r*.955,-.5,5,.9],[r*.99,-1,4,.8],[r,-1,2,.6]],prop);
      blade.rotation.x=.035;
      blade.rotation.z=.18*s*end;
    }
    const arm={name:(end<0?'Front':'Rear')+(s<0?' left':' right'),hinge,hub,radius,axis:inverted?-1:1,extension:1,sign:s*end,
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
          hub.position.y=this.blades===0?22:22+22*(1-this.blades);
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
  for(const shape of [box,tube,round])shape.dispose();
  return {model,arms,power,motors,payload,update(dt,pitch=0,flight){
    if(spray?.visible)sprayWater(dt,flight);
    if(spotlight)spotlight.rotation.x=T.MathUtils.clamp(pitch,-Math.PI/2,.55);
    head.rotation.x=race?.28:T.MathUtils.clamp(pitch,-Math.PI/2,.55);
    // Exponential response gives the motors a smooth start and coast down.
    const thrust=Number.isFinite(flight?.thrust)?flight.thrust: .9*9.81;
    const target=spinning?T.MathUtils.clamp(Math.sqrt(Math.max(0,thrust)/(.9*9.81)),.35,1.45):0;
    const elapsed=Math.max(0,dt), response=spinning?5:8;
    const previous=rotorSpeed, decay=Math.exp(-response*elapsed);
    rotorSpeed=target+(previous-target)*decay;
    // Integrate the response over the frame to keep rotation stable across rates.
    const travel=target*elapsed+(previous-target)*(1-decay)/response;
    const blur=T.MathUtils.clamp((rotorSpeed-.12)/.7,0,1);
    haze.visible=blur>0;
    haze.opacity=.21*blur;
    prop.opacity=1-.58*blur;
    prop.depthWrite=blur<.1;
    const pitchRate=Number.isFinite(flight?.pitchRate)?flight.pitchRate:0;
    const rollRate=Number.isFinite(flight?.rollRate)?flight.rollRate:0;
    const yawRate=Number.isFinite(flight?.yawRate)?flight.yawRate:0;
    // Positive pitch raises the nose (-Z), positive roll lifts the right side (+X).
    for(const arm of arms){
      const {x,z}=arm.hinge.position;
      const correction=T.MathUtils.clamp(1-Math.sign(z)*pitchRate*.07+Math.sign(x)*rollRate*.07+arm.sign*yawRate*.045,.75,1.25);
      arm.hub.rotation.y+=arm.axis*arm.sign*travel*(race?68:farm?32:42)*correction;
    }
  }};
}
