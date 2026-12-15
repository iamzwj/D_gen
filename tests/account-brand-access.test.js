import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import express from 'express'
import { installAuth } from '../server/auth.js'
import { installKnowledge } from '../server/knowledge/index.js'

test('account identity restricts brand knowledge, materials, and removes legacy test accounts', async (t) => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dgen-account-scope-'))
  t.after(() => fs.rmSync(dataDir, { recursive: true, force: true }))
  const departmentEmail = 'caoyh21@onewo.com'
  const yanxuanjiaEmail = 'lind01@onewo.com'
  const sampleCode = '246810'
  const legacyToken = 'legacy-test-session-token'
  fs.writeFileSync(path.join(dataDir, 'auth.json'), JSON.stringify({
    users: [{ id: 'legacy-pulin', email: 'pulin@onewo.com', credits: 30, creditLimit: 30 }],
    sessions: [{ tokenHash: createHash('sha256').update(legacyToken).digest('hex'), userId: 'legacy-pulin', expiresAt: Date.now() + 60_000 }],
    codes: [
      { email: departmentEmail, purpose: 'login', codeHash: createHash('sha256').update(sampleCode).digest('hex'), attempts: 0, expiresAt: Date.now() + 60_000 },
      { email: yanxuanjiaEmail, purpose: 'login', codeHash: createHash('sha256').update(sampleCode).digest('hex'), attempts: 0, expiresAt: Date.now() + 60_000 },
    ],
  }))
  const app = express()
  app.use(express.json())
  const auth = installAuth(app, { dataDir })
  const kb = installKnowledge(app, { dataDir, ...auth, backgroundProcessing: false, embed: async texts => texts.map(() => [1]) })
  app.use((error, _req, res, _next) => res.status(error.status || 500).json({ error: error.message }))
  const server = app.listen(0, '127.0.0.1')
  t.after(async () => { server.closeAllConnections?.(); server.close(); await kb.close() })
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}/api`

  function request(url, token, body) {
    return fetch(base + url, { method: body ? 'POST' : 'GET', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined })
  }
  async function login(email, code) {
    const response = await request('/auth/login', '', { email, code, acceptedDisclaimer: true })
    assert.equal(response.status, 200)
    return response.json()
  }

  // Legacy test accounts and fixed code 666666 must be rejected and purged
  assert.equal((await request('/auth/login', '', { email: 'yanxuanjia@onewo.com', code: '666666', acceptedDisclaimer: true })).status, 403)
  assert.equal((await request('/auth/login', '', { email: 'pulin@onewo.com', code: '666666', acceptedDisclaimer: true })).status, 403)
  assert.equal((await request('/auth/me', legacyToken)).status, 401)
  assert.equal((await request('/auth/login', '', { email: departmentEmail, code: sampleCode, acceptedDisclaimer: false })).status, 400)
  assert.equal((await request('/auth/login', '', { email: departmentEmail, code: '000000', acceptedDisclaimer: true })).status, 400)

  const yanxuanjia = await login(yanxuanjiaEmail, sampleCode)
  const marketing = await login(departmentEmail, sampleCode)
  assert.equal(yanxuanjia.user.identity, 'yanxuanjia')
  assert.equal(marketing.user.identity, 'marketing')
  assert.equal((await request('/knowledge/material-library')).status, 401)

  const knowledge = '/knowledge'
  const full = await (await request(knowledge + '/bootstrap', marketing.token)).json()
  const departmentLibrary = full.brands.find(brand => brand.name === '营销活动')
  assert.ok(departmentLibrary)

  const { brands } = await (await request(knowledge + '/bootstrap', yanxuanjia.token)).json()
  assert.deepEqual(new Set(brands.map(brand => brand.name)), new Set(['研选家', '营销活动']))
  const { user } = await (await request('/auth/me', yanxuanjia.token)).json()
  assert.equal(user.identity, 'yanxuanjia')
  const otherId = full.brands.find(brand => brand.name === '朴邻').id
  assert.equal((await request(knowledge + '/documents?brandId=' + otherId, yanxuanjia.token)).status, 403)
  assert.equal((await request(knowledge + '/search', yanxuanjia.token, { brandId: departmentLibrary.id, query: '跨年', mode: 'keyword' })).status, 200)
  const { assets } = await (await request(knowledge + '/material-library', yanxuanjia.token)).json()
  assert.ok(assets.length > 0 && assets.every(asset => asset.brand === '研选家'))
  const image = await request(knowledge + assets[0].file, yanxuanjia.token)
  assert.equal(image.status, 200)
  assert.ok((await image.arrayBuffer()).byteLength > 0)
  assert.equal((await request(knowledge + '/material-library/' + encodeURIComponent('朴邻-color'), yanxuanjia.token)).status, 404)
  const departmentImage = await request(knowledge + '/material-library/' + encodeURIComponent('朴邻-color'), marketing.token)
  assert.equal(departmentImage.status, 200)
  await departmentImage.arrayBuffer()

  const prepared = await kb.prepare(yanxuanjia.user, { activityContext: { identity: '朴邻', enabled: true }, messages: [{ role: 'user', content: '给独卫翻新做跨年引流，提高有效咨询' }] }, 'text')
  const { trace } = await (await request(knowledge + '/traces/' + prepared.id, yanxuanjia.token)).json()
  assert.deepEqual(new Set(trace.contextBrandIds), new Set([departmentLibrary.id, brands.find(b => b.name === '研选家').id]))
  assert.equal(trace.activity.identity, '研选家')
  assert.equal(trace.activity.enabled, true)
  assert.equal(prepared.prompt.includes('先定位客户卡在哪一步'), true)
  assert.match(prepared.prompt, /适配少.*筛选信息.*报价.*承接|勘查到报价率/)
  await assert.rejects(kb.prepare(yanxuanjia.user, { knowledge: { brandId: otherId } }, 'image'), { status: 403 })
})
