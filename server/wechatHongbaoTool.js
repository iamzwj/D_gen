import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import express from 'express'
import sharp from 'sharp'
import JSZip from 'jszip'
import { css as previewCss, scenes as renderPreviewScenes, preview as renderHongbaoPreview } from './builtin-skills/wechat-hongbao/scripts/preview.mjs'
import { WECHAT_HONGBAO_MASTER_SPEC, WECHAT_HONGBAO_CHAT_SPEC } from './wechatHongbaoSkill.js'

export const WECHAT_HONGBAO_CREDIT_COST = 2
const COVER_LIMIT = 500_000
const LAYER_LIMIT = 300_000

function isValidDataUrlImage(value) {
  return typeof value === 'string' && /^data:image\/(?:png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/i.test(value)
}

async function encodePngUnderLimit(buffer, limit = LAYER_LIMIT) {
  let out = await sharp(buffer).png({ compressionLevel: 9, palette: false }).toBuffer()
  if (out.length <= limit) return out
  for (const colours of [256, 192, 128, 96, 64]) {
    out = await sharp(buffer).png({ compressionLevel: 9, palette: true, colours, effort: 8 }).toBuffer()
    if (out.length <= limit) return out
  }
  const meta = await sharp(buffer).metadata()
  throw new Error(`透明图层仍超过 ${Math.round(limit / 1000)} KB（${meta.width}×${meta.height}），请简化画面细节后重试`)
}

async function encodeCoverJpeg(backingBuffer, limit = COVER_LIMIT) {
  const im = sharp(backingBuffer).toColourspace('srgb')
  for (const quality of [95, 92, 89, 85, 80, 75, 70, 65, 60]) {
    const out = await im.clone().resize(957, 1278, { fit: 'cover', position: 'centre' }).jpeg({ quality, mozjpeg: true }).toBuffer()
    if (out.length <= limit) return out
  }
  throw new Error('封面主图仍超过 500 KB，请简化细碎纹理')
}

async function ensureTransparentMasterPng(rawBuffer) {
  const im = sharp(rawBuffer, { limitInputPixels: 60_000_000 }).rotate()
  const meta = await im.metadata()
  const stats = await im.clone().stats()
  if (meta.hasAlpha && stats.isOpaque === false) {
    const buf = await im.toColourspace('srgb').png().toBuffer()
    const alpha = await sharp(buf).ensureAlpha().extractChannel('alpha').raw().toBuffer()
    let clear = 0
    for (let i = 0; i < alpha.length; i += 4) if (alpha[i] < 40) clear++
    if (clear > 20) return buf
  }

  // Fallback: border flood-fill removal for solid-background outputs.
  const { data, info } = await im.toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height } = info
  const corners = [
    [0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1],
    [Math.floor(width / 2), 0], [0, Math.floor(height / 2)], [width - 1, Math.floor(height / 2)],
  ]
  let sr = 0, sg = 0, sb = 0
  for (const [cx, cy] of corners) {
    const idx = (cy * width + cx) * 4
    sr += data[idx]; sg += data[idx + 1]; sb += data[idx + 2]
  }
  sr /= corners.length; sg /= corners.length; sb /= corners.length

  const dist = (idx) => Math.hypot(data[idx] - sr, data[idx + 1] - sg, data[idx + 2] - sb)
  const visited = new Uint8Array(width * height)
  const queue = new Int32Array(width * height)
  let head = 0, tail = 0
  const push = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return
    const p = y * width + x
    if (visited[p]) return
    const idx = p * 4
    if (dist(idx) <= 46) {
      visited[p] = 1
      queue[tail++] = p
    }
  }
  for (let x = 0; x < width; x++) { push(x, 0); push(x, height - 1) }
  for (let y = 0; y < height; y++) { push(0, y); push(width - 1, y) }

  while (head < tail) {
    const p = queue[head++]
    const x = p % width
    const y = (p - x) / width
    data[p * 4 + 3] = 0
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1)
  }

  // Feather 1px fringe adjacent to removed background.
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x
      if (visited[p]) continue
      const idx = p * 4
      const near = visited[p - 1] || visited[p + 1] || visited[p - width] || visited[p + width]
      if (near && dist(idx) < 72) {
        data[idx + 3] = Math.round(data[idx + 3] * Math.min(1, Math.max(0.2, (dist(idx) - 34) / 38)))
      }
    }
  }

  return sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer()
}

async function sampleEdgeMatteColor(pngBuffer) {
  const { data, info } = await sharp(pngBuffer).resize(160, 260, { fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let r = 0, g = 0, b = 0, count = 0
  // Prefer warmer/saturated pixels in the lower/middle scene so white heads or black clothes do not muddy the matte into grey-brown.
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] <= 200) continue
    const cr = data[i], cg = data[i + 1], cb = data[i + 2]
    const sat = Math.max(cr, cg, cb) - Math.min(cr, cg, cb)
    if (sat >= 65 && cr > cb) {
      r += cr; g += cg; b += cb; count++
    }
  }
  if (count < 40) return '#c93728'
  const hex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')
  return `#${hex(r / count)}${hex(g / count)}${hex(b / count)}`
}

function renderStudioPreviewHtml(img, vertical = 55) {
  const { packet, chat } = renderPreviewScenes(img, vertical)
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
${previewCss}
*{box-sizing:border-box}
body{margin:0;padding:18px 20px;background:#101216;color:#f4f5f7;font:14px/1.5 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif}
nav{display:flex;gap:8px;margin-bottom:18px}
button{font:inherit;font-size:12.5px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);color:rgba(244,245,247,.88);padding:5px 12px;border-radius:8px;cursor:pointer}
button[aria-pressed=true]{background:#3b82f6;border-color:#3b82f6;color:#fff}
main{display:flex;justify-content:space-evenly;align-items:center;gap:28px;flex-wrap:wrap}
section{width:min(300px,92vw);text-align:center}
h2{margin:10px 0 0;font-size:12px;font-weight:500;color:rgba(235,238,245,.55)}
</style><body>
<nav><button data-switch="off">隐藏挂件</button><button data-switch="long">长提示</button><button data-switch="clean">隐藏界面</button></nav>
<main><section>${packet}<h2>拆红包</h2></section><section>${chat}<h2>聊天气泡</h2></section></main>
<script>document.querySelectorAll('button').forEach(b=>b.onclick=()=>b.setAttribute('aria-pressed',document.body.classList.toggle(b.dataset.switch)))</script></body></html>`
}

async function buildBubbleStripFromMaster(masterPngBuffer) {
  // Crop only the top overflow silhouette (ears / steam / tip, max ~18% height) so the chat bubble
  // never shows a shrunken duplicate face sitting on top of the larger bubble background crop.
  const trimmed = await sharp(masterPngBuffer).trim({ threshold: 10 }).png().toBuffer()
  const meta = await sharp(trimmed).metadata()
  const w = meta.width || 100
  const h = meta.height || 100
  const sliceH = Math.max(16, Math.round(h * 0.18))
  const topSlice = await sharp(trimmed)
    .extract({ left: 0, top: 0, width: w, height: sliceH })
    .resize({ width: 380, height: 84, fit: 'inside', withoutEnlargement: false })
    .png()
    .toBuffer()
  const sliceInfo = await sharp(topSlice).metadata()
  const left = Math.max(0, Math.round((480 - (sliceInfo.width || 0)) / 2))
  const top = Math.max(0, 96 - (sliceInfo.height || 0))
  const canvas = await sharp({
    create: { width: 480, height: 384, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  }).composite([{ input: topSlice, left, top }]).png().toBuffer()
  return encodePngUnderLimit(canvas, LAYER_LIMIT)
}

export async function packageWechatHongbao(masterRawBuffer, { matteColor } = {}) {
  const masterPng = await ensureTransparentMasterPng(masterRawBuffer)
  const trimmed = await sharp(masterPng).trim({ threshold: 10 }).toBuffer({ resolveWithObject: true })
  const ratio = (trimmed.info.width || 1) / (trimmed.info.height || 1)
  const matte = typeof matteColor === 'string' && /^#[0-9a-f]{6}$/i.test(matteColor)
    ? matteColor
    : await sampleEdgeMatteColor(masterPng)

  // Pad horizontally/vertically if ratio falls outside upstream splitObject's [0.78, 1.23] aspect band.
  let preparedMaster = masterPng
  const targetRatio = 1021 / 1734
  const stretch = targetRatio / ratio
  if (stretch <= 0.8 || stretch >= 1.2) {
    const newW = ratio > targetRatio ? trimmed.info.width : Math.round(trimmed.info.height * targetRatio)
    const newH = ratio > targetRatio ? Math.round(trimmed.info.width / targetRatio) : trimmed.info.height
    preparedMaster = await sharp({
      create: { width: Math.max(newW, trimmed.info.width), height: Math.max(newH, trimmed.info.height), channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    }).composite([{ input: trimmed.data, gravity: 'center' }]).png().toBuffer()
  }

  // Build one registered master canvas so cover (957x1278) and pendant overflow (1053x1746)
  // stay 100% pixel-aligned with zero blurry inward feather smearing over non-red art.
  const fitBox = [16, 6, 1021, 1734]
  const fitBuf = await sharp(preparedMaster)
    .resize(fitBox[2], fitBox[3], { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer()
  const full = await sharp({
    create: { width: 1053, height: 1746, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  }).composite([{ input: fitBuf, left: fitBox[0], top: fitBox[1] }]).png().toBuffer()

  const base = await sharp(full)
    .extract({ left: 48, top: 114, width: 957, height: 1278 })
    .flatten({ background: matte })
    .png()
    .toBuffer()

  const shade = 0.28
  const support = Buffer.alloc(957 * 1278 * 4)
  for (let y = 100; y < 653; y++) {
    for (let x = 32; x < 925; x++) {
      const q = Math.pow((x - 478) / 446, 4) + Math.pow((y - 375) / 263, 4)
      const i = (957 * y + x) * 4
      support[i] = 45; support[i + 1] = 8; support[i + 2] = 2
      support[i + 3] = Math.round(255 * shade * Math.max(0, 1 - q) ** 2)
    }
  }
  const backing = await sharp(base)
    .composite([{ input: support, raw: { width: 957, height: 1278, channels: 4 } }])
    .png()
    .toBuffer()
  const coverBuf = await encodeCoverJpeg(backing)

  const layer = await sharp(full).ensureAlpha().raw().toBuffer()
  for (let y = 0; y < 1746; y++) {
    for (let x = 0; x < 1053; x++) {
      // Strictly outer overflow around the red pocket (48..1005, 114..1698) plus a clean 8px seam.
      const keep = y < 122 || y >= 1690 || x < 56 || x >= 997
      if (!keep) layer.fill(0, (y * 1053 + x) * 4, (y * 1053 + x) * 4 + 4)
    }
  }
  const pendantBuf = await encodePngUnderLimit(
    await sharp(layer, { raw: { width: 1053, height: 1746, channels: 4 } }).png().toBuffer(),
    LAYER_LIMIT,
  )

  const bubbleBuf = await buildBubbleStripFromMaster(masterPng)
  const previewHtml = renderHongbaoPreview({ cover: coverBuf, pendant: pendantBuf, bubble: bubbleBuf }, 55)
  const studioPreviewHtml = renderStudioPreviewHtml({ cover: coverBuf, pendant: pendantBuf, bubble: bubbleBuf }, 55)
  const report = {
    template: '2026-11-30',
    matte,
    files: {
      '封面图.jpg': { width: 957, height: 1278, bytes: coverBuf.length },
      '封面挂件.png': { width: 1053, height: 1746, bytes: pendantBuf.length },
      '气泡挂件.png': { width: 480, height: 384, bytes: bubbleBuf.length },
    },
  }

  const zip = new JSZip()
  zip.file('upload/封面图.jpg', coverBuf)
  zip.file('upload/封面挂件.png', pendantBuf)
  zip.file('upload/气泡挂件.png', bubbleBuf)
  zip.file('preview.html', previewHtml)
  zip.file('report.json', JSON.stringify(report, null, 2))
  zip.file('说明.txt', '打开 upload 文件夹，把 封面图.jpg、封面挂件.png、气泡挂件.png 分别上传到微信红包封面后台同名栏位。preview.html 仅供本地预览，请用手机端复核遮挡并确认素材授权。')
  const zipBuf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } })

  return { masterPng, coverBuf, pendantBuf, bubbleBuf, previewHtml, studioPreviewHtml, report, zipBuf }
}

export function installWechatHongbaoTool(app, { dataDir, requireAuth, spendCredits, refundCredits, generateImage }) {
  const assetsDir = path.join(dataDir, 'wechat-hongbao-assets')
  const tasksFile = path.join(dataDir, 'wechat-hongbao-tasks.json')
  fs.mkdirSync(assetsDir, { recursive: true })

  let tasks = []
  try {
    if (fs.existsSync(tasksFile)) {
      const loaded = JSON.parse(fs.readFileSync(tasksFile, 'utf8'))
      if (Array.isArray(loaded)) tasks = loaded
    }
  } catch {
    tasks = []
  }

  function saveTasks() {
    const tmp = `${tasksFile}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(tasks), { mode: 0o600 })
    fs.renameSync(tmp, tasksFile)
  }

  let recoveredAny = false
  for (const task of tasks) {
    if (task.status === 'running') {
      let refundedOk = false
      if (task.chargedCredits > 0 && !task.refunded && task.creditReceipt) {
        try {
          const refundedUser = refundCredits(task.userId, task.chargedCredits, task.creditReceipt)
          refundedOk = Boolean(refundedUser)
        } catch { /* retry next boot */ }
      }
      task.status = 'failed'
      task.statusMessage = ''
      task.refunded = task.refunded || refundedOk
      task.error = `服务重启导致生成中断，${refundedOk ? '积分已退回，' : ''}请重新生成`
      task.updatedAt = Date.now()
      recoveredAny = true
    }
  }
  if (recoveredAny) {
    try { saveTasks() } catch { /* ignore */ }
  }

  function patchTask(id, updater) {
    tasks = tasks.map((item) => (item.id === id ? { ...updater(item), updatedAt: Date.now() } : item))
    saveTasks()
    return tasks.find((item) => item.id === id)
  }

  async function runTask(task, { prompt, referenceImage, matteColor }) {
    try {
      patchTask(task.id, (cur) => ({ ...cur, statusMessage: '正在生成异形红包透明母图…' }))
      const fullPrompt = [
        `用户创意：${prompt}`,
        referenceImage ? '严格参考上传图片中的主体形象、五官、毛色、服装、数量、比例和左右关系。' : '',
        WECHAT_HONGBAO_MASTER_SPEC,
        '排版关键：画面上方 20%–38% 高度中央必须留给微信昵称与祝福语，只放干净简洁的背景、天空或留白，不要把人物额头/眼睛放在这个区域！人物五官与主要动作放在画面 42%–72% 高度区间。',
        '重要：使用纯白或纯透明干净背景衬托独立异形主体轮廓，四周留足空白边距，方便程序精确抠出透明轮廓；严禁画矩形满框海报或圆角画框。',
      ].filter(Boolean).join('\n\n')

      const rawBuffer = await generateImage({
        prompt: fullPrompt,
        images: referenceImage ? [referenceImage] : [],
        aspectRatio: '9:16',
        removeBackground: true,
      })

      patchTask(task.id, (cur) => ({ ...cur, statusMessage: '正在按微信 2026-11-30 模板裁切三件套与生成试装预览…' }))
      const packaged = await packageWechatHongbao(rawBuffer, { matteColor })

      const prefix = `hb-${task.id}`
      const masterName = `${prefix}-master.png`
      const coverName = `${prefix}-cover.jpg`
      const pendantName = `${prefix}-pendant.png`
      const bubbleName = `${prefix}-bubble.png`
      const previewName = `${prefix}-preview.html`
      const studioPreviewName = `${prefix}-studio.html`
      const zipName = `${prefix}.zip`

      await Promise.all([
        fs.promises.writeFile(path.join(assetsDir, masterName), packaged.masterPng),
        fs.promises.writeFile(path.join(assetsDir, coverName), packaged.coverBuf),
        fs.promises.writeFile(path.join(assetsDir, pendantName), packaged.pendantBuf),
        fs.promises.writeFile(path.join(assetsDir, bubbleName), packaged.bubbleBuf),
        fs.promises.writeFile(path.join(assetsDir, previewName), packaged.previewHtml, 'utf8'),
        fs.promises.writeFile(path.join(assetsDir, studioPreviewName), packaged.studioPreviewHtml, 'utf8'),
        fs.promises.writeFile(path.join(assetsDir, zipName), packaged.zipBuf),
      ])

      patchTask(task.id, (cur) => ({
        ...cur,
        status: 'completed',
        statusMessage: '已生成',
        masterUrl: `/api/wechat-hongbao/assets/${masterName}`,
        coverUrl: `/api/wechat-hongbao/assets/${coverName}`,
        pendantUrl: `/api/wechat-hongbao/assets/${pendantName}`,
        bubbleUrl: `/api/wechat-hongbao/assets/${bubbleName}`,
        previewUrl: `/api/wechat-hongbao/assets/${studioPreviewName}`,
        standalonePreviewUrl: `/api/wechat-hongbao/assets/${previewName}`,
        zipUrl: `/api/wechat-hongbao/tasks/${task.id}/download`,
        report: packaged.report,
        error: null,
      }))
    } catch (error) {
      let refundedOk = false
      if (task.chargedCredits > 0) {
        try {
          const refundedUser = refundCredits(task.userId, task.chargedCredits, task.creditReceipt)
          refundedOk = Boolean(refundedUser)
        } catch { /* ignore */ }
      }
      patchTask(task.id, (cur) => ({
        ...cur,
        status: 'failed',
        statusMessage: '',
        refunded: refundedOk,
        error: `${error?.message || '微信异形红包生成失败，请稍后重试'}${refundedOk ? '（积分已退回）' : ''}`,
      }))
    }
  }

  app.use('/api/wechat-hongbao/assets', express.static(assetsDir, { fallthrough: false, maxAge: '7d' }))

  app.get('/api/wechat-hongbao/tasks', requireAuth, (req, res) => {
    const mine = tasks
      .filter((t) => t.userId === req.user.id)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 30)
    res.set('Cache-Control', 'no-store').json({
      tasks: mine,
      creditCost: WECHAT_HONGBAO_CREDIT_COST,
      chatSpec: WECHAT_HONGBAO_CHAT_SPEC,
    })
  })

  app.post('/api/wechat-hongbao/tasks', requireAuth, async (req, res, next) => {
    let chargedCredits = 0
    let creditReceipt = null
    try {
      const { prompt = '', referenceImage = '', matteColor = '' } = req.body || {}
      const cleanPrompt = String(prompt).trim()
      if (!cleanPrompt) return res.status(400).json({ error: '请输入微信异形红包的创意描述' })
      if (cleanPrompt.length > 1000) return res.status(400).json({ error: '描述最多 1000 字' })
      const cleanRef = isValidDataUrlImage(referenceImage) ? referenceImage : ''
      if (referenceImage && !cleanRef) return res.status(400).json({ error: '参考图格式不支持，请上传 PNG、JPG 或 WebP' })

      creditReceipt = {}
      const chargedUser = spendCredits(req.user.id, WECHAT_HONGBAO_CREDIT_COST, creditReceipt)
      chargedCredits = WECHAT_HONGBAO_CREDIT_COST

      const now = Date.now()
      const task = {
        id: randomUUID(),
        userId: req.user.id,
        prompt: cleanPrompt,
        hasReference: Boolean(cleanRef),
        status: 'running',
        statusMessage: '已入队，准备生成…',
        chargedCredits,
        creditReceipt,
        refunded: false,
        error: null,
        createdAt: now,
        updatedAt: now,
      }
      tasks.push(task)
      saveTasks()
      chargedCredits = 0

      void runTask(task, { prompt: cleanPrompt, referenceImage: cleanRef, matteColor })
      return res.status(202).json({ task, user: chargedUser })
    } catch (error) {
      if (chargedCredits > 0 && creditReceipt) {
        try { refundCredits(req.user.id, chargedCredits, creditReceipt) } catch { /* ignore */ }
      }
      next(error)
    }
  })

  app.get('/api/wechat-hongbao/tasks/:id/download', requireAuth, (req, res) => {
    const task = tasks.find((t) => t.id === req.params.id && t.userId === req.user.id)
    if (!task) return res.status(404).json({ error: '任务不存在' })
    const zipPath = path.join(assetsDir, `hb-${task.id}.zip`)
    if (!fs.existsSync(zipPath)) return res.status(404).json({ error: '上传包尚未生成或已过期' })
    return res.download(zipPath, `微信异形红包-${task.id.slice(0, 8)}.zip`)
  })

  app.delete('/api/wechat-hongbao/tasks/:id', requireAuth, (req, res) => {
    const idx = tasks.findIndex((t) => t.id === req.params.id && t.userId === req.user.id)
    if (idx === -1) return res.status(404).json({ error: '任务不存在' })
    const target = tasks[idx]
    if (target.status === 'running') {
      return res.status(409).json({ error: '任务仍在生成中，请等待完成后再删除' })
    }
    const [removed] = tasks.splice(idx, 1)
    saveTasks()
    const prefix = `hb-${removed.id}`
    for (const suffix of ['-master.png', '-cover.jpg', '-pendant.png', '-bubble.png', '-preview.html', '-studio.html', '.zip']) {
      fs.promises.rm(path.join(assetsDir, `${prefix}${suffix}`), { force: true }).catch(() => {})
    }
    return res.json({ ok: true })
  })
}
