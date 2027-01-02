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
    camera.advanceLens(2);
    camera.advanceLens(2);
    assert.equal(camera.zoom,medium/24);
    camera.cycleLens();
    camera.advanceLens(2);
    camera.advanceLens(2);
    assert.equal(camera.zoom,long/24);
    elements.fpv.onclick();
    assert.equal(camera.zoom,1);
    assert.equal(elements.lens.hidden,true);
    elements.fpv.onclick();
    assert.equal(camera.zoom,long/24);
    camera.cycleLens();
    camera.advanceLens(2);
    camera.advanceLens(2);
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

function setup(matchMedia){
  const elements={fpv:{setAttribute(){}},lens:{},view:{focus(){}}};
  const document={getElementById:id=>elements[id],querySelector:()=>({})};
  const createFleetDrone=()=>({model:new T.Group(),power(){},motors(){}});
  const create=runInNewContext(readFileSync(require.resolve('./aircraft-view.js'),'utf8')+'\ncreateAircraftView',{document,createFleetDrone,matchMedia});
  const camera=create(T,{},document);
  camera.select('mavic','Mavic');camera.cycleLens();
  return {camera,elements};
}

test('FPV zoom is monotonic and independent of frame rate during rapid cycling',()=>{
  const a=setup().camera,b=setup().camera;
  a.cycleLens();b.cycleLens();
  let previous=1;
  for(let i=0;i<12;i++){
    a.advanceLens(1/60);
    assert.ok(a.zoom>previous&&a.zoom<70/24);
    previous=a.zoom;
  }
  b.advanceLens(.2);
  assert.ok(Math.abs(a.zoom-b.zoom)<1e-10);
  a.cycleLens();a.advanceLens(.02);
  assert.ok(a.zoom>previous&&a.zoom<166/24);
  a.cycleLens();previous=a.zoom;a.advanceLens(.02);
  assert.ok(a.zoom<previous&&a.zoom>1);
});

test('camera changes snap to the selected lens and aircraft changes reset it',()=>{
  const {camera,elements}=setup();
  camera.cycleLens();camera.advanceLens(.03);
  elements.fpv.onclick();assert.equal(camera.zoom,1);
  elements.fpv.onclick();assert.equal(camera.zoom,70/24);
  camera.select('rescue','M30T');assert.equal(camera.zoom,1);
  camera.cycleLens();assert.equal(camera.zoom,1);
});

test('reduced motion applies lens changes immediately',()=>{
  const {camera}=setup(()=>({matches:true}));
  camera.cycleLens();assert.equal(camera.zoom,70/24);
  camera.cycleLens();assert.equal(camera.zoom,166/24);
});

test('chase and front views pass current flight dynamics to the rotor animation',()=>{
  const elements={fpv:{setAttribute(){}},lens:{},view:{focus(){}}};
  const document={getElementById:id=>elements[id],querySelector:()=>({})};
  const updates=[];
  const createFleetDrone=()=>({model:new T.Group(),power(){},motors(){},update(...args){updates.push(args);}});
  const create=runInNewContext(readFileSync(require.resolve('./aircraft-view.js'),'utf8')+'\ncreateAircraftView',{document,createFleetDrone});
  const renderer={domElement:{clientWidth:1080,clientHeight:700},clearDepth(){},render(){}};
  const camera=create(T,renderer,document);
  camera.select('agri','T25');
  const flight={pitch:.1,roll:0,vy:1,thrust:12};
  camera.draw(.02,1,0,.3,flight);
  camera.cycle();
  camera.draw(.01,2,0,.3,flight);
  assert.deepEqual(updates.map(args=>args[0]),[.02,.01]);
  for(const args of updates)assert.equal(args[2],flight);
});
