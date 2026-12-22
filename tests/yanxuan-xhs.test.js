import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import express from 'express'
import sharp from 'sharp'
import {
  YANXUAN_XHS_SPACES,
  fallbackRoomPlans,
  fallbackXhsCopies,
  generateXhsCopywriting,
  installYanxuanXhs,
  planWholeHouseRooms,
} from '../server/yanxuanXhs.js'

async function makeSyntheticRoom(width = 540, height = 720) {
  return sharp({
    create: { width, height, channels: 4, background: { r: 238, g: 229, b: 217, alpha: 1 } },
  }).png().toBuffer()
}

function createHarness({ complete, generateRoomImage, initialCredits = 30 } = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yanxuan-xhs-test-'))
  const users = new Map([
    ['u1', { id: 'u1', email: 'alice@vanke.com', credits: initialCredits }],
  ])
  const refunds = []
  const app = express()
  app.use('/api/yanxuan-xhs', express.json({ limit: '2mb' }))

  const requireAuth = (req, res, next) => {
    const userId = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim()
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

  installYanxuanXhs(app, {
    dataDir: tmpDir,
    requireAuth,
    spendCredits,
    refundCredits,
    complete,
    generateRoomImage,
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

async function waitForTask(baseUrl, token, taskId, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const res = await fetch(`${baseUrl}/api/yanxuan-xhs/tasks`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await res.json()
    const task = (data.tasks || []).find((item) => item.id === taskId)
    if (task && task.status !== 'running') return task
    await new Promise((r) => setTimeout(r, 80))
  }
  throw new Error('Timed out waiting for yanxuan-xhs task')
}

test('fallbackRoomPlans returns 6 Chinese-only room plans in exact space order', () => {
  const plans = fallbackRoomPlans('奶油风')
  assert.equal(plans.length, 6)
  assert.deepEqual(plans.map((p) => p.space), YANXUAN_XHS_SPACES)
  for (const plan of plans) {
    assert.ok(plan.prompt.includes('奶油风'))
    assert.equal(/[A-Za-z]{4,}/.test(plan.prompt), false, `Unexpected English in prompt: ${plan.prompt}`)
  }
})

test('planWholeHouseRooms and generateXhsCopywriting parse LLM JSON and fallback cleanly', async () => {
  const rooms = await planWholeHouseRooms({
    style: '原木风',
    complete: async () => JSON.stringify({
      rooms: YANXUAN_XHS_SPACES.map((space) => ({
        space,
        prompt: `原木风整屋案例中的${space}实拍室内摄影效果图，统一浅橡木与米白墙面材质，自然柔和采光。`,
      })),
    }),
  })
  assert.equal(rooms.length, 6)
  assert.deepEqual(rooms.map((r) => r.space), YANXUAN_XHS_SPACES)

  const copies = await generateXhsCopywriting({
    style: '原木风',
    complete: async () => JSON.stringify({
      copies: ['设计师视角原木风文案完整内容', '工长视角原木风文案完整内容', '官方号视角原木风文案完整内容'],
    }),
  })
  assert.equal(copies.length, 3)
  assert.ok(copies[0].includes('设计师'))

  const fallbackCopies = await generateXhsCopywriting({
    style: '中古风',
    complete: async () => { throw new Error('network error') },
  })
  assert.equal(fallbackCopies.length, 3)
  assert.equal(fallbackXhsCopies('中古风').length, 3)
})

test('API end-to-end: generates 6 rooms + 3 copies, charges 6 credits, and deletes cleanly', async () => {
  const roomBuf = await makeSyntheticRoom()
  let roomCalls = 0
  const harness = await createHarness({
    complete: async (messages) => {
      const content = messages.map((m) => m.content).join('\n')
      if (content.includes('小红书种草文案')) {
        return JSON.stringify({
          copies: ['✨ 设计师文案内容', '💪 工长文案内容', '🔍 官方号文案内容'],
        })
      }
      return JSON.stringify({
        rooms: YANXUAN_XHS_SPACES.map((space) => ({
          space,
          prompt: `奶油风${space}高级实拍室内效果图，自然日光漫射，统一低饱和木作与奶白墙面。`,
        })),
      })
    },
    generateRoomImage: async (cfg) => {
      roomCalls += 1
      if (roomCalls === 1) assert.deepEqual(cfg.images, [])
      else assert.match(cfg.images[0], /^data:image\/jpeg;base64,/)
      assert.equal(cfg.ratio, '3:4')
      assert.equal(cfg.size, '864x1152')
      return roomBuf
    },
    initialCredits: 20,
  })

  try {
    const unauth = await fetch(`${harness.baseUrl}/api/yanxuan-xhs/tasks`)
    assert.equal(unauth.status, 401)

    const empty = await fetch(`${harness.baseUrl}/api/yanxuan-xhs/tasks`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ style: '   ' }),
    })
    assert.equal(empty.status, 400)

    const createdRes = await fetch(`${harness.baseUrl}/api/yanxuan-xhs/tasks`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ style: '奶油风' }),
    })
    assert.equal(createdRes.status, 202)
    const created = await createdRes.json()
    assert.equal(created.user.credits, 14)

    const done = await waitForTask(harness.baseUrl, 'u1', created.task.id)
    assert.equal(done.status, 'completed')
    assert.equal(roomCalls, 6)
    assert.equal(done.rooms.length, 6)
    assert.equal(done.copies.length, 3)
    for (const room of done.rooms) {
      assert.equal(room.status, 'succeeded')
      const res = await fetch(`${harness.baseUrl}${room.url}`)
      assert.equal(res.status, 200)
      assert.equal(res.headers.get('content-type'), 'image/png')
      const original = await sharp(Buffer.from(await res.arrayBuffer())).metadata()
      const share = harness.baseUrl + room.url.slice(0,-4) + '.share.jpg'
      const copies = await Promise.all([fetch(share),fetch(share)])
      for (const copy of copies) {
        assert.equal(copy.headers.get('content-type'), 'image/jpeg')
        const meta = await sharp(Buffer.from(await copy.arrayBuffer())).metadata()
        assert.deepEqual([meta.width,meta.height],[original.width,original.height])
      }
    }

    const del = await fetch(`${harness.baseUrl}/api/yanxuan-xhs/tasks/${created.task.id}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer u1' },
    })
    assert.equal(del.status, 200)
  } finally {
    await harness.close()
  }
})

test('Partial room failure refunds exact failed room credits', async () => {
  const roomBuf = await makeSyntheticRoom()
  let calls = 0
  const harness = await createHarness({
    complete: async () => '',
    generateRoomImage: async () => {
      calls += 1
      if (calls === 2 || calls === 5) throw new Error('上游生图异常')
      return roomBuf
    },
    initialCredits: 10,
  })

  try {
    const res = await fetch(`${harness.baseUrl}/api/yanxuan-xhs/tasks`, {
      method: 'POST',
      headers: { Authorization: 'Bearer u1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ style: '极简风' }),
    })
    assert.equal(res.status, 202)
    const { task } = await res.json()
    const done = await waitForTask(harness.baseUrl, 'u1', task.id)
    assert.equal(done.status, 'partial')
    assert.equal(done.rooms.filter((r) => r.status === 'succeeded').length, 4)
    assert.equal(done.rooms.filter((r) => r.status === 'failed').length, 2)
    assert.equal(done.copies.length, 3)
    assert.equal(harness.users.get('u1').credits, 6) // 10 - 6 + 2 refunded = 6
    assert.equal(harness.refunds.length, 1)
    assert.equal(harness.refunds[0].amount, 2)
  } finally {
    await harness.close()
  }
})

test('wide angle covers all six rooms on both planning paths', async () => {
  const rooms = YANXUAN_XHS_SPACES.map(space => ({space, prompt: space + '浅木色地板配暖白墙面，午后自然光从窗边洒入，整体氛围安静柔和。'}))
  for (const plans of [fallbackRoomPlans('奶油风'), await planWholeHouseRooms({style:'奶油风',complete:async () => JSON.stringify({rooms})})]) {
    assert.deepEqual(plans.map(p => p.space), YANXUAN_XHS_SPACES)
    plans.forEach(({ prompt }, i) => {
      assert.match(prompt, /全景.*18至22毫米广角镜头.*避免鱼眼/)
      assert.ok(prompt.includes(['沙发两端', '床尾', '灶台', '坐便区', '书柜', '游戏区'][i]))
    })
    assert.match(plans[0].prompt, /全景.*广角镜头.*沙发两端.*电视墙.*窗景.*通道/)
    assert.ok(plans.slice(1).every(p => !p.prompt.includes('沙发两端')))
  }
})

test('titles count spaces, punctuation and emoji while retaining body text', async () => {
  const title = '✨ ' + '家'.repeat(17) + '！'
  const body = '\n\n' + '保留正文与标签'.repeat(10)
  const copies = [title, title+'字', '奶油风'.repeat(10)].map(t => t + body)
  const result = await generateXhsCopywriting({style:'奶油风',complete:async()=>JSON.stringify({copies})})
  assert.equal(result[0], copies[0])
  assert.ok(result.every(text => text.endsWith(body)))
  for (const text of [...result,...fallbackXhsCopies('长风格'.repeat(15))]) {
    assert.ok(Array.from(text.split('\n')[0]).length <= 20)
  }
})

test('all studio styles carry a shared design across both planning paths', async () => {
  const studio = fs.readFileSync('src/YanxuanXhsStudio.jsx','utf8')
  const styles = [...studio.split('const DECORATION_STYLES = [')[1].split(']')[0].matchAll(/'([^']+)'/g)].map(m=>m[1])
  assert.equal(styles.length,19)
  styles.push('南洋复古风')
  for (const style of styles) {
    const rooms = YANXUAN_XHS_SPACES.map(space=>({space,prompt:space+'自然光下的住宅全景摄影，展示完整通行空间与家具合理布局。'}))
    for(const plans of [fallbackRoomPlans(style),await planWholeHouseRooms({style,complete:async()=>JSON.stringify({rooms})})]){
      assert.equal(plans.length,6)
      for(const [i,p] of plans.entries()){
        assert.ok(p.prompt.includes('固定设计：'+style))
        assert.ok(p.prompt.includes(YANXUAN_XHS_SPACES[i]))
        assert.ok(p.prompt.includes('香樟树'))
      }
    }
  }
})

test('room lighting, furniture and framing are distinct', () => {
  const plans = fallbackRoomPlans('中古风')
  const rules = ['造型主吊灯','床尾侧方','操作台端部','高位窄磨砂窗','书桌与窗垂直','低矮单人床']
  plans.forEach(({prompt},i)=>assert.ok(prompt.includes(rules[i])))
  assert.ok(plans[5].prompt.includes('柔光吸顶灯'))
})

test('timeout reads retry once, without retrying an expired or denied request', async () => {
  const {readRoomResult} = await import('../server/roomRead.js')
  let n=0
  const timeout = Object.assign(new Error('slow'), {name:'TimeoutError'})
  assert.equal(await readRoomResult(()=>{if(!n++)throw timeout; return 'ok'}),'ok')
  await assert.rejects(readRoomResult(()=>{n++;throw timeout},0))
  await assert.rejects(readRoomResult(()=>{n++;throw new Error('denied')}))
  assert.equal(n,4)
})
