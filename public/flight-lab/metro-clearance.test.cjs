const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(require.resolve('./district-trees.js'),'utf8'),ctx);
test('metro corridors exclude tree crowns along segments and ends',()=>{
  const clear=ctx.createMetroTreeClearance([[[0,0],[100,0]]]);
  assert.equal(clear(50,0,3),false);
  assert.equal(clear(50,7,5),false);
  assert.equal(clear(50,10,5),true);
  assert.equal(clear(103,0,2),false);
  assert.equal(clear(50,20,5),true);
});

test('wide elevated decks exclude the entire crown even outside the deck edge',()=>{
  const clear=ctx.createMetroTreeClearance([],[
    {bridge:true,width:12,points:[[0,8,0],[100,8,0]]},
    {bridge:false,width:8,points:[[0,0,80],[100,0,80]]}
  ]);
  assert.equal(clear(50,10,5),false);
  assert.equal(clear(50,15,5),true);
  assert.equal(clear(50,80,5),true);
});
