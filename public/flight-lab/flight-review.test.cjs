const test=require('node:test');
const assert=require('node:assert/strict');
const {createFlightReview,formatDrillTime}=require('./flight-review.js');

test('best times persist separately by drill and any use of guidance',()=>{
  const data=new Map();
  const storage=()=>({getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)});
  const run=(kind,time,guided=false)=>{
    const review=createFlightReview(kind);
    if(guided)review.guide();
    return review.finish(time,storage);
  };
  assert.deepEqual(run('farm',60),{mode:'Solo',time:600,best:600,improved:false});
  assert.equal(run('farm',64).best,600);
  assert.equal(run('farm',55).improved,true);
  assert.equal(run('farm',55).improved,false);
  assert.equal(run('farm',70,true).best,700);
  assert.equal(run('rescue',80).best,800);
  assert.equal(run('farm',61).best,550);
  assert.equal(formatDrillTime(600),'1:00.0');
  assert.equal(formatDrillTime(91),'0:09.1');
});

test('unavailable and malformed records never prevent a review',()=>{
  const review=createFlightReview('rescue');
  review.guide();
  assert.deepEqual(review.finish(20,()=>{throw Error();}),{mode:'Guided',time:200,best:null,improved:false});
  assert.equal(review.finish(20,()=>({getItem:()=>'-7',setItem(){}})).best,200);
});
