const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const T=require('./vendor/three.min.js');

test('FPV lenses follow the camera and reset on a new aircraft',()=>{
  const elements={fpv:{setAttribute(){}},lens:{},view:{focus(){}}};
  const document={getElementById:id=>elements[id],querySelector:()=>({})};
  const createFleetDrone=()=>({model:new T.Group(),power(){},motors(){}});
  const create=runInNewContext(readFileSync(require.resolve('./aircraft-view.js'),'utf8')+'\ncreateAircraftView',{document,createFleetDrone});
  const camera=create(T,{},document);
  for(const [id,medium,long] of [['mavic',70,166],['rescue',113,405]]){
    camera.select(id,id);
    assert.equal(elements.lens.hidden,true);
    camera.cycleLens();
    assert.equal(elements.lens.textContent,'24 mm');
    elements.lens.onclick();
    assert.equal(camera.zoom,medium/24);
    camera.cycleLens();
    assert.equal(camera.zoom,long/24);
    elements.fpv.onclick();
    assert.equal(camera.zoom,1);
    assert.equal(elements.lens.hidden,true);
    elements.fpv.onclick();
    assert.equal(camera.zoom,long/24);
    camera.cycleLens();
    assert.equal(camera.zoom,1);
  }
  for(const id of ['fpv','agri']){
    camera.select(id,id);
    camera.cycleLens();
    assert.equal(camera.firstPerson,id==='fpv');
    assert.equal(camera.zoom,1);
    assert.equal(elements.lens.hidden,true);
  }
});
