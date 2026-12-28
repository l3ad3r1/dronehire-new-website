const {test} = require('node:test');
const assert = require('node:assert/strict');
const {runInNewContext} = require('node:vm');
const {readFileSync} = require('node:fs');

function fixture() {
  const fields = {}, boxes = [{focus(){}},{}], flights=[];
  const dialog = {
    setAttribute(){}, addEventListener(){},
    querySelector(key){return fields[key]??={focus(){},add(){},setAttribute(){}};},
    querySelectorAll(){return boxes;},
    showModal(){this.open=true;},close(){this.open=false;}
  };
  const document = {createElement:()=>dialog,body:{append(){}}};
  const setup = runInNewContext(readFileSync(require.resolve('./preflight.js'),'utf8')+'\ncreatePreflight',
    {document,Option:class {}});
  const ui=setup({locations:['Lake','Bridge'],onLocation(){},onLaunch:i=>flights.push(i)});
  ui.open(0);
  function prepare(){
    fields['#pf-test'].onclick();
    fields['#pf-pin'].onclick();
    boxes.forEach(box=>{box.checked=true;box.onchange();});
  }
  return {fields,flights,prepare,ui,launch:fields['#pf-launch'],alt:fields['.pf-return select']};
}

test('launch is gated, the practice height must clear the roof and launch fires once',()=>{
  const {launch,prepare,alt,flights}=fixture();
  assert.equal(launch.disabled,true);
  prepare();
  for(const height of ['','30','40']){
    alt.value=height;alt.onchange();launch.onclick();
    assert.equal(launch.disabled,true);
    assert.equal(flights.length,0);
  }
  alt.value='60';alt.onchange();
  assert.equal(launch.disabled,false);
  launch.onclick();launch.onclick();
  assert.deepEqual(flights,[0]);
});

test('site changes, reset and reopening invalidate previous checks',()=>{
  const {fields,prepare,alt,ui,launch}=fixture();
  const site=fields['.pf-site select'];
  for(const action of [()=>{site.selectedIndex=1;site.onchange();},fields['#pf-reset'].onclick,()=>ui.open(0)]){
    prepare();alt.value='60';alt.onchange();
    assert.equal(launch.disabled,false);
    action();
    assert.equal(fields.progress.value,0);
    assert.equal(launch.disabled,true);
  }
});
