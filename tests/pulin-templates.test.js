import test from 'node:test'
import assert from 'node:assert/strict'
import {templates,reportFields,reportValues,validateReport,drawReport,templateKey} from '../src/pulinTemplates.js'

for (const template of Object.keys(templates)) {
  test(template+' uses only entered values and excludes example data',()=>{
    const values = Object.fromEntries(reportFields(template).map(([id])=>[id,'23']))
    values.amount='1,234,567.89'
    const draft={template,entries:{[template]:values}}
    validateReport(template,values)
    assert.ok(!reportFields(template).some(([id])=>id==='slogan'))
    values.slogan = '旧自定义副标题'
    const labels=[], edges=[], strokes=[]
    const ctx = new Proxy({
      measureText:()=>({width:840}),
      strokeText:s=>strokes.push(s),
      lineTo:(x,y)=>edges.push(y),
      fillText:s=>labels.push(s),
      createLinearGradient:()=>({addColorStop(){}})
    },{get:(o,k)=>o[k] || (()=>{})})
    drawReport(ctx,draft,{}, {}, {},[5,5,500,800])
    assert.ok(labels.includes('1,234,567.89+'))
    assert.ok(strokes.includes('1,234,567.89+'))
    assert.ok(!labels.includes(values.slogan))
    assert.deepEqual(edges.slice(1,3), {single:[330,436],store:[438,516],area:[427,491]}[template])
    assert.ok(!labels.some(x=>/张培雷|南方公元|西安/.test(x)))
    for(const [,label] of templates[template].metrics || []) assert.ok(labels.includes(label))
    for(const amount of ['','1,23','-5','3万元','12.333']) assert.throws(()=>validateReport(template,{...values,amount}))
    if(template==='store') assert.throws(()=>validateReport(template,{...values,rate:'101'}))
  })
}
test('legacy and new drafts keep separate data',()=>{
  assert.equal(templateKey({mode:'multiple'}),'area')
  const entries={store:{amount:'120'},single:{amount:'340'}}
  assert.equal(reportValues({entries,template:'store'}).amount,'120')
  assert.equal(reportValues({entries,template:'single'}).amount,'340')
  assert.equal(reportValues({entries,template:'area',performance:'560'}).amount,'560')
})

test('report opens the file input directly and keeps uniform creation separate', async () => {
  const {readFile} = await import('node:fs/promises')
  const source = await readFile(new URL('../src/PulinReport.jsx',import.meta.url),'utf8')
  const report = source.slice(source.indexOf('function PulinReportWorkspace('))
  assert.match(source,/if \(portraitOnly\) return <UniformWaterfallWorkspace/)
  assert.doesNotMatch(report,/生成着装照|选择着装照|pr-tabs|sourcePicker|activeTab/)
  assert.match(report,/reportFileRef\.current\?\.click\(\)/)
  assert.match(report,/const urls = await Promise\.all/)
})
