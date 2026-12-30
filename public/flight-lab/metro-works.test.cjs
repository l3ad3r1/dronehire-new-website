const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),T=require('./vendor/three.min.js');
const env=vm.createContext({document:{createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}});
for(const file of ['traffic-flow','traffic-links','street-life','metro-works']){
  vm.runInContext(fs.readFileSync(require.resolve('./'+file+'.js'),'utf8'),env);
}

function site(){
  const roads=require('./map/4_3.json').roads.map(([kind,width,oneway,bridge,name,points])=>
    ({kind,width,oneway,bridge,name,points:points.map(([x,z])=>[x,0,z])}));
  const scene=new T.Scene();
  env.createMetroWorks(T,scene,roads,()=>0);
  const blocks=[];
  for(const mesh of scene.children){
    for(let i=0;i<mesh.count;i++){
      const m=new T.Matrix4();mesh.getMatrixAt(i,m);
      const e=m.elements;
      blocks.push({x:e[12],z:e[14],yaw:Math.atan2(e[8],e[10]),
        halfLength:Math.hypot(e[8],e[10])/2,halfWidth:Math.hypot(e[0],e[2])/2});
    }
  }
  return {blocks,roads};
}

test('Darul Shifa barricades clear both mapped western entrances and their pavements',()=>{
  const {blocks,roads}=site();
  const side=roads.filter(r=>r.points.some(([x,,z])=>x===213.8&&z===-209.6||x===244&&z===-333)&&!r.works);
  assert.equal(side.length,2);
  assert.ok(blocks.length>200);
  for(const r of side){
    const [x,,z]=r.points.at(-2),[u,,v]=r.points.at(-1);
    const approach={x:(x+u)/2,z:(z+v)/2,yaw:Math.atan2(u-x,v-z),
      halfLength:Math.hypot(u-x,v-z)/2,halfWidth:r.width/2+1.3};
    assert.ok(blocks.every(b=>!env.vehiclesOverlap(b,approach)));
  }
});

test('walkers and both traffic streams pass the works without clipping the bend',()=>{
  const {blocks,roads}=site(),scene=new T.Scene();
  const road=roads.find(r=>r.works);
  const traffic=env.createStreetLife(T,scene,[road],[],true);
  const shadows=scene.children[0].children.find(m=>m.name==='Contact shadows');
  const seen=new Set();
  for(let frame=0;frame<500;frame++){
    traffic.update(.08,230,-304);
    const data=shadows.instanceMatrix.array;
    for(let j=0;j<shadows.count*16;j+=16){
      const x=data[j+12],z=data[j+14],yaw=Math.atan2(data[j+8],data[j+10]);
      const depth=Math.hypot(data[j+8],data[j+10]);
      const [halfLength,halfWidth]=depth<2?[.36,.34]:depth<4?[1,.45]:depth<5?[1.45,.95]:
        depth<8?[2.3,1.1]:depth<12?[3.68,1.36]:[4.9,1.38];
      if(z<-295&&z>-305)seen.add((depth<2?'foot':'vehicle')+Math.sign(Math.cos(yaw)));
      for(const b of blocks){
        if(Math.abs(x-b.x)>8||Math.abs(z-b.z)>8)continue;
        if(env.vehiclesOverlap(b,{x,z,yaw,halfLength,halfWidth})){
          assert.fail(JSON.stringify({frame,b,x,z,yaw,depth}));
        }
      }
    }
  }
  assert.equal(seen.size,4);
});
