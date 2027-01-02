/* A compact, fictional earthquake response training site. Coordinates are metres. */
(function(root){
  'use strict';
  function createRescueScene(T,group,ground){
    let seed=89471,clock=0;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const box=new T.BoxGeometry(1,1,1), rock=new T.DodecahedronGeometry(1,0);
    const cylinder=new T.CylinderGeometry(1,1,1,8);
    const batches=new Map(), obstacles=[], movers=[], targets=[];
    const head=new T.SphereGeometry(1,10,8);
    const torso=new T.CylinderGeometry(1, .8, 1, 8);
    const dummy=new T.Object3D(), bounds=new T.Box3();
    const material=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.88,...extra});
    const mats={
      concrete:material(0x97948b),dark:material(0x575650),pale:material(0xb5a998),
      steel:material(0x704f3b),orange:material(0xec6828),white:material(0xe4dfce),
      rubber:material(0x25292b),glass:material(0x355762,{roughness:.3}),
      skin:material(0xa87552),navy:material(0x253343),
      amber:material(0xff9b32,{emissive:0xff790e,emissiveIntensity:2}),
      blue:material(0x397dff,{emissive:0x165dff,emissiveIntensity:2}),
      red:material(0xf44935,{emissive:0xff2413,emissiveIntensity:2})
    };
    function add(geometry,mat,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,solid=false){
      dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);
      dummy.updateMatrix();
      const key=geometry.uuid+mat.uuid;
      if(!batches.has(key))batches.set(key,{geometry,mat,matrices:[]});
      batches.get(key).matrices.push(dummy.matrix.clone());
      if(solid){
        if(!geometry.boundingBox)geometry.computeBoundingBox();
        bounds.copy(geometry.boundingBox).applyMatrix4(dummy.matrix);
        obstacles.push(bounds.clone());
      }
    }
    const B=(mat,x,y,z,a,b,c,rx=0,ry=0,rz=0,solid=false)=>add(box,mat,x,y,z,a,b,c,rx,ry,rz,solid);
    const C=(mat,x,y,z,a,b,c,rx=0,ry=0,rz=0)=>add(cylinder,mat,x,y,z,a,b,c,rx,ry,rz);
    // Two broken storeys, with tilted floor plates and exposed reinforcing bars.
    for(const [x,z,y,angle,w,d] of [[0,-32,2.4,.25,13,7],[-5,-36,4.4,-.33,9,6],[5,-34,1.1,-.42,7,5]]){
      const g=ground(x,z);
      B(mats.concrete,x,g+y,z,w,.72,d,angle,0,angle*.35,true);
      for(let i=0;i<5;i++){
        const px=x-w*.42+i*w*.21;
        B(mats.steel,px,g+y+.3,z+d*.5,.055,.055,1.3,angle,0,0);
      }
    }
    for(const [x,z,h,tilt] of [[-7,-34,3,.19],[-2,-38,5,-.2],[4,-37,3.5,.3],[7,-32,2,-.4]]){
      B(mats.dark,x,ground(x,z)+h*.5,z,.66,h,.7,0,0,tilt,true);
    }
    for(let i=0;i<100;i++){
      const x=(random()-.5)*27,z=-23-random()*22;
      const r=.12+random()**2*.85;
      add(rock,[mats.concrete,mats.dark,mats.pale][i%3],x,ground(x,z)+r*.32,z,
        r*(.8+random()),r*.7,r*(.7+random()),random(),random()*6,random(),r>.55);
    }
    // Spalled slab edges expose aggregate and bent reinforcement.
    for(const [x,z,y,w] of [[0,-32,2.4,13],[-5,-36,4.4,9],[5,-34,1.1,7]]){
      const g=ground(x,z);
      for(let i=0;i<12;i++){
        const px=x-w*.48+random()*w*.96;
        add(rock,mats.pale,px,g+y-.12+random()*.3,z+3.35,
          .13+random()*.3,.12+random()*.22,.18+random()*.22,random(),random()*6,0);
        if(i%3===0){
          B(mats.steel,px,g+y,z+3.8,.05,.05,1.15,.15,0,0);
          B(mats.steel,px,g+y-.18,z+4.32,.05,.48,.05,.5,0,0);
        }
      }
    }
    // Roadside incident vehicles, with compact roof beacons.
    const flashMaterials=[];
    for(const [x,z,rot] of [[-16,-15,.12],[17,-24,-.15],[-18,-38,.08]]){
      const g=ground(x,z);
      B(mats.rubber,x,g+.52,z,2.1,.48,4.9,0,rot,0,true);
      B(mats.orange,x,g+1.25,z,2.1,1.2,4.7,0,rot,0,true);
      B(mats.white,x,g+1.94,z-.9,1.98,.46,2.3,0,rot);
      B(mats.glass,x,g+1.65,z-2.36,1.65,.65,.06,0,rot);
      for(const side of [-1,1]){
        B(mats.glass,x+side*1.065,g+1.72,z-1.15,.035,.49,1.42,0,rot);
        B(mats.white,x+side*1.07,g+1.12,z,.035,.16,4.3,0,rot);
        B(mats.dark,x+side*1.08,g+1.42,z-.55,.06,.07,.27,0,rot);
      }
      B(mats.dark,x,g+.82,z-2.4,1.9,.22,.16,0,rot);
      for(const side of [-1,1])B(mats.white,x+side*.72,g+1.2,z-2.41,.37,.25,.07,0,rot);
      for(const side of [-1,1])for(const end of [-1.45,1.45])
        C(mats.rubber,x+side*1.02,g+.46,z+end,.43,.26,.43,0,0,Math.PI/2);
      for(const [side,base] of [[-.53,mats.red],[.53,mats.blue]]){
        const m=base.clone();
        B(m,x+side,g+2.22,z-.65,.55,.2,.4);
        flashMaterials.push({m,phase:side<0?0:Math.PI});
      }
    }
    // Portable amber work lamps and perimeter barriers leave the launch corridor open.
    const lampSites=[[-11,-24],[11,-27],[-11,-43],[12,-43]];
    for(const [x,z] of lampSites){
      const g=ground(x,z);
      B(mats.dark,x,g+1.3,z,.11,2.6,.11,0,0,0,true);
      B(mats.amber,x,g+2.65,z,.8,.45,.28);
      B(mats.dark,x,g+.08,z,.85,.16,.85);
    }
    // A single instanced ground glow gives the portable lamps a warm pool.
    const pixels=new Uint8Array(32*32*4);
    for(let v=0;v<32;v++)for(let u=0;u<32;u++){
      const i=(v*32+u)*4, r=Math.hypot((u-15.5)/15.5,(v-15.5)/15.5);
      pixels[i]=pixels[i+1]=pixels[i+2]=255;
      pixels[i+3]=Math.round(255*Math.max(0,1-r)**2);
    }
    const glowMap=new T.DataTexture(pixels,32,32,T.RGBAFormat);
    glowMap.needsUpdate=true;
    const glowMat=new T.MeshBasicMaterial({color:0xffa34a,map:glowMap,transparent:true,
      opacity:.52,blending:T.AdditiveBlending,depthWrite:false});
    const glows=new T.InstancedMesh(new T.PlaneGeometry(1,1),glowMat,lampSites.length);
    lampSites.forEach(([x,z],i)=>{
      dummy.position.set(x,ground(x,z)+.055,z);
      dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(10,10,1);dummy.updateMatrix();
      glows.setMatrixAt(i,dummy.matrix);
    });
    glows.instanceMatrix.needsUpdate=true;group.add(glows);
    const strobeGlows=[];
    for(const [color,side,phase] of [[0xff3020,-1,0],[0x267aff,1,Math.PI]]){
      const mat=new T.MeshBasicMaterial({color,map:glowMap,transparent:true,opacity:.2,
        blending:T.AdditiveBlending,depthWrite:false});
      const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,3);
      [[-16,-15],[17,-24],[-18,-38]].forEach(([x,z],i)=>{
        dummy.position.set(x+side*1.4,ground(x,z)+.06,z);
        dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(6,7,1);dummy.updateMatrix();
        mesh.setMatrixAt(i,dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate=true;group.add(mesh);strobeGlows.push({mat,phase});
    }
    for(const x of [-23,23])for(let z=-7;z>=-47;z-=5){
      const g=ground(x,z);
      B(mats.dark,x,g+.38,z,.12,.76,.12);
      B(mats.orange,x,g+.78,z,.16,.2,3.9,0,0,0,true);
      B(mats.white,x,g+.8,z,.18,.07,3.9);
    }
    for(let x=-21;x<=21;x+=4){
      const z=-49,g=ground(x,z);
      B(mats.orange,x,g+.56,z,3.2,.25,.15);
      B(mats.dark,x-1.4,g+.3,z,.12,.6,.2);
      B(mats.dark,x+1.4,g+.3,z,.12,.6,.2);
    }
    const confirmed=new T.MeshBasicMaterial({color:0x49ff88,transparent:true,opacity:.85,
      side:T.DoubleSide,depthWrite:false});
    const ring=new T.RingGeometry(.86,1.02,32);
    const signals=[];
    // Survivors wear helmets and reflective rescue vests and wave from clear spaces.
    function person(x,z,phase){
      const g=ground(x,z), person=new T.Group();
      obstacles.push(new T.Box3(new T.Vector3(x-.55,g,z-.3),new T.Vector3(x+.55,g+1.85,z+.3)));
      person.position.set(x,g,z);group.add(person);
      targets.push({x,y:g+1.12,z});
      const mesh=(geo,mat,px,py,pz,sx,sy,sz,parent=person)=>{
        const o=new T.Mesh(geo,mat);
        o.position.set(px,py,pz);o.scale.set(sx,sy,sz);parent.add(o);return o;
      };
      for(const side of [-1,1]){
        mesh(box,mats.navy,side*.13,.43,0,.18,.69,.22);
        mesh(box,mats.rubber,side*.13,.09,.055,.21,.18,.36);
      }
      mesh(torso,mats.orange,0,1.03,0,.32,.59,.21);
      mesh(box,mats.navy,0,1.02,.19,.035,.56,.025);
      mesh(box,mats.white,0,.87,.18,.48,.075,.035);
      for(const side of [-1,1])mesh(box,mats.white,side*.18,1.19,.17,.065,.29,.04);
      mesh(head,mats.skin,0,1.47,.015,.17,.21,.17);
      mesh(head,mats.orange,0,1.64,0,.23,.13,.23);
      mesh(torso,mats.orange,0,1.59,.025,.25,.045,.26);
      mesh(box,mats.orange,-.35,1.02,0,.16,.48,.18);
      mesh(head,mats.skin,-.35,.76,0,.095,.12,.095);
      const arm=new T.Group();arm.position.set(.32,1.23,0);person.add(arm);
      mesh(box,mats.orange,0,.25,0,.16,.53,.18,arm);
      mesh(head,mats.skin,0,.54,0,.095,.13,.095,arm);
      movers.push({arm,phase});
      const signal=new T.Group();person.add(signal);signal.visible=false;
      const groundRing=mesh(ring,confirmed,0,.07,0,1,1,1,signal);
      groundRing.rotation.x=-Math.PI/2;
      mesh(rock,confirmed,0,2.12,0,.15,.24,.15,signal);
      signals.push(signal);
    }
    person(-8,-20,0);person(8,-21,2);person(0,-43,4);
    for(const {geometry,mat,matrices} of batches.values()){
      const mesh=new T.InstancedMesh(geometry,mat,matrices.length);
      matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
      mesh.instanceMatrix.needsUpdate=true;
      group.add(mesh);
    }
    function update(dt){
      clock+=Math.max(0,dt);
      for(const {arm,phase} of movers)arm.rotation.z=-.55+Math.sin(clock*4+phase)*.58;
      for(const {m,phase} of flashMaterials)
        m.emissiveIntensity=.25+3.5*Math.pow(Math.max(0,Math.sin(clock*9+phase)),6);
      for(const {mat,phase} of strobeGlows)
        mat.opacity=.05+.42*Math.pow(Math.max(0,Math.sin(clock*9+phase)),6);
    }
    function clearance(x,z){
      let height=-Infinity;
      for(const b of obstacles)if(x>=b.min.x&&x<=b.max.x&&z>=b.min.z&&z<=b.max.z)
        height=Math.max(height,b.max.y);
      return height;
    }
    function setFound(index){
      if(!Number.isInteger(index)||!signals[index])return false;
      signals[index].visible=true;
      return true;
    }
    function resetFound(){for(const signal of signals)signal.visible=false;}
    update(0);
    return {update,clearance,targets,setFound,resetFound};
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={createRescueScene};
  else root.createRescueScene=createRescueScene;
})(typeof window!=='undefined'?window:globalThis);
