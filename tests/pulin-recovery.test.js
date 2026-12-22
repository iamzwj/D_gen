import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reportCandidates} from '../server/pulinRecovery.js'
import {checkMatches,teamDirection,samePanel} from '../src/pulinTeam.js'

for(const key of ['area','store']) test(key+' recovers only own, matching, unexpired team tasks',()=>{
  const task={id:'mine',createdAt:Date.now(),userId:'a',surface:'conversation',removeBackground:true,
    status:'succeeded',prompt:teamDirection(key,2),referenceImages:['one','two','BI'],slots:[{status:'succeeded',url:'result'}]}
  const tasks=[task,...[{userId:'b'},{surface:'waterfall'},{createdAt:0},{status:'running'},
    {prompt:teamDirection(key==='area'?'store':'area',2)},{referenceImages:['one','BI']},
    {slots:[]}].map(x=>({...task,...x}))]
  assert.deepEqual(reportCandidates(tasks,'a',key,2),[{id:'mine',references:['one','two']}])
  assert.deepEqual(reportCandidates(tasks,'a',key,8),[])
})
test('reference comparisons allow compression noise, never accept an empty or mismatched panel',()=>{
  assert.ok(samePanel([30,40,80],[31,39,81]))
  assert.ok(!samePanel([30,40,80],[60,89,99]))
  assert.ok(!samePanel([],[]))
})
test('uncertain matches identify the affected uploads, count failure cannot be confirmed',()=>{
  assert.throws(()=>checkMatches([[.2,.6],[.25,.7]],2),{positions:[1,2]})
  assert.throws(()=>checkMatches([[.2,.6]],2),e=>!e.positions)
})
