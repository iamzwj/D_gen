import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'

test('video charges by model and refunds a confirmed failure once', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'video-credit-'))
  const token = randomUUID()
  fs.writeFileSync(path.join(dir, 'auth.json'), JSON.stringify({ users: [{ id: 'qa', email: 'qa@example.test', credits: 30, permanentCredits: 120 }], codes: [], sessions: [{ tokenHash: createHash('sha256').update(token).digest('hex'), userId: 'qa', expiresAt: Date.now() + 3600000 }] }))
  const upstream = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json')
    if (req.url.startsWith('/v1/api/result')) return res.end(JSON.stringify({ status: 'failed', error: 'test failure' }))
    if (req.url === '/tasks') return res.end(JSON.stringify({ code: 200, data: { task_id: randomUUID() } }))
    res.end(JSON.stringify({ id: randomUUID(), status: 'processing' }))
  })
  await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve))
  const portProbe = http.createServer(); await new Promise(resolve => portProbe.listen(0, '127.0.0.1', resolve)); const port = portProbe.address().port; await new Promise(resolve => portProbe.close(resolve))
  const remote = `http://127.0.0.1:${upstream.address().port}`
  const child = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT: String(port), DIEFA_DATA_DIR: dir, GRSAI_BASE_URL: remote, GRSAI_API_KEY: 'test', VIBBIT_OPENAPI_BASE_URL: remote, VIBBIT_OPENAPI_KEY: 'test' }, stdio: 'ignore' })
  const call = async (url, body) => { const response = await fetch(`http://127.0.0.1:${port}${url}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }); return { status: response.status, data: await response.json() } }
  try {
    let ready = false
    for (let i = 0; i < 100 && !ready; i++) { try { ready = (await call('/api/health')).status === 200 } catch { await new Promise(resolve => setTimeout(resolve, 50)) } }
    assert.ok(ready)
    const openingBalance = (await call('/api/auth/me')).data.user.credits
    let result = await call('/api/video/tasks', { model: 'minimax-h3', prompt: 'test', resolution: '768p', durationSeconds: 5, aspectRatio: 'landscape', referenceMode: 'text' })
    assert.equal(result.status, 202); assert.equal(result.data.user.credits, openingBalance - 15)
    const id = result.data.taskId
    await Promise.all([call(`/api/video/tasks/${id}`), call(`/api/video/tasks/${id}`)])
    assert.equal((await call('/api/auth/me')).data.user.credits, openingBalance)
    result = await call('/api/video/tasks', { model: 'doubao-seedance-2-0-fast-260128', prompt: 'test', resolution: '720p', durationSeconds: 6, aspectRatio: '16:9', referenceMode: 'text' })
    assert.equal(result.status, 202); assert.equal(result.data.user.credits, openingBalance - 12)
    result = await call('/api/video/tasks', { model: 'doubao-seedance-2-5-260628', prompt: 'test', resolution: '720p', durationSeconds: 5, aspectRatio: '16:9', referenceMode: 'text' })
    assert.equal(result.status, 402); assert.match(result.data.error, /150 分/); assert.equal((await call('/api/auth/me')).data.user.credits, openingBalance - 12)
    result = await call('/api/video/tasks', { model: 'doubao-seedance-2-5-260628', prompt: 'test', resolution: '720p', durationSeconds: 4, aspectRatio: '16:9', referenceMode: 'text' })
    assert.equal(result.status, 202)
    assert.equal(result.data.user.credits, openingBalance - 12 - 120)
  } finally { child.kill('SIGTERM'); await new Promise(resolve => child.once('exit', resolve)); upstream.closeAllConnections?.(); await new Promise(resolve => upstream.close(resolve)); fs.rmSync(dir, { recursive: true, force: true }) }
})

test('happywan submits reference and frames payloads, bills accurately, polls, and refunds failures once', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'happywan-video-'))
  const token = randomUUID()
  fs.writeFileSync(path.join(dir, 'auth.json'), JSON.stringify({ users: [{ id: 'qa', email: 'qa@example.test', credits: 500, permanentCredits: 500 }], codes: [], sessions: [{ tokenHash: createHash('sha256').update(token).digest('hex'), userId: 'qa', expiresAt: Date.now() + 3600000 }] }))
  const requests = []
  let pollMode = 'succeeded'
  const upstream = http.createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json')
    if (req.url.startsWith('/v1/api/result')) {
      if (pollMode === 'failed') return res.end(JSON.stringify({ status: 'failed', error: 'happywan test failure' }))
      return res.end(JSON.stringify({ status: 'succeeded', results: [{ url: 'https://cdn.example.test/happywan-out.mp4' }] }))
    }
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    requests.push(JSON.parse(Buffer.concat(chunks).toString('utf8')))
    res.end(JSON.stringify({ id: randomUUID(), status: 'processing' }))
  })
  await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve))
  const portProbe = http.createServer(); await new Promise(resolve => portProbe.listen(0, '127.0.0.1', resolve)); const port = portProbe.address().port; await new Promise(resolve => portProbe.close(resolve))
  const remote = `http://127.0.0.1:${upstream.address().port}`
  const child = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT: String(port), DIEFA_DATA_DIR: dir, GRSAI_BASE_URL: remote, GRSAI_API_KEY: 'test', VIBBIT_OPENAPI_BASE_URL: remote, VIBBIT_OPENAPI_KEY: 'test' }, stdio: 'ignore' })
  const call = async (url, body) => { const response = await fetch(`http://127.0.0.1:${port}${url}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }); return { status: response.status, data: await response.json() } }
  try {
    let ready = false
    for (let i = 0; i < 100 && !ready; i++) { try { ready = (await call('/api/health')).status === 200 } catch { await new Promise(resolve => setTimeout(resolve, 50)) } }
    assert.ok(ready)
    const openingBalance = (await call('/api/auth/me')).data.user.credits

    // Duration boundary checks (2-45s)
    assert.equal((await call('/api/video/tasks', { model: 'happywan', prompt: 'too short', resolution: '720p', durationSeconds: 1, aspectRatio: '16:9', referenceMode: 'reference' })).status, 400)
    assert.equal((await call('/api/video/tasks', { model: 'happywan', prompt: 'too long', resolution: '720p', durationSeconds: 46, aspectRatio: '16:9', referenceMode: 'reference' })).status, 400)

    // Reference mode: 4s @ 720p = 4 * 17 = 68 credits
    const refResult = await call('/api/video/tasks', {
      model: 'happywan', prompt: 'community IP stroll', resolution: '720p', durationSeconds: 4, aspectRatio: '16:9',
      referenceMode: 'reference', referenceImageUrls: ['https://cdn.example.test/ip.png'],
    })
    assert.equal(refResult.status, 202)
    assert.equal(refResult.data.user.credits, openingBalance - 68)
    assert.equal(requests[0].model, 'happywan')
    assert.equal(requests[0].aspectRatio, '16:9')
    assert.equal(requests[0].resolution, '720p')
    assert.equal(requests[0].duration, 4)
    assert.deepEqual(requests[0].images, ['https://cdn.example.test/ip.png'])
    assert.equal(requests[0].firstFrame, undefined)

    const polledOk = await call(`/api/video/tasks/${refResult.data.taskId}`)
    assert.equal(polledOk.status, 200)
    assert.equal(polledOk.data.status, 'COMPLETED')
    assert.equal(polledOk.data.videoUrl, 'https://cdn.example.test/happywan-out.mp4')

    // Frames mode: 2s @ 1080p = 2 * 34 = 68 credits; mutual exclusion with images/videos and adaptive omits aspectRatio
    pollMode = 'failed'
    const frameResult = await call('/api/video/tasks', {
      model: 'happywan', prompt: 'start to end', resolution: '1080p', durationSeconds: 2, aspectRatio: 'adaptive',
      referenceMode: 'frames', firstFrameImageUrl: 'https://cdn.example.test/first.png', lastFrameImageUrl: 'https://cdn.example.test/last.png',
    })
    assert.equal(frameResult.status, 202)
    assert.equal(frameResult.data.user.credits, openingBalance - 68 - 68)
    assert.equal(requests[1].firstFrame, 'https://cdn.example.test/first.png')
    assert.equal(requests[1].lastFrame, 'https://cdn.example.test/last.png')
    assert.equal(requests[1].aspectRatio, undefined)
    assert.equal(requests[1].images, undefined)
    assert.equal(requests[1].videos, undefined)

    // Confirmed failure refunds once even under concurrent polls
    await Promise.all([call(`/api/video/tasks/${frameResult.data.taskId}`), call(`/api/video/tasks/${frameResult.data.taskId}`)])
    assert.equal((await call('/api/auth/me')).data.user.credits, openingBalance - 68)
  } finally { child.kill('SIGTERM'); await new Promise(resolve => child.once('exit', resolve)); upstream.closeAllConnections?.(); await new Promise(resolve => upstream.close(resolve)); fs.rmSync(dir, { recursive: true, force: true }) }
})
