const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const T=require('./vendor/three.min.js');
const signs=require('./map/local-signs.json');

test('local shop names match exported points and use tagged scripts',()=>{
  let count=0;
  for(const [key,tile] of Object.entries(signs)){
    const {shops}=require('./map/'+key+'-details.json');
    for(const [index,local] of Object.entries(tile)){
      const primary=shops[index][2];
      if(local.te)assert.match(local.te,/[\u0c00-\u0c7f]/);
      if(local.ur)assert.match(local.ur,/[\u0600-\u06ff]/);
      assert.ok((local.te||local.ur)&&primary!==local.te&&primary!==local.ur);
      count++;
    }
  }
  assert.ok(count>200);
});

test('mapped multilingual signs share an atlas and mark the ground floor for storefront use',()=>{
  const labels=[];
  const paint=new Proxy({
    fillText(text){labels.push(text);},
    createLinearGradient(){return {addColorStop(){}};}
  },{get:(obj,key)=>obj[key]||(()=>{})});
  const ctx=vm.createContext({document:{createElement:()=>({getContext:()=>paint})}});
  vm.runInContext(fs.readFileSync(require.resolve('./storefronts.js'),'utf8'),ctx);
  const group=new T.Group();
  const building={points:[[-5,0],[5,0],[5,9],[-5,9]],height:12,base:0,kind:'yes',name:''};
  const roads=[{width:5,kind:'residential',points:[[0,0,-6]]}];
  const local=Object.values(signs).flatMap(Object.values).find(n=>n.te&&n.ur);
  const rendered=ctx.createStorefronts(T,group,[building],roads,[[0,0,'Shop','clothes',local]],()=>0);
  assert.equal(rendered.length,1);
  assert.equal(building.hasShop,true);
  assert.ok(labels.includes('Shop')&&labels.some(line=>line.includes(local.te)&&line.includes(local.ur)));
  assert.equal(group.children[0].children.length,1);
  const mesh=group.children[0].children[0];
  assert.ok(mesh.geometry.attributes.uv.array.every(n=>Number.isFinite(n)&&n>=0&&n<=1));
  assert.ok(mesh.material.map.image.height<2048);
});
