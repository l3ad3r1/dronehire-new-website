const test = require('node:test');
const assert = require('node:assert/strict');
const roofs = require('./extra-buildings.json');
const { areas, tracks } = require('./landscape.json');
const launches = [[585,830],[598,546],[135,728],[351,372],[-970,-75],[-420,-530],[257,-495],[692,-430],[-510,-1390],[-1032,-193],[13,232],[-934,-833]];
const campuses = new Set(['school','hospital','college','university']);

function inside([x,z], points) {
  let result = false;
  for (let i=0,j=points.length-1;i<points.length;j=i++) {
    const [a,b]=points[i], [c,d]=points[j];
    if ((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) result=!result;
  }
  return result;
}

function distance([x,z],[a,b],[c,d]) {
  const dx=c-a,dz=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-a-t*dx,z-b-t*dz);
}

test('supplemental roofs remain clear of mapped open areas and launch sites', () => {
  assert.ok(roofs.length > 1300);
  for (const [,,height,ring] of roofs) {
    assert.ok(height>=0 && ring.length>=3);
    const center=ring.reduce(([x,z],[a,b])=>[x+a/ring.length,z+b/ring.length],[0,0]);
    assert.ok(areas.every(([kind,points])=>campuses.has(kind)||!inside(center,points)));
    assert.ok(launches.every(([x,z])=>Math.hypot(center[0]-x,center[1]-z)>15));
    for (const track of tracks) for (let i=1;i<track.length;i++)
      assert.ok(distance(center,track[i-1],track[i])>7.5);
  }
});

test('outlying supplemental roofs have a single owner and tile-local metre coordinates', () => {
  const covered = new Set();
  for(let i=-1;i<=5;i++)for(let j=-1;j<=5;j++){
    if(i<=1 && j<=1)continue;
    const key=i+'_'+j;
    const rings=require('./map/'+key+'-roofs.json');
    if(rings.length)covered.add(key);
    for(const [,,height,points] of rings){
      assert.ok(height>=0 && points.length>=3);
      for(const axis of [0,1]){
        const values=points.map(p=>p[axis]);
        const midpoint=(Math.min(...values)+Math.max(...values))/2;
        assert.ok(midpoint>=-1250 && midpoint<1250,key);
      }
    }
  }
  assert.equal(covered.size,40);
});
