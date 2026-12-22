import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import JSZip from 'jszip'

test('download matches reviewed extension sources and has no file or cookie permissions',async()=>{
  const archive=await JSZip.loadAsync(fs.readFileSync('public/dgen-xhs-1.0.1.zip'))
  for(const file of ['manifest.json','bridge.js','worker.js','editor.js'])
    assert.equal(await archive.file(file).async('string'),fs.readFileSync('extensions/xhs/'+file,'utf8'))
  const manifest=JSON.parse(await archive.file('manifest.json').async('string'))
  assert.deepEqual(manifest.permissions,['storage','alarms'])
  assert.deepEqual(manifest.host_permissions,['https://17design.fun/*'])
})

test('only the new editor tab receives the draft, once, and no arbitrary URLs',async()=>{
  let receive
  const data={}
  const session={set:o=>Object.assign(data,o),get:()=>data,remove:k=>delete data[k]}
  const noop=()=>{}
  const chrome={runtime:{onMessage:{addListener:f=>{receive=f}}},storage:{session},
    tabs:{create:()=>({id:7}),update:noop,onRemoved:{addListener:noop}},
    alarms:{create:noop,clear:noop,onAlarm:{addListener:noop}}}
  vm.runInNewContext(fs.readFileSync('extensions/xhs/worker.js','utf8'),{chrome,URL})
  const send=(message,origin='https://17design.fun',id=1)=>new Promise(resolve=>receive(message,{frameId:0,origin,url:origin+'/publish/publish',tab:{id}},resolve))
  const note={title:'测试',body:'正文',images:['https://example.org/1.png']}
  assert.equal(await send({type:'open',note}),null)
  note.images=['/api/yanxuan-xhs/assets/room-ff023160-0d35-4a87-9cee-ccba2b10ea80-1.png']
  assert.equal(await send({type:'open',note},'https://example.org'),null)
  assert.ok((await send({type:'open',note})).ok)
  const target='https://creator.xiaohongshu.com'
  assert.equal(await send({type:'start'},target,8),null)
  assert.equal((await send({type:'start'},target,7)).title,note.title)
  assert.equal(await send({type:'start'},target,7),null)
  await send({type:'clear'},target,7)
  assert.deepEqual(data,{})
})
