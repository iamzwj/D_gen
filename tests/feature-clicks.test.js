import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {installFeatureClicks} from '../server/featureClicks.js'

test('authenticated generation counts persist across Beijing midnight and restart', t=>{
  const dataDir = mkdtempSync(join(tmpdir(),'feature-'))
  let time = Date.parse('2026-12-22T15:59:59Z')
  let post, get, result
  const requireAdmin=()=>{}, requireAuth=()=>{}
  const app = {
    post(path,guard,fn){assert.equal(guard,requireAuth);post=fn},
    get(path,guard,fn){assert.equal(guard,requireAdmin);get=fn}
  }
  const res = {sendStatus:n=>n,set(){return this},json(data){result=data}}
  const open=()=>installFeatureClicks(app,{dataDir,now:()=>time,requireAuth,requireAdmin})
  let db=open()
  t.after(()=>{db.close();rmSync(dataDir,{recursive:true})})
  assert.equal(post({body:{feature:'constructor'}},res),400)
  assert.equal(post({body:{feature:'batch',count:9}},res),204)
  db.close()
  time+=2000
  db=open()
  for(const feature of ['area','area','single'])post({body:{feature}},res)
  get({},res)
  assert.equal(result.dates.at(-1),'2026-12-23')
  assert.deepEqual(result.rows[0].values,[null,null,null,null,null,0,2])
  assert.deepEqual(result.rows.find(r=>r.label==='批量生图').values.slice(-2),[1,0])
  assert.equal(result.rows.reduce((n,r)=>n+r.total,0),4)
})
