import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import express from 'express'
import {installBatchDeletion} from '../server/deleteBatch.js'

test('batch deletion only removes owned terminal task assets and persists history', async t => {
  const assetsDir = fs.mkdtempSync(path.join(os.tmpdir(),'batch-delete-'))
  t.after(()=>fs.rmSync(assetsDir,{recursive:true,force:true}))
  const task = {id:'first',userId:'admin',status:'succeeded',slots:[]}
  const tasks = [task,{id:'second',userId:'other',status:'succeeded'}]
  const saved = path.join(assetsDir,'history.json')
  for (const name of ['first-0.png','first-0.thumb.webp','first-reference-0.jpg','first-0.before-logo.png','first-0.logo-old.png.thumb.webp','second-0.png','first2-0.png']) {
    fs.writeFileSync(path.join(assetsDir,name),'fixture')
  }
  const app = express()
  const requireAdmin = (req,res,next) => {
    if (!req.headers.authorization) return res.sendStatus(403)
    req.user = {id:'admin'}
    next()
  }
  installBatchDeletion(app,{requireAdmin,assetsDir,getTasks:()=>tasks,save:()=>fs.writeFileSync(saved,JSON.stringify(tasks))})
  const server = app.listen(0,'127.0.0.1')
  await new Promise(resolve=>server.once('listening',resolve))
  t.after(()=>server.close())
  const remove = async (id='first',headers={authorization:'test'}) => (await fetch(
    'http://127.0.0.1:'+server.address().port+'/api/waterfall/tasks/'+id+'/permanent',{method:'DELETE',headers}
  )).status
  assert.equal(await remove('first',{}),403)
  assert.equal(await remove('second'),404)
  task.surface='conversation'
  assert.equal(await remove(),404)
  task.surface='waterfall'
  task.status='running'
  assert.equal(await remove(),409)
  task.status='succeeded'
  task.slots=[{logoRepairStatus:'queued'}]
  assert.equal(await remove(),409)
  task.slots=[]
  assert.equal(fs.readdirSync(assetsDir).length,7)
  assert.equal(await remove(),200)
  assert.deepEqual(fs.readdirSync(assetsDir).sort(),['first2-0.png','history.json','second-0.png'])
  assert.deepEqual(JSON.parse(fs.readFileSync(saved)).map(x=>x.id),['second'])
  assert.equal(await remove(),404)
})
