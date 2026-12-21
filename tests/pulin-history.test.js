import test from 'node:test'
import assert from 'node:assert/strict'
import {snapshot,previousReport,editReport} from '../src/pulinHistory.js'
for (const template of ['single','store','area']) {
  test(template+' retains original inputs across edits and retries',()=>{
    const values={amount:'1000000',label:'本月成交',rate:'15',team:'南区'}
    const photos=['a','b'].slice(0,template==='single'?1:2)
    const draft={template,entries:{[template]:values}}
    const item=snapshot(draft,photos,'user')
    values.amount='500'
    photos.length=0
    const next=editReport(item)
    assert.equal(next.entries[template].amount,'1000000')
    assert.equal(next.reportStatus,'idle')
    assert.equal(next.people.length,template==='single'?1:2)
    next.people.pop()
    next.entries[template].label='修改'
    assert.equal(item.values.label,'本月成交')
    assert.ok(item.people.length)
    assert.equal(next.report,'')
  })
}
test('read old report using generation fields without duplicating saved results',()=>{
  const draft={report:'png',people:['photo'],reportDraft:{template:'store',entries:{store:{amount:'100'}}}}
  const item=previousReport(draft,'a',null,'user')
  assert.equal(item.values.amount,'100')
  assert.deepEqual(item.people,['photo'])
  assert.equal(previousReport({...draft,resultInfo:item},'a',null,'user'),null)
})
