import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { applyGlobalImagePromptPolicy, NO_ENGLISH_IMAGE_RULE, promptRequestsEnglish } from '../server/imagePromptPolicy.js'

test('promptRequestsEnglish detects explicit English requests without false positives', () => {
  assert.equal(promptRequestsEnglish('研选家厨房痛点引入海报：油烟重、卫生间渗水、墙面起皮'), false)
  assert.equal(promptRequestsEnglish('3D 质感海报，保留 Logo 位置，不要加英文'), false)
  assert.equal(promptRequestsEnglish('请生成社区海报，严禁出现任何英文标签，no English'), false)
  assert.equal(promptRequestsEnglish('图文第2页：Page 2 痛点引入'), false)

  assert.equal(promptRequestsEnglish('做一张英文海报，主标题写 Summer Sale'), true)
  assert.equal(promptRequestsEnglish('给画面加上英文副标题：Better Living'), true)
  assert.equal(promptRequestsEnglish('设计一张中英双语海报'), true)
  assert.equal(promptRequestsEnglish('Create a minimal poster with English text'), true)
})

test('applyGlobalImagePromptPolicy injects no-English rule by default and skips it when English is requested', () => {
  const now = new Date('2026-12-17T01:30:00Z')
  const restricted = applyGlobalImagePromptPolicy('生成一张厨房翻新对比海报', { now })
  assert.ok(restricted.includes('2026年12月17日'))
  assert.ok(restricted.startsWith('日期上下文'))
  assert.ok(restricted.includes(NO_ENGLISH_IMAGE_RULE))
  assert.ok(restricted.endsWith(NO_ENGLISH_IMAGE_RULE))

  const explicit = applyGlobalImagePromptPolicy('做一张英文海报，写上 Happy New Year', { now })
  assert.ok(explicit.includes('2026年12月17日'))
  assert.equal(explicit.includes(NO_ENGLISH_IMAGE_RULE), false)

  // Long prompts stay within the 30,000-character upstream limit while keeping the trailing rule intact.
  const longPrompt = applyGlobalImagePromptPolicy('中'.repeat(35_000), { userPrompt: '画一张活动海报', now })
  assert.ok(longPrompt.length <= 30_000)
  assert.ok(longPrompt.endsWith(NO_ENGLISH_IMAGE_RULE))

  // Film images (includeDate: false) still get the no-English rule.
  const filmPrompt = applyGlobalImagePromptPolicy('社区花园清晨中景', { userPrompt: '清晨的社区故事', includeDate: false })
  assert.equal(filmPrompt.includes('日期上下文'), false)
  assert.ok(filmPrompt.includes(NO_ENGLISH_IMAGE_RULE))
})

test('/api/image applies the global no-English rule unless the user prompt requests English', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'image-no-english-'))
  const token = randomUUID()
  fs.writeFileSync(path.join(dir, 'auth.json'), JSON.stringify({
    users: [{ id: 'qa', email: 'qa@example.test', credits: 100, permanentCredits: 100 }],
    codes: [],
    sessions: [{ tokenHash: createHash('sha256').update(token).digest('hex'), userId: 'qa', expiresAt: Date.now() + 3600000 }],
  }))
  const pngBytes = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7Z0ioAAAAASUVORK5CYII=',
    'base64',
  )
  const sentPrompts = []
  const upstream = http.createServer(async (req, res) => {
    if (req.url === '/out.png') {
      res.setHeader('Content-Type', 'image/png')
      res.end(pngBytes)
      return
    }
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    sentPrompts.push(body.prompt)
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ id: randomUUID(), status: 'succeeded', results: [{ url: `http://127.0.0.1:${upstream.address().port}/out.png` }] }))
  })
  await new Promise((resolve) => upstream.listen(0, '127.0.0.1', resolve))
  const portProbe = http.createServer()
  await new Promise((resolve) => portProbe.listen(0, '127.0.0.1', resolve))
  const port = portProbe.address().port
  await new Promise((resolve) => portProbe.close(resolve))
  const remote = `http://127.0.0.1:${upstream.address().port}`
  const child = spawn(process.execPath, ['server/index.js'], {
    env: { ...process.env, PORT: String(port), DIEFA_DATA_DIR: dir, GRSAI_BASE_URL: remote, GRSAI_API_KEY: 'test', VIBBIT_OPENAPI_BASE_URL: remote, VIBBIT_OPENAPI_KEY: 'test' },
    stdio: 'ignore',
  })
  const call = async (url, body) => {
    const response = await fetch(`http://127.0.0.1:${port}${url}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    return { status: response.status, data: await response.json() }
  }
  try {
    let ready = false
    for (let i = 0; i < 100 && !ready; i++) {
      try { ready = (await call('/api/health')).status === 200 } catch { await new Promise((resolve) => setTimeout(resolve, 50)) }
    }
    assert.ok(ready)

    const defaultRes = await call('/api/image', { prompt: '厨房改造对比图，油烟重、渗水、墙面起皮', model: 'gpt-image-2.5' })
    assert.equal(defaultRes.status, 200)
    assert.ok(sentPrompts[0].includes(NO_ENGLISH_IMAGE_RULE))

    const englishRes = await call('/api/image', { prompt: '做一张英文海报，主标题写 Kitchen Refresh', model: 'gpt-image-2.5' })
    assert.equal(englishRes.status, 200)
    assert.equal(sentPrompts[1].includes(NO_ENGLISH_IMAGE_RULE), false)
  } finally {
    child.kill('SIGTERM')
    await new Promise((resolve) => child.once('exit', resolve))
    upstream.closeAllConnections?.()
    await new Promise((resolve) => upstream.close(resolve))
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
