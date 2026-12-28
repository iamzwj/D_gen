import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import express from 'express'
import sharp from 'sharp'
import {
  PULIN_RECRUIT_POSTER_COUNT,
  composePulinRecruitPoster,
  fallbackRecruitPlans,
  installPulinRecruit,
  planCityRecruitPosters,
} from '../server/pulinRecruit.js'

async function makeSyntheticPoster(width, height, topColor, bottomColor) {
  const svg = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${topColor}"/>
          <stop offset="72%" stop-color="#F6B87A"/>
          <stop offset="100%" stop-color="${bottomColor}"/>
        </linearGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#bg)"/>
      <circle cx="${Math.round(width * 0.5)}" cy="${Math.round(height * 0.45)}" r="220" fill="#FFFFFF" fill-opacity="0.22"/>
    </svg>
  `)
  return sharp(svg).png().toBuffer()
}

async function makeSyntheticQr(size = 320) {
  const cells = 11
  const cell = Math.floor(size / (cells + 2))
  let rects = `<rect width="${size}" height="${size}" fill="#FFFFFF"/>`
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const finder = (x < 3 && y < 3) || (x >= cells - 3 && y < 3) || (x < 3 && y >= cells - 3)
      if (finder || ((x * 7 + y * 11) % 3 === 0)) {
        rects += `<rect x="${(x + 1) * cell}" y="${(y + 1) * cell}" width="${cell}" height="${cell}" fill="#111111"/>`
      }
    }
  }
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${rects}</svg>`)).png().toBuffer()
}

function createHarness({ complete, generatePosterImage, initialCredits = 20 } = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulin-recruit-test-'))
  const users = new Map([
    ['u1', { id: 'u1', email: 'alice@vanke.com', credits: initialCredits }],
    ['u2', { id: 'u2', email: 'bob@vanke.com', credits: initialCredits }],
  ])
  const refunds = []
  const app = express()
  app.use('/api/pulin-recruit', express.json({ limit: '20mb' }))

  const requireAuth = (req, res, next) => {
    const auth = req.headers.authorization || ''
    const userId = auth.replace(/^Bearer\s+/i, '').trim()
    const user = users.get(userId)
    if (!user) return res.status(401).json({ error: '请先登录' })
    req.user = user
    next()
  }

  const spendCredits = (userId, amount, receipt = {}) => {
    const user = users.get(userId)
    if (!user) throw Object.assign(new Error('用户不存在'), { status: 401 })
    if (user.credits < amount) throw Object.assign(new Error(`积分不足，本次需要 ${amount} 分`), { status: 402 })
    user.credits -= amount
    receipt.charged = amount
    return { ...user }
  }

  const refundCredits = (userId, amount) => {
    const user = users.get(userId)
    if (!user) return null
    user.credits += amount
    refunds.push({ userId, amount })
    return { ...user }
  }

  installPulinRecruit(app, {
    dataDir: tmpDir,
    requireAuth,
    spendCredits,
    refundCredits,
    complete,
    generatePosterImage,
  })

  app.use((err, _req, res, _next) => {
    res.status(err.status || 500).json({ error: err.message || 'Server error' })
  })

  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        tmpDir,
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

async function waitForTask(baseUrl, token, taskId, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const res = await fetch(`${baseUrl}/api/pulin-recruit/tasks`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await res.json()
    const task = (data.tasks || []).find((item) => item.id === taskId)
    if (task && task.status !== 'running') return task
    await new Promise((r) => setTimeout(r, 80))
  }
  throw new Error('Timed out waiting for task completion')
}

test('fallbackRecruitPlans returns 3 Chinese-only plans containing city name', () => {
  const plans = fallbackRecruitPlans('武汉')
  assert.equal(plans.length, PULIN_RECRUIT_POSTER_COUNT)
  for (const plan of plans) {
    assert.ok(plan.title.length > 0)
    assert.ok(plan.headline.length > 0)
    assert.ok(plan.prompt.includes('武汉'))
    assert.ok(plan.prompt.includes('小杰'))
    assert.equal(/[A-Za-z]{4,}/.test(plan.prompt), false, `Unexpected English in prompt: ${plan.prompt}`)
  }
})

test('planCityRecruitPosters parses valid LLM JSON and falls back cleanly on error', async () => {
  const okPlans = await planCityRecruitPosters({
    city: '深圳',
    complete: async () => JSON.stringify({
      plans: [
        { title: '鹏城地标版', headline: '扎根深圳 朴邻诚聘', prompt: '深圳平安金融中心天际线与暖阳商业招聘海报画面，主视觉居中呈现小杰向观众挥手，整体现代明快。' },
        { title: '深圳社区版', headline: '品质社区 暖心同行', prompt: '深圳现代高端住宅社区林荫大道与朴邻橙色门店，小杰手持文件夹自信微笑，温暖可信赖。' },
        { title: '精英成长版', headline: '高能舞台 职等你来', prompt: '现代暖橙米白几何空间构图，呈现岗位福利标签与小杰比赞手势，简洁大气。' },
      ],
    }),
  })
  assert.equal(okPlans.length, 3)
  assert.equal(okPlans[0].title, '鹏城地标版')
  assert.ok(okPlans[0].prompt.includes('小杰'))

  const fallback = await planCityRecruitPosters({
    city: '成都',
    complete: async () => { throw new Error('upstream timeout') },
  })
  assert.equal(fallback.length, 3)
  assert.ok(fallback[0].prompt.includes('成都'))
})

test('composePulinRecruitPoster overlays official Pulin logo, contact card, and QR cleanly', async () => {
  const posterBuffer = await makeSyntheticPoster(1024, 1792, '#FFF3E4', '#FDF7F0')
  const darkPosterBuffer = await makeSyntheticPoster(1024, 1792, '#1C2331', '#FDF7F0')
  const qrBuffer = await makeSyntheticQr(320)

  const lightComposed = await composePulinRecruitPoster({
    posterBuffer,
    qrBuffer,
    city: '武汉',
    phoneNumber: '138-0013-8000',
    address: '武汉市江汉区万科金色家园一期南门朴邻门店',
  })
  const darkComposed = await composePulinRecruitPoster({
    posterBuffer: darkPosterBuffer,
    qrBuffer,
    city: '深圳',
    phoneNumber: '139-2222-3333',
    address: '深圳市福田区梅林街道万科里商业中心一楼朴邻门店',
  })

  const meta1 = await sharp(lightComposed).metadata()
  const meta2 = await sharp(darkComposed).metadata()
  assert.equal(meta1.width, 1024)
  assert.ok(meta1.height > 3200, `expected stitched long poster height > 3200, got ${meta1.height}`)
  assert.equal(meta2.width, 1024)
  assert.ok(meta2.height > 3200, `expected stitched long poster height > 3200, got ${meta2.height}`)
  assert.ok(lightComposed.length > 20_000)
  assert.ok(darkComposed.length > 20_000)
})

test('API full flow: auth, validation, 3-poster generation, rerun with saved QR, and delete', async () => {
  const posterBuffer = await makeSyntheticPoster(720, 1280, '#FFF1DF', '#FFF8F0')
  const qrBuffer = await makeSyntheticQr(280)
  const qrDataUrl = `data:image/png;base64,${qrBuffer.toString('base64')}`
  let imageCalls = 0

  const harness = await createHarness({
    complete: async () => 'invalid-json-triggers-fallback',
    generatePosterImage: async (cfg) => {
      imageCalls += 1
      assert.equal(cfg.ratio, '9:16')
      assert.ok(Array.isArray(cfg.images) && cfg.images.length === 1)
      return posterBuffer
    },
  })

  try {
    // 1. Unauthenticated blocked
    const unauth = await fetch(`${harness.baseUrl}/api/pulin-recruit/tasks`)
    assert.equal(unauth.status, 401)

    // 2. Missing fields returns 400
    const bad = await fetch(`${harness.baseUrl}/api/pulin-recruit/tasks`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ city: '上海', phoneNumber: '', address: '浦东', qrImage: qrDataUrl }),
    })
    assert.equal(bad.status, 400)

    // 3. Create task -> 202 + deducts 3 credits
    const createRes = await fetch(`${harness.baseUrl}/api/pulin-recruit/tasks`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        city: '武汉',
        phoneNumber: '13800138000',
        address: '武汉市武昌区楚河汉街万科朴邻门店',
        qrImage: qrDataUrl,
      }),
    })
    assert.equal(createRes.status, 202)
    const created = await createRes.json()
    assert.equal(created.user.credits, 17)
    assert.ok(created.task.qrUrl.startsWith('/api/pulin-recruit/assets/qr-'))

    // 4. Wait for completion
    const completed = await waitForTask(harness.baseUrl, 'u1', created.task.id)
    assert.equal(completed.status, 'completed')
    assert.equal(imageCalls, 3)
    assert.equal(completed.posters.length, 3)
    for (const poster of completed.posters) {
      assert.equal(poster.status, 'succeeded')
      const imgRes = await fetch(`${harness.baseUrl}${poster.url}`)
      assert.equal(imgRes.status, 200)
      assert.equal(imgRes.headers.get('content-type'), 'image/png')
    }

    // 5. Another user cannot steal u1's saved QR URL
    const stolenQr = await fetch(`${harness.baseUrl}/api/pulin-recruit/tasks`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u2', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        city: '武汉',
        phoneNumber: '13800138000',
        address: '地址',
        qrImage: created.task.qrUrl,
      }),
    })
    assert.equal(stolenQr.status, 400)

    // 6. Same user can rerun seamlessly with saved qrUrl
    const rerunRes = await fetch(`${harness.baseUrl}/api/pulin-recruit/tasks`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        city: '武汉',
        phoneNumber: '13800138000',
        address: '武汉市武昌区楚河汉街万科朴邻门店',
        qrImage: created.task.qrUrl,
      }),
    })
    assert.equal(rerunRes.status, 202)
    const rerun = await rerunRes.json()
    const rerunDone = await waitForTask(harness.baseUrl, 'u1', rerun.task.id)
    assert.equal(rerunDone.status, 'completed')
    assert.equal(harness.users.get('u1').credits, 14)

    // 7. Delete single task
    const delRes = await fetch(`${harness.baseUrl}/api/pulin-recruit/tasks/${created.task.id}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer u1' },
    })
    assert.equal(delRes.status, 200)
  } finally {
    await harness.close()
  }
})

test('Partial failure automatically refunds credits for failed poster slots', async () => {
  const posterBuffer = await makeSyntheticPoster(720, 1280, '#FFF1DF', '#FFF8F0')
  const qrBuffer = await makeSyntheticQr(240)
  const qrDataUrl = `data:image/png;base64,${qrBuffer.toString('base64')}`
  let calls = 0

  const harness = await createHarness({
    complete: async () => '',
    generatePosterImage: async () => {
      calls += 1
      if (calls === 2) throw new Error('上游生图暂时波动')
      return posterBuffer
    },
    initialCredits: 10,
  })

  try {
    const createRes = await fetch(`${harness.baseUrl}/api/pulin-recruit/tasks`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        city: '杭州',
        phoneNumber: '13700001111',
        address: '杭州市西湖区文一路万科朴邻门店',
        qrImage: qrDataUrl,
      }),
    })
    assert.equal(createRes.status, 202)
    const { task } = await createRes.json()
    const finished = await waitForTask(harness.baseUrl, 'u1', task.id)
    assert.equal(finished.status, 'completed')
    assert.equal(finished.posters.filter((p) => p.status === 'succeeded').length, 2)
    assert.equal(finished.posters.filter((p) => p.status === 'failed').length, 1)
    assert.equal(harness.users.get('u1').credits, 8) // started 10 - 3 + 1 refunded = 8
    assert.equal(harness.refunds.length, 1)
    assert.equal(harness.refunds[0].amount, 1)
  } finally {
    await harness.close()
  }
})
