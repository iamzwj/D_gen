import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import express from 'express'
import sharp from 'sharp'
import {
  ZHUGUANG_CARD_HEIGHT,
  ZHUGUANG_CARD_WIDTH,
  composeZhuguangCard,
  cutoutPortraitGreenScreen,
  installZhuguangCard,
} from '../server/zhuguangCard.js'

async function makeSyntheticPortraitOnGreen(width = 600, height = 800) {
  const svg = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <rect width="${width}" height="${height}" fill="#00ff00"/>
      <circle cx="300" cy="240" r="105" fill="#f2cbb0"/>
      <path d="M130 790 C140 500 200 410 300 410 C400 410 460 500 470 790 Z" fill="#1e293b"/>
      <polygon points="265,410 335,410 300,530" fill="#ffffff"/>
    </svg>
  `)
  return sharp(svg).png().toBuffer()
}

function createHarness({ generatePortraitImage, initialCredits = 10 } = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zhuguang-card-test-'))
  const users = new Map([['u1', { id: 'u1', email: 'alice@onewo.com', credits: initialCredits }]])
  const refunds = []
  const app = express()
  app.use('/api/zhuguang-card', express.json({ limit: '20mb' }))

  const requireAuth = (req, res, next) => {
    const userId = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim()
    const user = users.get(userId)
    if (!user) return res.status(401).json({ error: '请先登录' })
    req.user = user
    next()
  }

  const spendCredits = (userId, amount, receipt = {}) => {
    const user = users.get(userId)
    if (user.credits < amount) throw Object.assign(new Error('积分不足'), { status: 402 })
    user.credits -= amount
    receipt.charged = amount
    return { ...user }
  }

  const refundCredits = (userId, amount) => {
    const user = users.get(userId)
    user.credits += amount
    refunds.push({ userId, amount })
    return { ...user }
  }

  installZhuguangCard(app, {
    dataDir: tmpDir,
    requireAuth,
    spendCredits,
    refundCredits,
    generatePortraitImage,
  })

  app.use((err, _req, res, _next) => {
    res.status(err.status || 500).json({ error: err.message || 'Server error' })
  })

  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        users,
        refunds,
        close: () => new Promise((done) => server.close(() => {
          fs.rmSync(tmpDir, { recursive: true, force: true })
          done()
        })),
      })
    })
  })
}

async function waitForTask(baseUrl, token, taskId) {
  const deadline = Date.now() + 8000
  while (Date.now() < deadline) {
    const res = await fetch(`${baseUrl}/api/zhuguang-card/tasks`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await res.json()
    const task = (data.tasks || []).find((item) => item.id === taskId)
    if (task && task.status !== 'running') return task
    await new Promise((r) => setTimeout(r, 60))
  }
  throw new Error('Timed out waiting for zhuguang-card task')
}

test('composeZhuguangCard produces transparent outer corners and exact dimensions', async () => {
  const greenPortrait = await makeSyntheticPortraitOnGreen()
  const cutout = await cutoutPortraitGreenScreen(greenPortrait)
  const card = await composeZhuguangCard({
    portraitBuffer: cutout,
    tag: '拓新之星',
    title: '拓新客',
    subtitle: '主动开拓，让每一次服务传递价值',
    name: '林晨',
    quote: '把服务当成名片，让新客户主动找上门。',
  })

  const { data, info } = await sharp(card).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  assert.equal(info.width, ZHUGUANG_CARD_WIDTH)
  assert.equal(info.height, ZHUGUANG_CARD_HEIGHT)
  // Top-left pixel (0,0) outside rounded rx=30 must be transparent.
  assert.equal(data[3], 0)
  // Center pixel inside card must be opaque.
  const midIdx = (Math.floor(info.height / 2) * info.width + Math.floor(info.width / 2)) * 4
  assert.equal(data[midIdx + 3], 255)
})

test('API flow: direct mode is free, AI mode charges 1 credit and refunds on failure', async () => {
  const greenPortrait = await makeSyntheticPortraitOnGreen()
  const dataUrl = `data:image/png;base64,${greenPortrait.toString('base64')}`
  let shouldFail = false

  const harness = await createHarness({
    generatePortraitImage: async () => {
      if (shouldFail) throw new Error('生图服务波动')
      return greenPortrait
    },
    initialCredits: 10,
  })

  try {
    // 1. Direct mode -> 0 credit
    const directRes = await fetch(`${harness.baseUrl}/api/zhuguang-card/tasks`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tag: '标杆人物',
        title: '守好房',
        subtitle: '深耕盘源，以专业赢得业主口碑',
        name: '陈明轩',
        quote: '用脚步丈量每套房，让每一次带看都有底气。',
        portraitMode: 'direct',
        photo: dataUrl,
      }),
    })
    assert.equal(directRes.status, 202)
    const directData = await directRes.json()
    assert.equal(harness.users.get('u1').credits, 10)
    const directDone = await waitForTask(harness.baseUrl, 'u1', directData.task.id)
    assert.equal(directDone.status, 'completed')
    const pngRes = await fetch(`${harness.baseUrl}${directDone.cardUrl}`)
    assert.equal(pngRes.status, 200)
    assert.equal(pngRes.headers.get('content-type'), 'image/png')

    // 2. AI mode -> 1 credit
    const aiRes = await fetch(`${harness.baseUrl}/api/zhuguang-card/tasks`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tag: '带教先锋',
        title: '育种传薪',
        subtitle: '倾囊相授，点燃团队成长力量',
        name: '周子昂',
        quote: '把经验传给新人，让优秀在团队里生根发芽。',
        portraitMode: 'ai',
        attire: 'dark-suit',
        photo: dataUrl,
      }),
    })
    assert.equal(aiRes.status, 202)
    const aiData = await aiRes.json()
    const aiDone = await waitForTask(harness.baseUrl, 'u1', aiData.task.id)
    assert.equal(aiDone.status, 'completed')
    assert.equal(harness.users.get('u1').credits, 9)

    // 3. AI failure -> automatic refund
    shouldFail = true
    const failRes = await fetch(`${harness.baseUrl}/api/zhuguang-card/tasks`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: '打翻身仗',
        name: '沈佳宜',
        portraitMode: 'ai',
        photo: dataUrl,
      }),
    })
    assert.equal(failRes.status, 202)
    const failData = await failRes.json()
    const failDone = await waitForTask(harness.baseUrl, 'u1', failData.task.id)
    assert.equal(failDone.status, 'failed')
    assert.equal(harness.users.get('u1').credits, 9)
    assert.equal(harness.refunds.length, 1)
  } finally {
    await harness.close()
  }
})
