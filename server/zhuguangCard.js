import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import express from 'express'
import sharp from 'sharp'
import { cleanChromaPixels } from './chromaMatte.js'
import { UNIFORM_IMAGE_MODEL, imageCreditCost } from '../shared/modelCredits.js'

export const ZHUGUANG_CARD_MODEL = UNIFORM_IMAGE_MODEL
export const ZHUGUANG_CARD_WIDTH = 1080
export const ZHUGUANG_CARD_HEIGHT = 620

const MAX_PHOTO_BYTES = 12 * 1024 * 1024
const MAX_TASKS_PER_USER = 60
const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/webp'])
const ASSET_NAME_RE = /^photo-[a-f0-9-]+\.(?:png|jpg|webp)$/i

export const ATTIRE_PRESETS = {
  'dark-suit': '身着深炭灰/藏青色剪裁利落的商务西装外套、内搭挺括白衬衫（男款配深色领带，女款可不系领带），胸前无多余文字徽章',
  'light-suit': '身着米白或浅燕麦色优雅修身职业西装外套、内搭白色打底衫，气质干练亲和',
  'white-shirt': '身着挺括纯白色长袖商务衬衫（不穿外套），领口整洁，精气神饱满',
}

function escapeXml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

function wrapCjkLines(text, maxUnitsPerLine, maxLines = 2) {
  const input = String(text || '').trim().replace(/\s+/g, ' ')
  if (!input) return []
  const lines = []
  let current = ''
  let units = 0
  for (const ch of input) {
    const weight = /[\x20-\x7e]/.test(ch) ? 0.56 : 1
    if (units + weight > maxUnitsPerLine && current) {
      lines.push(current)
      if (lines.length >= maxLines) {
        lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`
        return lines
      }
      current = ch
      units = weight
    } else {
      current += ch
      units += weight
    }
  }
  if (current) lines.push(current)
  return lines.slice(0, maxLines)
}

function parseImageDataUrl(dataUrl) {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(String(dataUrl || '').trim())
  if (!match) return null
  const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase()
  if (!ALLOWED_MIME.has(mime)) return null
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64')
  if (!buffer.length || buffer.length > MAX_PHOTO_BYTES) return null
  return { mime, buffer }
}

async function trimTransparentBounds(pngBuffer) {
  const { data, info } = await sharp(pngBuffer, { failOn: 'none' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let left = info.width
  let top = info.height
  let right = -1
  let bottom = -1
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * 4 + 3] > 24) {
        if (x < left) left = x
        if (x > right) right = x
        if (y < top) top = y
        if (y > bottom) bottom = y
      }
    }
  }
  if (right < left || bottom < top) return pngBuffer
  const padX = Math.max(4, Math.round((right - left + 1) * 0.03))
  const padTop = Math.max(4, Math.round((bottom - top + 1) * 0.03))
  const extractLeft = Math.max(0, left - padX)
  const extractTop = Math.max(0, top - padTop)
  const extractWidth = Math.min(info.width - extractLeft, right - left + 1 + padX * 2)
  const extractHeight = Math.min(info.height - extractTop, bottom - top + 1 + padTop)
  return sharp(pngBuffer).extract({ left: extractLeft, top: extractTop, width: extractWidth, height: extractHeight }).png().toBuffer()
}

export async function cutoutPortraitGreenScreen(rawBuffer) {
  const normalized = await sharp(rawBuffer, { failOn: 'none' }).rotate().ensureAlpha().png().toBuffer()
  const { data, info } = await sharp(normalized).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  cleanChromaPixels(data, [0, 255, 0], info.width, info.height)
  const keyed = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer()
  return trimTransparentBounds(keyed)
}

export async function composeZhuguangCard({
  portraitBuffer,
  tag = '标杆人物',
  title,
  subtitle,
  name,
  quote,
  width = ZHUGUANG_CARD_WIDTH,
  height = ZHUGUANG_CARD_HEIGHT,
}) {
  const safeTag = String(tag || '').trim().slice(0, 12)
  const safeTitle = String(title || '').trim().slice(0, 14)
  const safeName = String(name || '').trim().slice(0, 12)
  const subtitleLines = wrapCjkLines(subtitle, 16, 2)
  const quoteLines = wrapCjkLines(quote, 19, 3)

  const radius = 30
  const padX = 52
  const padTop = 44
  const fontStack = 'Noto Sans CJK SC, Noto Sans SC, PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif'

  const tagFontSize = 22
  const tagPadX = 16
  const tagHeight = 36
  const tagWidth = safeTag
    ? Math.min(200, Math.max(76, Math.round(safeTag.length * tagFontSize * 1.05 + tagPadX * 2)))
    : 0
  const titleX = safeTag ? padX + tagWidth + 16 : padX
  const titleY = padTop + 34

  const subStartY = padTop + 92
  const subLineHeight = 36
  const subEndY = subStartY + Math.max(1, subtitleLines.length) * subLineHeight

  const nameY = Math.max(210, subEndY + 28)
  const nameFontSize = 26
  const namePillW = Math.min(250, Math.max(132, Math.round(safeName.length * nameFontSize * 1.15 + 48)))
  const namePillH = 48

  const quoteStartY = nameY + namePillH + 44
  const quoteLineHeight = 38

  // 1. Background card + subtle gold rim + inner glow (transparent outside rx=30).
  const bgSvg = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <defs>
        <linearGradient id="cardBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#192B56"/>
          <stop offset="55%" stop-color="#111E3E"/>
          <stop offset="100%" stop-color="#0B142C"/>
        </linearGradient>
        <radialGradient id="goldGlow" cx="0.82" cy="0.18" r="0.65">
          <stop offset="0%" stop-color="#E5B975" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#E5B975" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="rimGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#F1D096" stop-opacity="0.58"/>
          <stop offset="50%" stop-color="#7C93C9" stop-opacity="0.24"/>
          <stop offset="100%" stop-color="#E5B975" stop-opacity="0.5"/>
        </linearGradient>
        <linearGradient id="nameGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#DFB172"/>
          <stop offset="100%" stop-color="#B98448"/>
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="${width - 3}" height="${height - 3}" rx="${radius}" fill="url(#cardBg)" stroke="url(#rimGrad)" stroke-width="2.5"/>
      <rect x="1.5" y="1.5" width="${width - 3}" height="${height - 3}" rx="${radius}" fill="url(#goldGlow)"/>
      <line x1="${padX}" y1="${padTop + 62}" x2="${Math.round(width * 0.52)}" y2="${padTop + 62}" stroke="#E5B975" stroke-opacity="0.22" stroke-width="1.5"/>

      ${safeTag ? `
        <rect x="${padX}" y="${padTop + 4}" width="${tagWidth}" height="${tagHeight}" rx="10" fill="#E5B975" fill-opacity="0.18" stroke="#E5B975" stroke-opacity="0.55" stroke-width="1.2"/>
        <text x="${padX + Math.round(tagWidth / 2)}" y="${padTop + 29}" font-family="${fontStack}" font-size="${tagFontSize}" font-weight="600" fill="#F5D79E" text-anchor="middle">${escapeXml(safeTag)}</text>
      ` : ''}

      <text x="${titleX}" y="${titleY}" font-family="${fontStack}" font-size="40" font-weight="700" fill="#FFFFFF">${escapeXml(safeTitle)}</text>

      ${subtitleLines.map((line, i) => `
        <text x="${padX}" y="${subStartY + i * subLineHeight}" font-family="${fontStack}" font-size="25" font-weight="400" fill="#CBD5E1">${escapeXml(line)}</text>
      `).join('')}

      <rect x="${padX}" y="${nameY}" width="${namePillW}" height="${namePillH}" rx="10" fill="url(#nameGrad)"/>
      <text x="${padX + Math.round(namePillW / 2)}" y="${nameY + 33}" font-family="${fontStack}" font-size="${nameFontSize}" font-weight="700" fill="#17120B" text-anchor="middle">${escapeXml(safeName)}</text>

      ${quoteLines.map((line, i) => `
        <text x="${padX}" y="${quoteStartY + i * quoteLineHeight}" font-family="${fontStack}" font-size="26" font-weight="500" fill="#F1F5F9">${escapeXml(line)}</text>
      `).join('')}
    </svg>
  `)

  // 2. Fit portrait cutout cleanly into right side (bottom-aligned to card bottom).
  const portraitAreaW = Math.round(width * 0.44)
  const portraitAreaH = Math.round(height * 0.90)
  const trimmedPortrait = await trimTransparentBounds(portraitBuffer)
  const fittedPortrait = await sharp(trimmedPortrait, { failOn: 'none' })
    .resize(portraitAreaW, portraitAreaH, { fit: 'inside', withoutEnlargement: false })
    .png()
    .toBuffer()
  const pMeta = await sharp(fittedPortrait).metadata()
  const portraitLeft = Math.round(width - portraitAreaW * 0.52 - (pMeta.width || 0) / 2) - 18
  const portraitTop = height - (pMeta.height || 0) - 2

  const composited = await sharp({
    create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([
      { input: bgSvg, left: 0, top: 0 },
      { input: fittedPortrait, left: Math.max(Math.round(width * 0.48), portraitLeft), top: Math.max(12, portraitTop) },
    ])
    .png()
    .toBuffer()

  // 3. Clip the entire composition to the exact rounded-rectangle mask so bottom edge of portrait never spills outside rx=30.
  const maskSvg = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <rect x="0" y="0" width="${width}" height="${height}" rx="${radius}" fill="#ffffff"/>
    </svg>
  `)
  return sharp(composited)
    .composite([{ input: maskSvg, blend: 'dest-in' }])
    .png({ compressionLevel: 7 })
    .toBuffer()
}

export function installZhuguangCard(app, {
  dataDir,
  requireAuth,
  spendCredits,
  refundCredits,
  generatePortraitImage,
}) {
  const assetsDir = path.join(dataDir, 'zhuguang-card-assets')
  const tasksFile = path.join(dataDir, 'zhuguang-card-tasks.json')
  fs.mkdirSync(assetsDir, { recursive: true })

  let tasks = []
  if (fs.existsSync(tasksFile)) {
    try {
      const loaded = JSON.parse(fs.readFileSync(tasksFile, 'utf8'))
      if (Array.isArray(loaded)) {
        let mutated = false
        tasks = loaded.map((task) => {
          if (task.status === 'running') {
            mutated = true
            if (task.chargedCredits > 0 && !task.refunded && task.userId) {
              try { refundCredits(task.userId, task.chargedCredits, task.creditReceipt) } catch { /* best-effort */ }
            }
            return {
              ...task,
              status: 'failed',
              statusMessage: '',
              error: '服务重启导致生成中断，积分已退回，请重新生成',
              refunded: true,
              updatedAt: Date.now(),
            }
          }
          return task
        })
        if (mutated) saveTasks()
      }
    } catch {
      tasks = []
    }
  }

  function saveTasks() {
    fs.writeFileSync(`${tasksFile}.next`, JSON.stringify(tasks), { mode: 0o600 })
    fs.renameSync(`${tasksFile}.next`, tasksFile)
  }

  function patchTask(taskId, transform) {
    tasks = tasks.map((item) => (item.id === taskId ? { ...transform(item), updatedAt: Date.now() } : item))
    saveTasks()
    return tasks.find((item) => item.id === taskId)
  }

  function publicTask(task) {
    const copy = { ...task }
    delete copy.userId
    delete copy.creditReceipt
    return copy
  }

  async function executeCardTask(task, sourcePhotoBuffer, photoDataUrl) {
    try {
      let portraitBuffer = sourcePhotoBuffer
      if (task.portraitMode === 'ai') {
        patchTask(task.id, (current) => ({ ...current, statusMessage: '正在生成统一棚拍职业半身照并自动抠图…' }))
        const attireDesc = ATTIRE_PRESETS[task.attire] || ATTIRE_PRESETS['dark-suit']
        const prompt = [
          '严格保持参考图人物的真实五官、脸型、年龄、发型和眼镜等个人特征，不磨皮、不换脸。',
          '拍摄半身正面微侧商业职业照（拍到腰胯以上，双手自然交叉或抱臂自信微笑），',
          `${attireDesc}。`,
          '纯正均匀的亮绿色（#00ff00）无缝摄影棚背景，均匀柔和商业棚拍光，人物边缘清晰无绿色反光、无文字、无水印。',
        ].join('')
        const rawAiBuffer = await generatePortraitImage({
          model: ZHUGUANG_CARD_MODEL,
          prompt,
          images: [photoDataUrl],
          ratio: '3:4',
          size: '864x1152',
          quality: 'high',
        })
        portraitBuffer = await cutoutPortraitGreenScreen(rawAiBuffer)
      } else {
        patchTask(task.id, (current) => ({ ...current, statusMessage: '正在合成透明底人物卡片…' }))
      }

      const cardBuffer = await composeZhuguangCard({
        portraitBuffer,
        tag: task.tag,
        title: task.title,
        subtitle: task.subtitle,
        name: task.name,
        quote: task.quote,
      })

      const fileName = `card-${task.id}.png`
      await fs.promises.writeFile(path.join(assetsDir, fileName), cardBuffer)

      patchTask(task.id, (current) => ({
        ...current,
        status: 'completed',
        statusMessage: '透明背景人物卡片已生成',
        cardUrl: `/api/zhuguang-card/assets/${fileName}`,
        error: null,
      }))
    } catch (error) {
      let refundedOk = false
      if (task.chargedCredits > 0) {
        try {
          const refundedUser = refundCredits(task.userId, task.chargedCredits, task.creditReceipt)
          refundedOk = Boolean(refundedUser)
        } catch { /* best-effort */ }
      }
      patchTask(task.id, (current) => ({
        ...current,
        status: 'failed',
        statusMessage: '',
        refunded: refundedOk,
        error: `${error?.message || '生成失败，请稍后重试'}${refundedOk ? '（积分已退回）' : ''}`,
      }))
    }
  }

  app.use('/api/zhuguang-card/assets', express.static(assetsDir, { fallthrough: false, maxAge: '7d' }))

  app.get('/api/zhuguang-card/tasks', requireAuth, (req, res) => {
    const userTasks = tasks
      .filter((item) => item.userId === req.user.id)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, MAX_TASKS_PER_USER)
      .map(publicTask)
    res.set('Cache-Control', 'no-store').json({
      tasks: userTasks,
      aiCreditCost: imageCreditCost(ZHUGUANG_CARD_MODEL),
    })
  })

  app.post('/api/zhuguang-card/tasks', requireAuth, async (req, res, next) => {
    let chargedCredits = 0
    const creditReceipt = {}
    try {
      const tag = String(req.body?.tag || '').trim().slice(0, 12)
      const title = String(req.body?.title || '').trim()
      const subtitle = String(req.body?.subtitle || '').trim()
      const name = String(req.body?.name || '').trim()
      const quote = String(req.body?.quote || '').trim()
      const portraitMode = req.body?.portraitMode === 'direct' ? 'direct' : 'ai'
      const attire = Object.hasOwn(ATTIRE_PRESETS, req.body?.attire) ? req.body.attire : 'dark-suit'
      const photo = String(req.body?.photo || '').trim()

      if (!title || !name) return res.status(400).json({ error: '标题和姓名为必填项' })
      if (title.length > 14 || name.length > 12 || subtitle.length > 48 || quote.length > 72) {
        return res.status(400).json({ error: '标题限14字、姓名限12字、副标题限48字、点评限72字' })
      }
      if (!photo) return res.status(400).json({ error: '请先上传人物照片' })

      let photoBuffer
      let photoAssetUrl
      let photoDataUrl
      if (photo.startsWith('/api/zhuguang-card/assets/')) {
        const assetName = path.basename(photo)
        if (!ASSET_NAME_RE.test(assetName)) return res.status(400).json({ error: '照片文件无效，请重新上传' })
        const ownsPhoto = tasks.some((t) => t.userId === req.user.id && t.photoUrl === `/api/zhuguang-card/assets/${assetName}`)
        const photoPath = path.join(assetsDir, assetName)
        if (!ownsPhoto || !fs.existsSync(photoPath)) return res.status(400).json({ error: '原照片已不可用，请重新上传' })
        photoBuffer = await fs.promises.readFile(photoPath)
        photoAssetUrl = `/api/zhuguang-card/assets/${assetName}`
        photoDataUrl = `data:image/png;base64,${photoBuffer.toString('base64')}`
      } else {
        const parsed = parseImageDataUrl(photo)
        if (!parsed) return res.status(400).json({ error: '照片仅支持 12MB 以内的 PNG、JPG 或 WebP 图片' })
        photoBuffer = await sharp(parsed.buffer, { failOn: 'none' }).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).png().toBuffer()
        const fileName = `photo-${randomUUID()}.png`
        await fs.promises.writeFile(path.join(assetsDir, fileName), photoBuffer)
        photoAssetUrl = `/api/zhuguang-card/assets/${fileName}`
        photoDataUrl = `data:image/png;base64,${photoBuffer.toString('base64')}`
      }

      const cost = portraitMode === 'ai' ? imageCreditCost(ZHUGUANG_CARD_MODEL) : 0
      const chargedUser = cost > 0 ? spendCredits(req.user.id, cost, creditReceipt) : req.user
      chargedCredits = cost

      const task = {
        id: randomUUID(),
        userId: req.user.id,
        tag,
        title,
        subtitle,
        name,
        quote,
        portraitMode,
        attire,
        photoUrl: photoAssetUrl,
        cardUrl: '',
        chargedCredits: cost,
        refunded: false,
        creditReceipt,
        status: 'running',
        statusMessage: portraitMode === 'ai' ? '正在初始化职业照生成与卡片合成…' : '正在合成透明底卡片…',
        error: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }

      tasks = [task, ...tasks].slice(0, 500)
      saveTasks()
      chargedCredits = 0

      setImmediate(() => {
        void executeCardTask(task, photoBuffer, photoDataUrl)
      })

      res.status(202).json({ task: publicTask(task), user: chargedUser })
    } catch (error) {
      if (chargedCredits > 0) {
        try { refundCredits(req.user.id, chargedCredits, creditReceipt) } catch { /* best-effort */ }
      }
      next(error)
    }
  })

  app.delete('/api/zhuguang-card/tasks/:id', requireAuth, (req, res) => {
    const target = tasks.find((item) => item.id === req.params.id && item.userId === req.user.id)
    if (!target) return res.status(404).json({ error: '任务不存在或无权删除' })
    if (target.status === 'running') return res.status(409).json({ error: '正在生成中的任务暂不支持删除' })
    tasks = tasks.filter((item) => item.id !== target.id)
    saveTasks()
    res.json({ ok: true })
  })

  app.delete('/api/zhuguang-card/tasks', requireAuth, (req, res) => {
    tasks = tasks.filter((item) => item.userId !== req.user.id || item.status === 'running')
    saveTasks()
    res.json({ ok: true })
  })

  return {
    getTasks: () => tasks,
  }
}
