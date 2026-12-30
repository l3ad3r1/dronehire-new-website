const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),T=require('./vendor/three.min.js');
const env=vm.createContext({});
for(const file of ['street-life','metro-works']){
  vm.runInContext(fs.readFileSync(require.resolve('./'+file+'.js'),'utf8'),env);
}
test('IST traffic uses weekday morning and evening peak periods',()=>{
  for(const [utc,busy] of [['2026-12-28T04:00Z',true],['2026-12-28T13:30Z',true],
    ['2026-12-28T09:00Z',false],['2026-12-27T04:00Z',false]]){
    assert.equal(env.hyderabadPeakPeriod(Date.parse(utc)),busy);
  }
});
test('Darul Shifa works follow the mapped shoulder with four warning boards',()=>{
  const road=require('./map/4_3.json').roads.find(r=>r[4]==='Darul Shifa Road'&&r[5][0][0]===207.7);
  const mapped={name:road[4],width:road[1],points:road[5].map(([x,z])=>[x,0,z])};
  env.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};
  const scene=new T.Scene();
  const clear=env.createMetroWorks(T,scene,[mapped],()=>0);
  assert.ok(mapped.works);
  assert.equal(scene.children.length,3);
  const boards=scene.children[2];
  assert.equal(boards.count,4);
  for(let i=0;i<boards.count;i++){
    const m=new T.Matrix4();boards.getMatrixAt(i,m);
    assert.ok(clear(m.elements[12],m.elements[14])>2);
  }
  assert.equal(clear(0,0),-Infinity);
});
test('infill rectangles have supported heights, tile bounds and disjoint source cells',()=>{
  let total=0;
  for(let i=-1;i<=5;i++)for(let j=-1;j<=5;j++){
    const cells=new Set();
    for(const [x,z,w,d,h] of require('./map/'+i+'_'+j+'-infill.json')){
      assert.ok(h>=3&&h<=85&&Math.min(w,d)>=4&&(Math.min(w,d)>=8||Math.max(w,d)>=12));
      assert.ok(x>=-1250&&z>=-1250&&x+w<=1250&&z+d<=1250);
      for(let a=x;a<x+w;a+=4)for(let b=z;b<z+d;b+=4){
        const cell=a*4096+b;
        assert.ok(!cells.has(cell));cells.add(cell);
      }
      total++;
    }
  }
  assert.equal(total,40902);
});

test('Google polygons belong to one tile and preserve unknown heights',()=>{
  let count=0,estimated=0;
  for(let i=-1;i<=5;i++)for(let j=-1;j<=5;j++){
    for(const [kind,name,h,ring] of require('./map/'+i+'_'+j+'-google.json')){
      assert.equal(kind,'yes');
      assert.equal(name,'');
      assert.ok(ring.length>=3 && (h===0 || h>=3&&h<=85));
      for(const axis of [0,1]){
        const coords=ring.map(p=>p[axis]);
        const centre=(Math.min(...coords)+Math.max(...coords))/2;
        assert.ok(centre>=-1250 && centre<1250);
      }
      count++;
      if(h)estimated++;
    }
  }
  assert.equal(count,56180);
  assert.equal(estimated,10866);
});
