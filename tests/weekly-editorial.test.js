import test from 'node:test'
import assert from 'node:assert/strict'
import { reviewWeeklyDraft } from '../server/weeklyReports.js'
import { reviseDecember18 } from '../server/weeklyReport20261218.js'
const draft = point => ({ sections: [{ items: [{title:'超时分镜镜头智能手动重试',points:[point]}] }] })
test('reject checklist headings even when AI would pass', async () => {
  for (const label of ['进入路径','可用条件','操作与规则变更','结果呈现']) {
    const review = await reviewWeeklyDraft(() => assert.fail(),draft('**'+label+'：**提交时'),{})
    assert.equal(review.passed,false)
  }
})
test('natural restrictions still require semantic review',async () => {
  let calls = 0
  await reviewWeeklyDraft(() => { calls++; return '{"passed":true,"issues":[]}' },draft('超过 30 分钟可以重试。'),{})
  assert.equal(calls,1)
})
test('preserve retry threshold, original link, other issues and later edits',()=>{
  const original = {...draft('进入路径：分镜'), id:'2026-12-18',shareId:'3a56a6ad-75f0-4315-a189-7309ead2c700',summary:'原摘要',html:'旧版'}
  const revised = reviseDecember18(original)
  assert.equal(revised.shareId,original.shareId)
  assert.match(revised.sections[0].items[0].points.join(''),/30 分钟/)
  assert.equal(revised.html,undefined)
  assert.equal(reviseDecember18(revised),revised)
  assert.equal(reviseDecember18({...original,id:'2026-12-11'}).html,'旧版')
})
