const test=require('node:test');
const assert=require('node:assert/strict');
const {paintCityShadows}=require('./city-shadows.js');

class TestPath {
  constructor(){this.rings=[];}
  moveTo(x,z){this.rings.push([[x,z]]);}
  lineTo(x,z){this.rings.at(-1).push([x,z]);}
  closePath(){}
}
global.Path2D=TestPath;
function context(){
  return {fills:[],strokes:[],save(){},restore(){},
    fill(p){this.fills.push({path:p,blur:this.shadowBlur||0});},
    stroke(p){this.strokes.push(p);}};
}
const square=[[0,0],[10,0],[10,10],[0,10]];
function signedArea(ring){
  return ring.reduce((s,[x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length];
    return s+x*v-z*u;
  },0)/2;
}
test('mapped footprints and their directional projections share one fill',()=>{
  const ctx=context();
  paintCityShadows(ctx,[{points:square,height:10},{points:square.slice().reverse(),height:20}],[],false,()=>0);
  assert.equal(ctx.fills.length,1);
  assert.equal(ctx.strokes.length,1);
  assert.ok(ctx.fills[0].blur>0);
  const rings=ctx.fills[0].path.rings;
  assert.ok(rings.some(r=>r.some(([x,z])=>Math.abs(x-5.4)<1e-6&&Math.abs(z-2.6)<1e-6)));
  assert.ok(rings.every(r=>signedArea(r)>=-1e-8));
  assert.equal(ctx.strokes[0].rings.length,2);
});
test('metro shadow follows the supplied deck elevations and terrain slope',()=>{
  const flat=context(),slope=context();
  const deck=[[{x:0,y:18,z:0,nx:0,nz:1},{x:20,y:22,z:0,nx:0,nz:1}]];
  paintCityShadows(flat,[],deck,true,()=>0);
  paintCityShadows(slope,[],deck,true,(x,z)=>x*.2);
  assert.equal(flat.fills[0].blur,0);
  const flatRing=flat.fills[0].path.rings[0],slopeRing=slope.fills[0].path.rings[0];
  assert.ok(Math.abs(Math.min(...flatRing.map(p=>p[0]))-18*.54)<1e-6);
  assert.ok(Math.min(...slopeRing.map(p=>p[0]))<Math.min(...flatRing.map(p=>p[0])));
  assert.equal(flat.fills[0].path.rings.length,1);
});
test('flyover shadows share the fill and exclude the Durgam cable bridge',()=>{
  const ctx=context(),points=[[0,8,0],[20,12,0]];
  paintCityShadows(ctx,[],[],true,()=>0,[
    {bridge:true,width:10,name:'Flyover',points},
    {bridge:true,width:10,name:'Durgam Cheruvu Bridge',points},
    {bridge:false,width:10,points},
    {bridge:true,width:10,points:[[0,8,0],[0,9,0]]}
  ]);
  assert.equal(ctx.fills.length,1);
  const rings=ctx.fills[0].path.rings;
  assert.equal(rings.length,1);
  assert.ok(rings[0].some(([x,z])=>Math.abs(x-8*.54)<1e-6&&Math.abs(z-(8*.26+6.65))<1e-6));
});
test('shadow samples come from the same grade-smoothed metro deck as clearance',()=>{
  const fs=require('node:fs'),vm=require('node:vm'),T=require('./vendor/three.min.js');
  const scope={};
  for(const file of ['district-trees.js','district-metro.js'])
    vm.runInNewContext(fs.readFileSync(require.resolve('./'+file),'utf8'),scope);
  const clear=scope.createMetro(T,new T.Scene(),[[[0,0],[100,0]]],()=>0,[
    {width:10,points:[[48,18,-10],[48,18,10]]}
  ]);
  const samples=clear.decks[0];
  assert.ok(samples[0].y>20); // The grade extends the road clearance along the approach.
  for(let i=1;i<samples.length;i++){
    const a=samples[i-1],b=samples[i];
    assert.ok(Math.abs(b.y-a.y)<=.035*Math.hypot(b.x-a.x,b.z-a.z)+1e-8);
  }
  const ctx=context();
  paintCityShadows(ctx,[],clear.decks,true,()=>0);
  assert.ok(Math.abs(ctx.fills[0].path.rings[0][0][0]-samples[0].x-samples[0].y*.54)<1e-6);
});
test('empty and invalid footprints are skipped',()=>{
  const ctx=context();
  paintCityShadows(ctx,[{points:[],height:5},{points:square,height:0}],[],true,()=>0);
  assert.equal(ctx.fills[0].path.rings.length,0);
  assert.equal(ctx.strokes[0].rings.length,0);
});
