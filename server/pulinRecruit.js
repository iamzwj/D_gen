import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import express from 'express'
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'
import { UNIFORM_IMAGE_MODEL, imageCreditCost } from '../shared/modelCredits.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MATERIAL_DIR = path.join(__dirname, 'material-library')
const RECRUIT_LONG_DIR = path.join(MATERIAL_DIR, 'pulin-recruit')
const PUBLIC_DIR = path.join(__dirname, '..', 'public')

export const PULIN_RECRUIT_MODEL = UNIFORM_IMAGE_MODEL
export const PULIN_RECRUIT_POSTER_COUNT = 3
export const PULIN_RECRUIT_RATIO = '1:1'
export const PULIN_RECRUIT_SIZE = '1024x1024'

const MAX_QR_BYTES = 10 * 1024 * 1024
const MAX_TASKS_PER_USER = 50
const ALLOWED_QR_MIME = new Set(['image/png', 'image/jpeg', 'image/webp'])
const ASSET_NAME_RE = /^qr-[a-f0-9-]+\.(?:png|jpg|webp)$/i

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

export function fallbackRecruitPlans(city) {
  const safeCity = String(city || '').trim() || '本城'
  const teamUniform =
    '画面必须出现 3 到 4 名阳光青春的现代年轻职场人（男青年与女青年自然搭配，风格统一、自然温和的哑光商业 3D 角色质感，细腻织物布料纹理与柔和自然肤质，眼神真诚有神、笑容自然克制，严禁油腻高光塑料皮肤/过度磨皮/夸张张嘴假笑的廉价 AI 感，严禁豆豆眼，严禁半写实半卡通混搭，不使用任何固定 IP 形象）。【构图与留白铁律】采用舒展的广角中景构图（人物整体占画面约 55%–65%，头顶上方留出约 22%–28% 的开阔天空/环境空间，左右留出舒适呼吸感，切勿塞满画面或裁切手脚）；严禁排排站合影，人物具有轻盈自然的前后景深与互动动态（如挥手致意、轻跃、击掌、迈步向前、微笑比赞）。【着装铁律（严格复刻所附两张参考图）】全员统一穿着合身黑色西装外套 + 干净白色衬衫 + 黑色西裤/黑色半身裙：男青年领带严格复刻参考图 2（浅橙色行政长领带，收在西装 V 领口内，禁止领花或蝴蝶结）；女青年领花严格复刻参考图 1（朴邻标准柔和浅蜜桃橙色素面双尖短领花，两片宽短尖尾上下交叠下垂、位于西装翻领内侧，严禁画成横向蝴蝶结双耳、长领带或丝巾）；两张参考图仅用于领花与领带样式，不要复制参考图的人脸或背景。严禁不穿西装外套，严禁穿马甲背心，严禁蓝/黑/灰/红领带，严禁老年人背影。'
  const commonTail =
    `${teamUniform}画面严格使用简体中文，严禁出现任何英文单词或英文字母；画面内建筑、门头招牌、玻璃窗、胸牌、文件夹和衣物上严禁出现任何“朴邻”/“Pulin”相关 Logo、图标、门牌字样或品牌标志（官方 Logo 会由系统后期统一叠加在左上角）；左上角（宽约30%、高约10%）保持明亮干净；底部不要绘制任何二维码、电话号码、岗位卡片、标题文字或地址。正方形 1:1 构图，主体人物舒展置于中上部，阳光自然通透、高端品牌商业插画质感（克制柔光、哑光材质、真实自然阴影，拒绝塑料 AI 感）。`
  return [
    {
      title: '城市地标活力版',
      headline: `扎根${safeCity} 朴邻诚聘`,
      prompt: `「朴邻」${safeCity}城市特色招聘团队主视觉（1:1）。舒展的广角低机位中景视角！开阔明亮的湛蓝天空下（上方留足天空呼吸感），3–4 名阳光青春的哑光商业 3D 男青年与女青年朝前轻快迈步挥手（前后错落有层次，笑容自然真诚），背景是${safeCity}标志性现代城市地标天际线与柔和自然阳光。${commonTail}`,
    },
    {
      title: '品质社区暖心版',
      headline: `加入朴邻 职等你来`,
      prompt: `「朴邻」${safeCity}品质社区招聘团队主视觉（1:1）。舒展的斜侧中景跟拍视角！阳光洒满的${safeCity}现代高端社区林荫步道与暖橙色玻璃建筑前（门头和玻璃保持纯色干净无文字无 Logo，留足环境空间），3–4 名阳光青春的哑光商业 3D 男青年与女青年迎面走来、自然微笑挥手互动（柔和浅景深）。${commonTail}`,
    },
    {
      title: '成长晋升精英版',
      headline: `高能舞台 薪火相传`,
      prompt: `「朴邻」${safeCity}职场成长招聘团队主视觉（1:1）。舒展的广角中景透视构图！明快现代的暖橙与米白立体阶梯空间（不要城市高楼天际线，留足空间呼吸感），3–4 名阳光青春的哑光商业 3D 男青年与女青年错落分布在台阶上（微笑竖赞、轻快击掌、步伐轻盈），自然清爽有高级感。${commonTail}`,
    },
  ]
}

export async function planCityRecruitPosters({ city, complete }) {
  const fallback = fallbackRecruitPlans(city)
  if (typeof complete !== 'function') return fallback
  try {
    const raw = await complete([
      {
        role: 'system',
        content: [
          '你是朴邻（万科物业自营房屋租售服务品牌）的资深视觉策划师。',
          '请根据用户输入的中国城市名称，为「朴邻招聘海报」策划 3 套风格明显差异化、带有城市特色元素的 1:1 正方形团队招聘主视觉生图提示词。',
          '品牌规范：品牌名必须为「朴邻」，主色为暖橙色，不使用任何固定 IP 形象，直接描绘原创现代 3D 卡通男青年与女青年。',
          '每条 prompt 必须严格满足：',
          '1）必须出现 3–4 名阳光青春的现代年轻职场人（男女搭配，风格完全统一，自然温和的哑光商业 3D 质感，细腻布料纹理与柔和自然肤质，眼神真诚、笑容自然克制，严禁油腻高光塑料皮肤/夸张假笑的廉价 AI 感，严禁豆豆眼，严禁半写实混搭）；采用舒展的广角中景构图（人物占画面约 55%–65%，头顶留出约 22%–28% 开阔天空/空间呼吸感，切勿塞满画面）；保留轻盈自然的动态与前后景深（挥手、轻跃、击掌、迈步），严禁排排站合影！',
          '2）所有人物必须统一着装并严格复刻所附参考图：合身黑色西装外套 + 干净白色衬衫 + 黑色西裤/黑色半身裙；男青年领带复刻参考图2（浅橙色行政长领带，收在西装 V 领口内）；女青年领花复刻参考图1（柔和浅蜜桃橙色素面双尖短领花，位于西装翻领内侧，严禁横向蝴蝶结）；严禁不穿西装外套，严禁穿马甲，严禁蓝/黑/红领带；',
          '3）全部使用简体中文，严禁在画面内建筑、门头招牌、玻璃、胸牌、文件夹或衣物上绘制任何「朴邻」/「Pulin」相关 Logo、品牌文字或图标（官方 Logo 会由系统后期统一叠加在左上角）；同时严禁出现英文、二维码、电话、地址、标题大字或岗位卡片；',
          '4）左上角保持干净便于叠加官方 Logo；',
          '5）3 套风格必须显著不同：城市地标活力版（含该城真实地标）、品质社区暖心版（现代社区/门店外观）、成长晋升精英版（明亮暖橙与米白几何/办公空间，不要城市天际线）。',
          '严格只返回 JSON 对象，不要 markdown 代码块，格式：{"plans":[{"title":"风格名","headline":"中文主标题","prompt":"完整中文生图提示词"}]}',
        ].join('\n'),
      },
      {
        role: 'user',
        content: `城市：${city}\n请输出 3 套差异化的朴邻团队招聘主视觉策划方案（JSON）。`,
      },
    ])
    const cleaned = String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
    const parsed = JSON.parse(cleaned)
    const plans = Array.isArray(parsed?.plans) ? parsed.plans : []
    if (plans.length < PULIN_RECRUIT_POSTER_COUNT) return fallback
    const valid = plans.slice(0, PULIN_RECRUIT_POSTER_COUNT).map((item, idx) => {
      const prompt = String(item?.prompt || '').trim()
      if (prompt.length < 30) return fallback[idx]
      const guardrail = '【铁律】画面必须有3-4名阳光青春的现代年轻职场人（自然温和的哑光商业3D质感、柔和自然肤质、真实织物纹理、自然克制微笑，严禁油腻塑料反光/过度磨皮/夸张假笑AI感，严禁豆豆眼与半写实混搭）；舒展广角中景构图（人物占画面55%-65%、上方留22%-28%呼吸空间，切勿塞满画面），保留轻盈动态与前后景深，严禁排排站；全员穿合身黑色西装外套+白色衬衫+黑色下装；男青年领带严格复刻参考图2（浅橙色长领带，收在西装V领口内）；女青年领花严格复刻参考图1（柔和浅蜜桃橙色素面双尖短领花，位于西装翻领内侧，严禁横向蝴蝶结）；两张参考图仅参考领花与领带；严禁马甲及蓝/黑/红领带，严禁老年人；严禁在门头/建筑/胸牌/衣物上画任何朴邻/Pulin Logo或文字；左上角留空，不画标题/二维码/电话/地址。'
      return {
        title: String(item?.title || fallback[idx].title).trim().slice(0, 24),
        headline: String(item?.headline || fallback[idx].headline).trim().slice(0, 32),
        prompt: `${prompt}\n${guardrail}`,
      }
    })
    return valid
  } catch (error) {
    console.warn('pulin-recruit-plan-fallback:', error?.message || error)
    return fallback
  }
}

async function topLeftLuminance(imageBuffer, width, height) {
  const regionWidth = Math.max(16, Math.round(width * 0.34))
  const regionHeight = Math.max(16, Math.round(height * 0.12))
  const regionBuf = await sharp(imageBuffer)
    .extract({ left: 0, top: 0, width: Math.min(regionWidth, width), height: Math.min(regionHeight, height) })
    .toBuffer()
  const stats = await sharp(regionBuf).stats()
  const [r, g, b] = stats.channels.map((ch) => ch.mean)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export async function composePulinRecruitPoster({
  posterBuffer,
  qrBuffer,
  city,
  phoneNumber,
  address,
  logoPath = path.join(RECRUIT_LONG_DIR, 'logo.png'),
  titlePath = path.join(RECRUIT_LONG_DIR, 'title.png'),
  jobsPath = path.join(RECRUIT_LONG_DIR, 'jobs.png'),
  footerPath = path.join(RECRUIT_LONG_DIR, 'footer.jpg'),
}) {
  const width = 1024
  const heroMaxHeight = 960
  const rotatedBuf = await sharp(posterBuffer, { failOn: 'none' }).rotate().toBuffer()
  const baseMeta = await sharp(rotatedBuf, { failOn: 'none' }).metadata()
  const srcW = baseMeta.width || width
  const srcH = baseMeta.height || 1024
  const scaledHeroH = Math.round((srcH * width) / srcW)
  const heroHeight = Math.min(heroMaxHeight, scaledHeroH)
  const cropTop = Math.round((scaledHeroH - heroHeight) * 0.2)
  const heroBuf = await sharp(rotatedBuf, { failOn: 'none' })
    .resize(width, scaledHeroH, { fit: 'cover' })
    .extract({ left: 0, top: cropTop, width, height: heroHeight })
    .png()
    .toBuffer()

  const hasLongAssets = fs.existsSync(titlePath) && fs.existsSync(jobsPath) && fs.existsSync(footerPath)
  if (!hasLongAssets) {
    // Fallback if template assets are missing
    return heroBuf
  }

  // 1. Top-left logo (图一) flush in the top-left corner.
  const logoBuf = fs.existsSync(logoPath)
    ? await sharp(logoPath).resize({ width: 260 }).png().toBuffer()
    : null

  // 2. Title graphic (图二) slightly overlapping the hero bottom edge on vibrant orange.
  const titleWidth = 940
  const titleResized = await sharp(titlePath).resize({ width: titleWidth }).png().toBuffer()
  const titleMeta = await sharp(titleResized).metadata()
  const titleHeight = titleMeta.height || 532

  // 3. Job info & benefits card (图三) directly below the title.
  const jobsWidth = 928
  const jobsResized = await sharp(jobsPath).resize({ width: jobsWidth }).png().toBuffer()
  const jobsMeta = await sharp(jobsResized).metadata()
  const jobsHeight = jobsMeta.height || 1326

  // 4. Footer bar (图四) at the very bottom, with dynamic phone, address & uploaded QR overlaid.
  const footerHeight = 304
  const footerBase = await sharp(footerPath).resize(width, footerHeight, { fit: 'fill' }).png().toBuffer()
  const fontStack = 'Noto Sans CJK SC, Noto Sans SC, PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif'
  const safePhone = String(phoneNumber || '').trim()
  const addressLines = wrapCjkLines(address, 13, 2)

  // Mask placeholder text and left QR slot with the exact footer orange (#F9781C).
  const footerOverlaySvg = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${footerHeight}">
      <rect x="34" y="124" width="562" height="148" fill="#F9781C"/>
      <text x="48" y="164" font-family="${fontStack}" font-size="31" font-weight="600" fill="#1C1917">联系电话：${escapeXml(safePhone)}</text>
      <text x="48" y="214" font-family="${fontStack}" font-size="31" font-weight="600" fill="#1C1917">工作地址：${escapeXml(addressLines[0] || '')}</text>
      ${addressLines[1] ? `<text x="203" y="254" font-family="${fontStack}" font-size="28" font-weight="500" fill="#1C1917">${escapeXml(addressLines[1])}</text>` : ''}
      <rect x="622" y="26" width="172" height="172" rx="4" fill="#FFFFFF"/>
    </svg>
  `)
  const qrSize = 160
  const qrFitted = await sharp(qrBuffer, { failOn: 'none' })
    .rotate()
    .resize(qrSize, qrSize, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .flatten({ background: '#ffffff' })
    .png()
    .toBuffer()
  const footerFadeTopSvg = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="22">
      <defs>
        <linearGradient id="footerTopFade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#F9781C" stop-opacity="1"/>
          <stop offset="100%" stop-color="#F9781C" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${width}" height="22" fill="url(#footerTopFade)"/>
    </svg>
  `)
  const footerComposed = await sharp(footerBase)
    .composite([
      { input: footerFadeTopSvg, left: 0, top: 0 },
      { input: footerOverlaySvg, left: 0, top: 0 },
      { input: qrFitted, left: 628, top: 32 },
    ])
    .png()
    .toBuffer()

  // Calculate seamless vertical layout coordinates (tight, punchy rhythm matching reference).
  const heroFadeHeight = 160
  const titleTop = heroHeight - 108
  const jobsTop = titleTop + titleHeight - 28
  const footerTop = jobsTop + jobsHeight + 24
  const totalHeight = footerTop + footerHeight

  // Vibrant seamless Pulin orange background (#F9781C) connecting straight into footer.jpg.
  const bgSvg = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${totalHeight}">
      <defs>
        <linearGradient id="bodyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FA842B"/>
          <stop offset="30%" stop-color="#F9781C"/>
          <stop offset="100%" stop-color="#F9781C"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${width}" height="${totalHeight}" fill="url(#bodyGrad)"/>
    </svg>
  `)

  // Smooth eased fade on the bottom edge of the hero into vibrant Pulin orange (#FA842B).
  const heroFadeSvg = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${heroFadeHeight}">
      <defs>
        <linearGradient id="heroFade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FA842B" stop-opacity="0"/>
          <stop offset="35%" stop-color="#FA842B" stop-opacity="0.14"/>
          <stop offset="62%" stop-color="#FA842B" stop-opacity="0.45"/>
          <stop offset="84%" stop-color="#FA842B" stop-opacity="0.82"/>
          <stop offset="100%" stop-color="#FA842B" stop-opacity="1"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${width}" height="${heroFadeHeight}" fill="url(#heroFade)"/>
    </svg>
  `)

  const composites = [
    { input: heroBuf, left: 0, top: 0 },
    { input: heroFadeSvg, left: 0, top: Math.max(0, heroHeight - heroFadeHeight) },
    ...(logoBuf ? [{ input: logoBuf, left: 0, top: 0 }] : []),
    { input: jobsResized, left: Math.round((width - jobsWidth) / 2), top: jobsTop },
    { input: titleResized, left: Math.round((width - titleWidth) / 2), top: titleTop },
    { input: footerComposed, left: 0, top: footerTop },
  ]

  return sharp(bgSvg)
    .composite(composites)
    .png({ compressionLevel: 7 })
    .toBuffer()
}

function parseImageDataUrl(dataUrl) {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(String(dataUrl || '').trim())
  if (!match) return null
  const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase()
  if (!ALLOWED_QR_MIME.has(mime)) return null
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64')
  if (!buffer.length || buffer.length > MAX_QR_BYTES) return null
  return { mime, buffer }
}

export function installPulinRecruit(app, {
  dataDir,
  requireAuth,
  spendCredits,
  refundCredits,
  complete,
  generatePosterImage,
  xiaojiePath = path.join(MATERIAL_DIR, 'xiaojie.png'),
  logoColorPath = path.join(MATERIAL_DIR, 'pulin-color.png'),
  logoWhitePath = path.join(MATERIAL_DIR, 'pulin-white.png'),
}) {
  const assetsDir = path.join(dataDir, 'pulin-recruit-assets')
  const tasksFile = path.join(dataDir, 'pulin-recruit-tasks.json')
  fs.mkdirSync(assetsDir, { recursive: true })

  let tasks = []
  if (fs.existsSync(tasksFile)) {
    try {
      const loaded = JSON.parse(fs.readFileSync(tasksFile, 'utf8'))
      if (Array.isArray(loaded)) {
        // Recover interrupted tasks left running across a restart.
        let mutated = false
        tasks = loaded.map((task) => {
          if (task.status === 'running') {
            mutated = true
            const succeededCount = (task.posters || []).filter((p) => p.status === 'succeeded').length
            const unrefundedCount = Math.max(0, (task.posterCount || PULIN_RECRUIT_POSTER_COUNT) - succeededCount - (task.refundedCount || 0))
            let refundedDelta = 0
            if (unrefundedCount > 0 && task.creditCostPerPoster > 0 && task.userId) {
              try {
                const refundedUser = refundCredits(task.userId, unrefundedCount * task.creditCostPerPoster, task.creditReceipt, (task.refundedCount || 0) * task.creditCostPerPoster)
                if (refundedUser) refundedDelta = unrefundedCount
              } catch { /* best-effort */ }
            }
            return {
              ...task,
              status: succeededCount > 0 ? 'completed' : 'failed',
              statusMessage: succeededCount > 0 ? `服务重启前已完成 ${succeededCount} 张海报` : '',
              error: succeededCount > 0 ? null : `服务重启导致生成中断，${refundedDelta > 0 ? '积分已退回，' : ''}请重新生成`,
              refundedCount: (task.refundedCount || 0) + refundedDelta,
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

  let xiaojieDataUrlCache = null
  function getXiaojieDataUrl() {
    if (xiaojieDataUrlCache) return xiaojieDataUrlCache
    if (!fs.existsSync(xiaojiePath)) return null
    const buf = fs.readFileSync(xiaojiePath)
    xiaojieDataUrlCache = `data:image/png;base64,${buf.toString('base64')}`
    return xiaojieDataUrlCache
  }

  async function executeRecruitWorkflow(task, qrBuffer) {
    const markNode = (nodeTitle, statusMessage) => {
      patchTask(task.id, (current) => ({
        ...current,
        statusMessage,
        completedNodes: current.completedNodes.includes(nodeTitle) ? current.completedNodes : [...current.completedNodes, nodeTitle],
      }))
    }

    try {
      markNode('解析城市与岗位信息', '正在结合城市特色策划 3 套朴邻招聘海报…')
      const plans = await planCityRecruitPosters({ city: task.city, complete })
      markNode('策划 3 套城市特色海报', '正在并行生成 3 张城市特色招聘海报画面…')

      patchTask(task.id, (current) => ({
        ...current,
        posters: plans.map((plan, index) => ({
          index,
          title: plan.title,
          headline: plan.headline,
          status: 'running',
          url: '',
          thumbnailUrl: '',
          error: '',
        })),
      }))

      const readPublicPngDataUrl = (fileName) => {
        try {
          const full = path.join(PUBLIC_DIR, fileName)
          if (fs.existsSync(full)) return `data:image/png;base64,${fs.readFileSync(full).toString('base64')}`
        } catch { /* ignore */ }
        return null
      }
      const refImages = [
        readPublicPngDataUrl('pulin-collar-reference.png'),
        readPublicPngDataUrl('pulin-tie-reference.png'),
      ].filter(Boolean)

      let finishedImages = 0
      const results = await Promise.allSettled(
        plans.map(async (plan, index) => {
          const rawPosterBuffer = await generatePosterImage({
            model: PULIN_RECRUIT_MODEL,
            prompt: plan.prompt,
            images: refImages,
            ratio: PULIN_RECRUIT_RATIO,
            size: PULIN_RECRUIT_SIZE,
            quality: 'high',
          })

          const composed = await composePulinRecruitPoster({
            posterBuffer: rawPosterBuffer,
            qrBuffer,
            city: task.city,
            phoneNumber: task.phoneNumber,
            address: task.address,
            logoColorPath,
            logoWhitePath,
          })

          const fileName = `poster-${task.id}-${index + 1}.png`
          const thumbName = `poster-${task.id}-${index + 1}.thumb.webp`
          await fs.promises.writeFile(path.join(assetsDir, fileName), composed)
          await sharp(composed).resize({ width: 540, withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(assetsDir, thumbName))

          finishedImages += 1
          const url = `/api/pulin-recruit/assets/${fileName}`
          const thumbnailUrl = `/api/pulin-recruit/assets/${thumbName}`
          patchTask(task.id, (current) => ({
            ...current,
            statusMessage:
              finishedImages < PULIN_RECRUIT_POSTER_COUNT
                ? `已完成 ${finishedImages}/${PULIN_RECRUIT_POSTER_COUNT} 张，正在合成其余海报…`
                : '正在完成最终封装…',
            posters: current.posters.map((slot) =>
              slot.index === index ? { ...slot, status: 'succeeded', url, thumbnailUrl, error: '' } : slot,
            ),
          }))
          return url
        }),
      )

      let failedCount = 0
      results.forEach((outcome, index) => {
        if (outcome.status === 'rejected') {
          failedCount += 1
          const errMsg = outcome.reason?.message || '海报生成失败'
          patchTask(task.id, (current) => ({
            ...current,
            posters: current.posters.map((slot) =>
              slot.index === index ? { ...slot, status: 'failed', error: errMsg } : slot,
            ),
          }))
        }
      })

      if (failedCount > 0 && task.creditCostPerPoster > 0) {
        const current = tasks.find((item) => item.id === task.id)
        const alreadyRefunded = current?.refundedCount || 0
        const toRefund = Math.max(0, failedCount - alreadyRefunded)
        if (toRefund > 0) {
          refundCredits(task.userId, toRefund * task.creditCostPerPoster, task.creditReceipt, alreadyRefunded * task.creditCostPerPoster)
          patchTask(task.id, (item) => ({ ...item, refundedCount: (item.refundedCount || 0) + toRefund }))
        }
      }

      const succeededCount = PULIN_RECRUIT_POSTER_COUNT - failedCount
      if (succeededCount > 0) {
        markNode('生成海报画面', `海报生成完成！共 ${succeededCount} 张`)
        markNode('合成朴邻 Logo 与二维码', `海报生成完成！共 ${succeededCount} 张`)
        patchTask(task.id, (current) => ({
          ...current,
          status: 'completed',
          statusMessage: failedCount > 0 ? `已完成 ${succeededCount} 张（失败 ${failedCount} 张积分已退回）` : `海报生成完成！共 ${succeededCount} 张`,
          error: null,
        }))
      } else {
        const firstErr = results.find((r) => r.status === 'rejected')?.reason?.message || '海报生成失败，积分已全额退回'
        patchTask(task.id, (current) => ({
          ...current,
          status: 'failed',
          statusMessage: '',
          error: `${firstErr}（积分已退回）`,
        }))
      }
    } catch (error) {
      const current = tasks.find((item) => item.id === task.id)
      const unrefunded = Math.max(0, PULIN_RECRUIT_POSTER_COUNT - (current?.refundedCount || 0))
      if (unrefunded > 0 && task.creditCostPerPoster > 0) {
        try { refundCredits(task.userId, unrefunded * task.creditCostPerPoster, task.creditReceipt, (current?.refundedCount || 0) * task.creditCostPerPoster) } catch { /* best-effort */ }
      }
      patchTask(task.id, (item) => ({
        ...item,
        status: 'failed',
        statusMessage: '',
        error: `${error?.message || '生成失败，请稍后重试'}（积分已退回）`,
        refundedCount: (item.refundedCount || 0) + unrefunded,
      }))
    }
  }

  app.use('/api/pulin-recruit/assets', express.static(assetsDir, { fallthrough: false, maxAge: '7d' }))

  app.get('/api/pulin-recruit/tasks', requireAuth, (req, res) => {
    const userTasks = tasks
      .filter((item) => item.userId === req.user.id)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, MAX_TASKS_PER_USER)
      .map(publicTask)
    res.set('Cache-Control', 'no-store').json({
      tasks: userTasks,
      creditCost: imageCreditCost(PULIN_RECRUIT_MODEL) * PULIN_RECRUIT_POSTER_COUNT,
      posterCount: PULIN_RECRUIT_POSTER_COUNT,
    })
  })

  app.post('/api/pulin-recruit/tasks', requireAuth, async (req, res, next) => {
    let chargedCredits = 0
    const creditReceipt = {}
    try {
      const city = String(req.body?.city || '').trim()
      const phoneNumber = String(req.body?.phoneNumber || '').trim()
      const address = String(req.body?.address || '').trim()
      const qrImage = String(req.body?.qrImage || '').trim()

      if (!city || !phoneNumber || !address) {
        return res.status(400).json({ error: '城市、联系方式和工作地址均为必填项' })
      }
      if (city.length > 40 || phoneNumber.length > 40 || address.length > 120) {
        return res.status(400).json({ error: '城市/联系方式限 40 字，工作地址限 120 字' })
      }
      if (!qrImage) {
        return res.status(400).json({ error: '请上传二维码图片' })
      }

      let qrBuffer
      let qrAssetUrl
      if (qrImage.startsWith('/api/pulin-recruit/assets/')) {
        const assetName = path.basename(qrImage)
        if (!ASSET_NAME_RE.test(assetName)) return res.status(400).json({ error: '二维码文件无效，请重新上传' })
        // Only allow reusing QR assets belonging to the current user's own task history.
        const ownsQr = tasks.some((t) => t.userId === req.user.id && t.qrUrl === `/api/pulin-recruit/assets/${assetName}`)
        const qrPath = path.join(assetsDir, assetName)
        if (!ownsQr || !fs.existsSync(qrPath)) return res.status(400).json({ error: '二维码已过期，请重新上传' })
        qrBuffer = await fs.promises.readFile(qrPath)
        qrAssetUrl = `/api/pulin-recruit/assets/${assetName}`
      } else {
        const parsed = parseImageDataUrl(qrImage)
        if (!parsed) return res.status(400).json({ error: '二维码仅支持 10MB 以内的 PNG、JPG 或 WebP 图片' })
        // Validate decodable image and normalize to clean PNG.
        qrBuffer = await sharp(parsed.buffer, { failOn: 'none' }).rotate().resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true }).png().toBuffer()
        const qrFileName = `qr-${randomUUID()}.png`
        await fs.promises.writeFile(path.join(assetsDir, qrFileName), qrBuffer)
        qrAssetUrl = `/api/pulin-recruit/assets/${qrFileName}`
      }

      const creditCostPerPoster = imageCreditCost(PULIN_RECRUIT_MODEL)
      const totalCost = creditCostPerPoster * PULIN_RECRUIT_POSTER_COUNT
      const chargedUser = spendCredits(req.user.id, totalCost, creditReceipt)
      chargedCredits = totalCost

      const task = {
        id: randomUUID(),
        userId: req.user.id,
        city,
        phoneNumber,
        address,
        qrUrl: qrAssetUrl,
        posterCount: PULIN_RECRUIT_POSTER_COUNT,
        model: PULIN_RECRUIT_MODEL,
        creditCostPerPoster,
        chargedCredits: totalCost,
        refundedCount: 0,
        creditReceipt,
        status: 'running',
        statusMessage: '正在初始化招聘海报工作流…',
        completedNodes: [],
        posters: Array.from({ length: PULIN_RECRUIT_POSTER_COUNT }, (_, index) => ({
          index,
          title: `方案 ${index + 1}`,
          headline: '',
          status: 'pending',
          url: '',
          thumbnailUrl: '',
          error: '',
        })),
        error: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }

      tasks = [task, ...tasks].slice(0, 500)
      saveTasks()
      chargedCredits = 0

      setImmediate(() => {
        void executeRecruitWorkflow(task, qrBuffer)
      })

      res.status(202).json({ task: publicTask(task), user: chargedUser })
    } catch (error) {
      if (chargedCredits > 0) {
        try { refundCredits(req.user.id, chargedCredits, creditReceipt) } catch { /* best-effort */ }
      }
      next(error)
    }
  })

  app.delete('/api/pulin-recruit/tasks/:id', requireAuth, (req, res) => {
    const target = tasks.find((item) => item.id === req.params.id && item.userId === req.user.id)
    if (!target) return res.status(404).json({ error: '任务不存在或无权删除' })
    if (target.status === 'running') return res.status(409).json({ error: '正在生成中的任务暂不支持删除' })
    tasks = tasks.filter((item) => item.id !== target.id)
    saveTasks()
    res.json({ ok: true })
  })

  app.delete('/api/pulin-recruit/tasks', requireAuth, (req, res) => {
    tasks = tasks.filter((item) => item.userId !== req.user.id || item.status === 'running')
    saveTasks()
    res.json({ ok: true })
  })

  return {
    getTasks: () => tasks,
  }
}
