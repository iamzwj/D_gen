import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import express from 'express'
import sharp from 'sharp'

const execFileAsync = promisify(execFile)
import {
  createMaiziDigitalHumanClient,
  installDigitalHuman,
} from '../server/digitalHuman.js'
import {
  DIGITAL_HUMAN_CLONE_CREDITS,
  DIGITAL_HUMAN_SPEECH_CREDITS,
  digitalHumanVideoCreditCost,
} from '../shared/modelCredits.js'

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function createSamplePortraitDataUrl() {
  const png = await sharp({
    create: { width: 120, height: 160, channels: 3, background: { r: 64, g: 120, b: 200 } },
  }).png().toBuffer()
  return `data:image/png;base64,${png.toString('base64')}`
}

function createFakeAudioDataUrl(label = 'fake-mp3-data') {
  return `data:audio/mpeg;base64,${Buffer.from(label).toString('base64')}`
}

async function startTestServer(options = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dgen-dh-test-'))
  const app = express()
  const creditsByUser = new Map([
    ['u1', 100],
    ['u2', 100],
    ['admin', 100],
  ])
  const emailByUser = new Map([
    ['u1', 'u1@onewo.com'],
    ['u2', 'u2@onewo.com'],
    ['admin', 'zhangwj159@onewo.com'],
  ])
  const requireAuth = (req, res, next) => {
    const auth = String(req.headers.authorization || '')
    const token = auth.replace(/^Bearer\s+/i, '').trim()
    if (!token || !creditsByUser.has(token)) {
      return res.status(401).json({ error: '请先登录' })
    }
    req.user = { id: token, email: emailByUser.get(token) }
    return next()
  }
  const spendCredits = (userId, amount, receipt = {}) => {
    const current = creditsByUser.get(userId) || 0
    if (current < amount) {
      const err = new Error(`积分不足，本次需要 ${amount} 分`)
      err.status = 402
      throw err
    }
    creditsByUser.set(userId, current - amount)
    receipt.amount = amount
    return { id: userId, credits: creditsByUser.get(userId) }
  }
  const refundCredits = (userId, amount) => {
    const current = creditsByUser.get(userId) || 0
    creditsByUser.set(userId, current + amount)
    return { id: userId, credits: creditsByUser.get(userId) }
  }

  installDigitalHuman(app, {
    dataDir,
    requireAuth,
    spendCredits,
    refundCredits,
    ...options,
  })
  app.use((err, _req, res, _next) => {
    res.status(Number(err?.status) || 500).json({ error: err?.message || 'error' })
  })

  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  return {
    baseUrl,
    creditsByUser,
    dataDir,
    async close() {
      await new Promise((resolve) => server.close(resolve))
      fs.rmSync(dataDir, { recursive: true, force: true })
    },
  }
}

test('Maizi client uploads voice, clones voice, synthesizes speech, and submits lipsync', async () => {
  const calls = []
  const fakeFetch = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', body: init.body })
    if (url.endsWith('/v1/audio/files')) {
      return jsonResponse({ file_id: 'file-uuid-1' })
    }
    if (url.endsWith('/v1/audio/voices/clone')) {
      return jsonResponse({ id: 'clone-task-1', status: 'pending' }, 202)
    }
    if (url.endsWith('/v1/tasks/clone-task-1')) {
      return jsonResponse({ id: 'clone-task-1', status: 'completed', result_urls: [] })
    }
    if (url.endsWith('/v1/audio/voices')) {
      return jsonResponse({ data: [{ id: 'voice-cloned-88', task_id: 'clone-task-1', status: 'ready', name: '张经理' }] })
    }
    if (url.endsWith('/v1/audio/speech')) {
      return jsonResponse({ id: 'tts-1', status: 'completed', result_urls: ['https://cdn.maizi.test/tts-1.mp3'] })
    }
    if (url.endsWith('/v1/audio/generations')) {
      return jsonResponse({ id: 'tts-long-1', status: 'processing' }, 202)
    }
    if (url.endsWith('/v1/tasks/tts-long-1')) {
      return jsonResponse({ id: 'tts-long-1', status: 'completed', result_urls: ['https://cdn.maizi.test/tts-long.mp3'] })
    }
    if (url.endsWith('/v1/files/upload')) {
      return jsonResponse({ url: 'https://cdn.maizi.test/uploaded-file.jpg' })
    }
    if (url.endsWith('/v1/videos/generations')) {
      return jsonResponse({ id: 'lipsync-task-9', status: 'pending' })
    }
    throw new Error(`Unexpected URL: ${url}`)
  }

  const client = createMaiziDigitalHumanClient({
    baseUrl: 'https://api.maizitech.ai',
    apiKey: 'sk-test-secret',
    fetchImpl: fakeFetch,
  })

  const uploaded = await client.uploadAudioFile({ buffer: Buffer.from('abc'), filename: 'voice.mp3' })
  assert.equal(uploaded.fileId, 'file-uuid-1')

  const cloned = await client.cloneVoice({ name: '张经理', fileId: uploaded.fileId })
  assert.equal(cloned.taskId, 'clone-task-1')

  const waited = await client.waitForVoiceClone(cloned.taskId, { pollIntervalMs: 5, timeoutMs: 2000 })
  assert.equal(waited.status, 'ready')
  assert.equal(waited.voiceId, 'voice-cloned-88')

  const shortSpeech = await client.synthesizeSpeech({ text: '大家好，欢迎了解我们的服务。', voiceId: waited.voiceId })
  assert.equal(shortSpeech.audioUrl, 'https://cdn.maizi.test/tts-1.mp3')

  const longSpeech = await client.synthesizeSpeech({ text: '中'.repeat(700), voiceId: waited.voiceId, pollIntervalMs: 5 })
  assert.equal(longSpeech.audioUrl, 'https://cdn.maizi.test/tts-long.mp3')

  const imageUrl = await client.uploadPublicFile({ buffer: Buffer.from('jpg'), filename: 'a.jpg', mimeType: 'image/jpeg', type: 'image' })
  assert.equal(imageUrl, 'https://cdn.maizi.test/uploaded-file.jpg')

  const lipsync = await client.createLipsyncVideo({
    imageUrl,
    audioUrl: shortSpeech.audioUrl,
    prompt: '自然微笑讲解',
  })
  assert.equal(lipsync.taskId, 'lipsync-task-9')
  const lipsyncCall = calls.find((c) => c.url.endsWith('/v1/videos/generations'))
  const lipsyncPayload = JSON.parse(lipsyncCall.body)
  assert.equal(lipsyncPayload.model, 'digital-human-lipsync')
  assert.deepEqual(lipsyncPayload.image_urls, [imageUrl])
  assert.deepEqual(lipsyncPayload.audio_urls, [shortSpeech.audioUrl])
})

test('Digital human end-to-end clone, preview reuse, lipsync polling, refund on failure, and ownership isolation', async () => {
  let ttsCallCount = 0
  let pollMode = 'completed'
  const mockClient = {
    uploadAudioFile: async () => ({ fileId: 'file-1' }),
    cloneVoice: async () => ({ taskId: 'clone-1', voiceId: null, status: 'pending' }),
    waitForVoiceClone: async () => ({ status: 'ready', voiceId: 'voice-u1-1', error: null }),
    synthesizeSpeech: async () => {
      ttsCallCount += 1
      return { audioUrl: `https://cdn.maizi.test/speech-${ttsCallCount}.mp3`, taskId: `tts-${ttsCallCount}`, buffer: null }
    },
    uploadPublicFile: async ({ filename }) => `https://cdn.maizi.test/${filename}`,
    createLipsyncVideo: async () => ({ taskId: `video-task-${pollMode}`, status: 'pending', resultUrls: [] }),
    pollTask: async (taskId) => {
      if (taskId.includes('failed')) {
        return { id: taskId, status: 'failed', resultUrls: [], error: '模型处理超时' }
      }
      return { id: taskId, status: 'completed', resultUrls: ['https://cdn.maizi.test/out.mp4'], error: null }
    },
    downloadBuffer: async (url) => Buffer.from(`bytes-of:${url}`),
  }

  let audioDuration = 15.2
  const srv = await startTestServer({
    createClient: () => mockClient,
    normalizeAudio: async (buf) => ({ buffer: buf, durationSeconds: audioDuration, mimeType: 'audio/mpeg' }),
    probeAudio: async () => 12.4,
  })

  try {
    // 1. Unauthenticated blocked
    const unauth = await fetch(`${srv.baseUrl}/api/digital-human/avatars`)
    assert.equal(unauth.status, 401)

    const portrait = await createSamplePortraitDataUrl()

    // 2. Audio shorter than 10s rejected without charging credits
    audioDuration = 6.5
    const shortRes = await fetch(`${srv.baseUrl}/api/digital-human/avatars`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '太短音频', portrait, voiceMode: 'clone', sampleAudio: createFakeAudioDataUrl() }),
    })
    assert.equal(shortRes.status, 400)
    assert.equal(srv.creditsByUser.get('u1'), 100)

    // 3. Valid clone charges 10 credits & serves portrait asset
    audioDuration = 18.0
    const cloneRes = await fetch(`${srv.baseUrl}/api/digital-human/avatars`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '张经理', portrait, voiceMode: 'clone', sampleAudio: createFakeAudioDataUrl() }),
    })
    assert.equal(cloneRes.status, 201)
    const { avatar } = await cloneRes.json()
    assert.equal(avatar.voiceId, 'voice-u1-1')
    assert.equal(avatar.status, 'ready')
    assert.equal(srv.creditsByUser.get('u1'), 100 - DIGITAL_HUMAN_CLONE_CREDITS)

    const assetRes = await fetch(`${srv.baseUrl}${avatar.portraitUrl}`)
    assert.equal(assetRes.status, 200)

    // 3b. Omitting name auto-generates a default display name
    const autoNameRes = await fetch(`${srv.baseUrl}/api/digital-human/avatars`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ portrait, voiceMode: 'preset', presetVoiceId: 'Chinese (Mandarin)_News_Anchor' }),
    })
    assert.equal(autoNameRes.status, 201)
    const { avatar: autoAvatar } = await autoNameRes.json()
    assert.match(autoAvatar.name, /^数字人 \d{2}-\d{2} \d{2}:\d{2}$/)

    // 4. Preview speech charges 1 credit
    const previewRes = await fetch(`${srv.baseUrl}/api/digital-human/preview-speech`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ avatarId: avatar.id, script: '大家好，欢迎来到社区焕新活动。', speed: 1.0 }),
    })
    assert.equal(previewRes.status, 200)
    const preview = await previewRes.json()
    assert.equal(ttsCallCount, 1)
    assert.equal(preview.estimatedVideoCredits, digitalHumanVideoCreditCost(12.4))
    assert.equal(srv.creditsByUser.get('u1'), 100 - DIGITAL_HUMAN_CLONE_CREDITS - DIGITAL_HUMAN_SPEECH_CREDITS)

    // 5. Submitting video with matching previewId reuses audio (no second TTS call!)
    pollMode = 'completed'
    const taskRes = await fetch(`${srv.baseUrl}/api/digital-human/tasks`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        avatarId: avatar.id,
        audioSource: 'tts',
        script: '大家好，欢迎来到社区焕新活动。',
        speed: 1.0,
        previewId: preview.previewId,
      }),
    })
    assert.equal(taskRes.status, 202)
    const { task } = await taskRes.json()
    assert.equal(ttsCallCount, 1)
    const expectedVideoCost = digitalHumanVideoCreditCost(12.4)
    assert.equal(srv.creditsByUser.get('u1'), 100 - DIGITAL_HUMAN_CLONE_CREDITS - DIGITAL_HUMAN_SPEECH_CREDITS - expectedVideoCost)

    // 6. Polling completed task caches MP4 locally
    const pollRes = await fetch(`${srv.baseUrl}/api/digital-human/tasks/${task.id}`, {
      headers: { Authorization: 'Bearer u1' },
    })
    assert.equal(pollRes.status, 200)
    const polled = await pollRes.json()
    assert.equal(polled.task.status, 'COMPLETED')
    assert.match(polled.task.videoUrl, /^\/api\/digital-human\/assets\/[a-f0-9-]+\.mp4$/)

    // 7. User B cannot access User A's avatar or task
    const otherTask = await fetch(`${srv.baseUrl}/api/digital-human/tasks/${task.id}`, {
      headers: { Authorization: 'Bearer u2' },
    })
    assert.equal(otherTask.status, 404)
    const otherPreview = await fetch(`${srv.baseUrl}/api/digital-human/preview-speech`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u2', 'Content-Type': 'application/json' },
      body: JSON.stringify({ avatarId: avatar.id, script: '偷用测试' }),
    })
    assert.equal(otherPreview.status, 404)

    // 8. Upstream failed lipsync refunds credits once and only once
    pollMode = 'failed'
    const beforeFailCredits = srv.creditsByUser.get('u1')
    const failTaskRes = await fetch(`${srv.baseUrl}/api/digital-human/tasks`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ avatarId: avatar.id, audioSource: 'tts', script: '第二条测试文案' }),
    })
    assert.equal(failTaskRes.status, 202)
    const { task: failTask } = await failTaskRes.json()
    assert.equal(srv.creditsByUser.get('u1'), beforeFailCredits - expectedVideoCost)

    const failPoll1 = await (await fetch(`${srv.baseUrl}/api/digital-human/tasks/${failTask.id}`, {
      headers: { Authorization: 'Bearer u1' },
    })).json()
    assert.equal(failPoll1.task.status, 'FAILED')
    assert.equal(failPoll1.task.refunded, true)
    assert.equal(srv.creditsByUser.get('u1'), beforeFailCredits)

    // Second poll must not double-refund
    await fetch(`${srv.baseUrl}/api/digital-human/tasks/${failTask.id}`, {
      headers: { Authorization: 'Bearer u1' },
    })
    assert.equal(srv.creditsByUser.get('u1'), beforeFailCredits)

    // 9. Team library sharing & permissions
    // While private, u2 cannot see u1's avatar
    const u2Before = await (await fetch(`${srv.baseUrl}/api/digital-human/avatars`, {
      headers: { Authorization: 'Bearer u2' },
    })).json()
    assert.equal(u2Before.avatars.length, 0)

    // u1 shares avatar to team library and updates description
    const patchRes = await fetch(`${srv.baseUrl}/api/digital-human/avatars/${avatar.id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '品牌主理人', description: '社区活动口播', visibility: 'team' }),
    })
    assert.equal(patchRes.status, 200)
    const patched = await patchRes.json()
    assert.equal(patched.avatar.visibility, 'team')
    assert.equal(patched.avatar.name, '品牌主理人')
    assert.equal(patched.avatar.description, '社区活动口播')

    // u2 can now see and use the team avatar, but cannot edit or delete it
    const u2After = await (await fetch(`${srv.baseUrl}/api/digital-human/avatars`, {
      headers: { Authorization: 'Bearer u2' },
    })).json()
    assert.equal(u2After.avatars.length, 1)
    assert.equal(u2After.avatars[0].isOwner, false)
    assert.equal(u2After.avatars[0].canManage, false)

    const u2Preview = await fetch(`${srv.baseUrl}/api/digital-human/preview-speech`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u2', 'Content-Type': 'application/json' },
      body: JSON.stringify({ avatarId: avatar.id, script: '团队成员试用共享数字人' }),
    })
    assert.equal(u2Preview.status, 200)

    const u2Edit = await fetch(`${srv.baseUrl}/api/digital-human/avatars/${avatar.id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer u2', 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '非法改名' }),
    })
    assert.equal(u2Edit.status, 403)

    const u2Delete = await fetch(`${srv.baseUrl}/api/digital-human/avatars/${avatar.id}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer u2' },
    })
    assert.equal(u2Delete.status, 403)

    // Super-admin can manage team avatars
    const adminList = await (await fetch(`${srv.baseUrl}/api/digital-human/avatars`, {
      headers: { Authorization: 'Bearer admin' },
    })).json()
    assert.equal(adminList.avatars[0].canManage, true)
    const adminEdit = await fetch(`${srv.baseUrl}/api/digital-human/avatars/${avatar.id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ visibility: 'private' }),
    })
    assert.equal(adminEdit.status, 200)
  } finally {
    await srv.close()
  }
})

test('Extract audio from uploaded video via ffmpeg without retaining the video file', async () => {
  const tmpMediaDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dgen-dh-vidtest-'))
  const srv = await startTestServer()
  try {
    const validVideoPath = path.join(tmpMediaDir, 'speaker-12s.mp4')
    const shortVideoPath = path.join(tmpMediaDir, 'speaker-4s.mp4')
    const silentVideoPath = path.join(tmpMediaDir, 'silent-12s.mp4')

    await execFileAsync('ffmpeg', [
      '-v', 'error', '-y',
      '-f', 'lavfi', '-i', 'color=c=black:s=160x120:d=12',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=12',
      '-c:v', 'libx264', '-t', '12', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-shortest',
      validVideoPath,
    ], { timeout: 60_000 })

    await execFileAsync('ffmpeg', [
      '-v', 'error', '-y',
      '-f', 'lavfi', '-i', 'color=c=black:s=160x120:d=4',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=4',
      '-c:v', 'libx264', '-t', '4', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-shortest',
      shortVideoPath,
    ], { timeout: 60_000 })

    await execFileAsync('ffmpeg', [
      '-v', 'error', '-y',
      '-f', 'lavfi', '-i', 'color=c=black:s=160x120:d=12',
      '-c:v', 'libx264', '-t', '12', '-pix_fmt', 'yuv420p', '-an',
      silentVideoPath,
    ], { timeout: 60_000 })

    // 1. Valid 12s video -> extracts MP3 audio, zero video stored in assets
    const validBytes = fs.readFileSync(validVideoPath)
    const okRes = await fetch(`${srv.baseUrl}/api/digital-human/extract-audio?purpose=clone`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer u1',
        'Content-Type': 'video/mp4',
        'X-File-Name': encodeURIComponent('人物采访.mp4'),
      },
      body: validBytes,
    })
    assert.equal(okRes.status, 200)
    const okData = await okRes.json()
    assert.equal(okData.extractedFromVideo, true)
    assert.ok(okData.audioDataUrl.startsWith('data:audio/mpeg;base64,'))
    assert.ok(okData.durationSeconds >= 11 && okData.durationSeconds <= 13)
    assert.equal(okData.fileName, '人物采访_提取人声.mp3')

    // Confirm zero files (and especially zero videos) were retained in digital-human assets
    const retainedAssets = fs.readdirSync(path.join(srv.dataDir, 'digital-human', 'assets'))
    assert.equal(retainedAssets.length, 0)

    // 2. Short 4s video rejected for voice clone, allowed for direct lipsync audio
    const shortBytes = fs.readFileSync(shortVideoPath)
    const shortCloneRes = await fetch(`${srv.baseUrl}/api/digital-human/extract-audio?purpose=clone`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'video/mp4', 'X-File-Name': 'short.mp4' },
      body: shortBytes,
    })
    assert.equal(shortCloneRes.status, 400)

    const shortLipsyncRes = await fetch(`${srv.baseUrl}/api/digital-human/extract-audio?purpose=lipsync`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'video/mp4', 'X-File-Name': 'short.mp4' },
      body: shortBytes,
    })
    assert.equal(shortLipsyncRes.status, 200)

    // 3. Silent video cleanly returns 400
    const silentBytes = fs.readFileSync(silentVideoPath)
    const silentRes = await fetch(`${srv.baseUrl}/api/digital-human/extract-audio?purpose=clone`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'video/mp4', 'X-File-Name': 'silent.mp4' },
      body: silentBytes,
    })
    assert.equal(silentRes.status, 400)
  } finally {
    await srv.close()
    fs.rmSync(tmpMediaDir, { recursive: true, force: true })
  }
})
