export const CITY_LANDMARKS = {
  武汉: 'Wuhan Yangtze River Bridge spanning across the river, Tortoise Hill TV Tower on the hill, Yellow Crane Tower silhouette in the distance, glowing golden river reflection',
  上海: 'Shanghai Bund and Lujiazui skyline with Oriental Pearl Tower, Shanghai Tower, Jin Mao Tower, glowing Huangpu River reflection',
  北京: 'Beijing CBD skyline with CITIC Tower and CCTV Headquarters silhouette against golden sunrise clouds, subtle traditional pavilion outline in foreground',
  深圳: 'Shenzhen Futian and Nanshan skyline with Ping An Finance Center, coastal bay bridge with glowing light trails, warm golden horizon',
  广州: 'Guangzhou Pearl River New Town with Canton Tower, Liede Bridge, modern financial towers glowing at dawn',
  成都: 'Chengdu skyline with West Pearl Tower, Anshun Corridor Bridge silhouette, distant snow-capped mountains under warm golden sunrise',
  杭州: 'Hangzhou West Lake distant pagoda silhouette seamlessly transitioning to Qianjiang New City skyline and golden river reflection',
  南京: 'Nanjing Xuanwu Lake and Zifeng Tower skyline with ancient city wall contour and warm golden dawn glow',
  重庆: 'Chongqing Raffles City and Chaotianmen Yangtze River confluence with glowing cable-stayed bridges and layered mountain skyline',
  苏州: 'Suzhou Jinji Lake skyline with Gate to the East arch, warm dawn clouds reflecting across calm lake water',
  天津: 'Tianjin Haihe River with Tianjin Eye Ferris wheel silhouette and modern financial towers illuminated at sunrise',
  西安: 'Xi’an skyline blending distant Giant Wild Goose Pagoda and ancient city wall contour with modern glass towers under golden sunrise',
  长沙: 'Changsha Xiangjiang River skyline with Juzizhou Island silhouette and modern towers glowing at golden hour',
  青岛: 'Qingdao coastal bay skyline with May Fourth Square landmark silhouette, calm ocean reflection and warm sunrise sky',
  厦门: 'Xiamen Lujiang coastal skyline with Twin Towers and calm sea reflecting warm golden sunrise light',
  宁波: 'Ningbo Three Rivers Confluence skyline with modern illuminated waterfront towers and golden water reflections',
  东莞: 'Dongguan central CBD skyline with soaring modern towers, elevated boulevard light trails and golden sunrise horizon',
  佛山: 'Foshan Qiandeng Lake waterfront skyline with sleek modern towers and glowing golden reflections',
  合肥: 'Hefei Swan Lake skyline with graceful modern high-rises and glowing dawn water reflection',
  郑州: 'Zhengzhou Zhengdong New District skyline with Millennium Royal Plaza tower and golden sunrise over calm lake',
  大连: 'Dalian Xinghai Bay skyline with cross-sea bridge and golden sunrise reflecting off the ocean',
  沈阳: 'Shenyang Hunhe River skyline with sleek towers and warm sunrise glowing across the water',
  福州: 'Fuzhou Minjiang River skyline with Haixia Financial Center and bridge glowing under golden dawn',
  济南: 'Jinan CBD skyline with distant mountain ridge and golden morning light over modern towers',
  昆明: 'Kunming Dianchi Lake horizon with Western Hills silhouette and warm golden sunrise clouds over modern skyline',
  贵阳: 'Guiyang modern mountain-city skyline illuminated by golden dawn clouds and sweeping highway light trails',
}

export function buildMemoryHeaderPrompt(city = '武汉') {
  const cleanCity = String(city || '武汉').trim() || '武汉'
  const landmarkHint = CITY_LANDMARKS[cleanCity]
    || `iconic recognizable landmarks, bridges, and modern skyline of ${cleanCity}, China`
  return [
    `Vertical-top panoramic annual recap poster hero header featuring ${cleanCity}, China.`,
    `Landmarks: ${landmarkHint}.`,
    `Exact centered Chinese brush calligraphy title rendered in the upper 42% deep midnight-blue sky, comfortably sized to occupy about 68% to 72% of the frame width with generous empty side margins (at least 14% padding on BOTH left and right edges, NEVER touching or clipping the frame borders):`,
    `Line 1: "${cleanCity}朴邻" in bold, energetic tilted white Chinese brush calligraphy (毛笔行草/尚巍手书风格) with crisp brush texture and subtle dark shadow.`,
    `Line 2: "2026年度记忆" (slightly smaller than Line 1 so it stays cleanly inside the margins) where "2026" is bold metallic champagne-gold brush calligraphy (#fff0c2 to #c88d32) and "年度记忆" is bold white brush calligraphy, followed underneath by one sweeping tapered golden brushstroke swoosh.`,
    `Middle: iconic skyline and bridge of ${cleanCity} backlit by a warm, uplifting golden sunrise glow.`,
    `Lower foreground: sweeping luminous golden light-trail river/highway curving from the horizon toward the bottom right over calm deep-blue water reflections.`,
    `Color palette: deep navy blue (#081832), slate indigo (#1a355c), and warm metallic champagne gold (#f0c97e, #d99d43).`,
    `Strict constraints: ONLY write the exact Chinese text "${cleanCity}朴邻" and "2026年度记忆" — NO extra text, NO English letters, NO logos, NO watermarks, NO banners, NO typos.`,
  ].join(' ')
}

export const ICON_CHOICES = [
  { id: 'crown', label: '皇冠' },
  { id: 'users', label: '团队' },
  { id: 'store', label: '门店' },
  { id: 'trophy', label: '奖杯' },
  { id: 'trend', label: '上升' },
  { id: 'star', label: '新人' },
  { id: 'shield', label: '保有' },
  { id: 'flag', label: '干部' },
  { id: 'chart', label: '业绩' },
  { id: 'doc', label: '签约' },
  { id: 'handshake', label: '获客' },
  { id: 'pie', label: '市占' },
  { id: 'building', label: '红线' },
]

export const DEFAULT_MEMORY_DATA = {
  city: '武汉',
  year: '2026',
  suffix: '朴邻',
  subtitle: '年度记忆',
  tagline: '周期藏轮回，更迭见新生',
  footnote: '注：以上为示例数据，请在左侧编辑替换',
  headerUrl: '',
  sections: [
    {
      id: 'glory',
      num: '01',
      title: '荣耀',
      items: [
        {
          id: 'glory-1',
          icon: 'crown',
          name: '千万总监',
          headline: '带队向上，收入破千万',
          detail: '武汉【XX】位总监年度累计收入突破千万。【姓名】以【XX】万位居第一。从一线到领队，他们把一个人的突破，走成了一支队伍的高度。',
        },
        {
          id: 'glory-2',
          icon: 'users',
          name: '千万片区',
          headline: '合力攻坚，片区跻身千万',
          detail: '武汉【片区名称】年度业绩【XX】万元，含新房部，成为武汉朴邻第【XX】个千万片区。【月份】撞线千万。不是一个人的高光，是一整支队伍把目标做成了结果。',
        },
        {
          id: 'glory-3',
          icon: 'store',
          name: '百万门店',
          headline: '稳稳百万，家家能打硬仗',
          detail: '武汉朴邻全年【XX】家门店业绩突破百万，其中【XX】家突破 200 万。【门店名称】以【XX】万元位居第一。每一家百万门店背后，都站着一支敢打敢拼的队伍。',
        },
        {
          id: 'glory-4',
          icon: 'trophy',
          name: '先锋销冠',
          headline: '新队出尖兵，一路向前冲',
          detail: '武汉团队苗子在新队伍中生长最高，最终完成率 91.8%。【姓名】以【XX】万元成为年度先锋销冠。有人靠专业赢下信任，有人靠深耕守住口碑；路径不同，目标一致：把业绩做到百万，把自己站成标杆。',
        },
        {
          id: 'glory-5',
          icon: 'trend',
          name: '创势新高',
          headline: '一路向前，处处都在突破',
          detail: '• 单月综合业绩创区域历史新高\n• 全年租售联动单量同比增长显著\n• 新签代理房源数量再攀高峰\n• 老客户转介绍占比稳步提升',
        },
      ],
    },
    {
      id: 'talent',
      num: '02',
      title: '人才',
      items: [
        {
          id: 'talent-1',
          icon: 'star',
          name: '璀璨新人',
          headline: '新人上阵，独当一面',
          detail: '2026年，一批高潜新人快速成长为业务骨干，入职三个月内即实现稳定开单。',
        },
        {
          id: 'talent-2',
          icon: 'users',
          name: '绩优菁英',
          headline: '精英汇聚，不断壮大',
          detail: '绩优经纪人队伍持续扩容，季度绩优人数与高产值占比同比稳步增长。',
        },
        {
          id: 'talent-3',
          icon: 'shield',
          name: '绩优保有',
          headline: '留住人才，陪伴成长',
          detail: '通过完善带教体系与激励机制，核心绩优团队保持高稳定性与长期凝聚力。',
        },
        {
          id: 'talent-4',
          icon: 'flag',
          name: '干部培养',
          headline: '多一重担，成长为将',
          detail: '内部晋升通道畅通，多名优秀店经理成长为区域中坚力量，为新一年储备动能。',
        },
      ],
    },
    {
      id: 'efficiency',
      num: '03',
      title: '效率',
      items: [
        {
          id: 'eff-1',
          icon: 'chart',
          name: '业绩规模',
          headline: '',
          detail: '2026年，全年实现总业绩突破 X 亿元，同比提升 XX%，核心业务板块全面稳健增长。',
        },
        {
          id: 'eff-2',
          icon: 'doc',
          name: '签约单量',
          headline: '',
          detail: '2026年，累计服务成交 XXXX 单，同比增长 XX%，交易周期进一步缩短。',
        },
        {
          id: 'eff-3',
          icon: 'users',
          name: '人均效能',
          headline: '',
          detail: '2026年，实现月均人均产出 X.X 万元，同比增长 XX%，组织人效持续领先。',
        },
        {
          id: 'eff-4',
          icon: 'handshake',
          name: '获客服务',
          headline: '',
          detail: '2026年，全渠道累计有效获客 XXXXX 组，业主好评率 XX%，客诉及时处理率 100%。',
        },
        {
          id: 'eff-5',
          icon: 'pie',
          name: '市占率',
          headline: '',
          detail: '2026年，重点深耕小区市占率提升至 XX%，核心商圈影响力持续巩固。',
        },
      ],
    },
    {
      id: 'operation',
      num: '04',
      title: '运营',
      items: [
        {
          id: 'op-1',
          icon: 'building',
          name: '三道红线',
          headline: '',
          detail: '深入落实合规经营要求，资金安全、交易规范、服务底线三项指标全年保持 100% 达标，零重大风险事件。',
        },
        {
          id: 'op-2',
          icon: 'trophy',
          name: 'KPI',
          headline: '',
          detail: '全年核心经营 KPI 达成率 XX%，重点城市/片区指标超额完成，过程管理更加精细透明。',
        },
        {
          id: 'op-3',
          icon: 'store',
          name: '门店标签',
          headline: '',
          detail: '围绕社区服务能力持续升级，打造「社区好邻居」「专业租售站」「焕新服务点」等多维标杆门店。',
        },
      ],
    },
  ],
}

export const ICON_GLYPHS = {
  crown: '♛',
  users: '◈',
  store: '⌸',
  trophy: '♜',
  trend: '↗',
  star: '★',
  shield: '⬡',
  flag: '⚑',
  chart: '▤',
  doc: '◫',
  handshake: '◉',
  pie: '◔',
  building: '▦',
}

function wrapTextLines(ctx, text, maxWidth) {
  const paragraphs = String(text || '').split('\n')
  const lines = []
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('')
      continue
    }
    let current = ''
    for (const ch of para) {
      const test = current + ch
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current)
        current = ch
      } else {
        current = test
      }
    }
    if (current) lines.push(current)
  }
  return lines
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function drawDividerWave(ctx, y, width, height, withRunner = false) {
  // Deep navy ambient base
  const bg = ctx.createLinearGradient(0, y, 0, y + height)
  bg.addColorStop(0, '#091529')
  bg.addColorStop(0.5, '#112545')
  bg.addColorStop(1, '#091529')
  ctx.fillStyle = bg
  ctx.fillRect(0, y, width, height)

  // Subtle sunrise glow behind ridge
  const glow = ctx.createRadialGradient(width * 0.56, y + height * 0.62, 10, width * 0.56, y + height * 0.62, width * 0.42)
  glow.addColorStop(0, 'rgba(240, 200, 120, 0.36)')
  glow.addColorStop(0.55, 'rgba(180, 140, 72, 0.14)')
  glow.addColorStop(1, 'rgba(10, 22, 42, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, y, width, height)

  // Golden mountain ridge ribbon
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(0, y + height * 0.72)
  ctx.bezierCurveTo(width * 0.25, y + height * 0.32, width * 0.48, y + height * 0.9, width * 0.78, y + height * 0.44)
  ctx.quadraticCurveTo(width * 0.9, y + height * 0.28, width, y + height * 0.34)
  ctx.lineTo(width, y + height)
  ctx.lineTo(0, y + height)
  ctx.closePath()
  const fillGrad = ctx.createLinearGradient(0, y + height * 0.25, 0, y + height)
  fillGrad.addColorStop(0, 'rgba(24, 44, 74, 0.85)')
  fillGrad.addColorStop(1, '#091529')
  ctx.fillStyle = fillGrad
  ctx.fill()

  ctx.beginPath()
  ctx.moveTo(0, y + height * 0.72)
  ctx.bezierCurveTo(width * 0.25, y + height * 0.32, width * 0.48, y + height * 0.9, width * 0.78, y + height * 0.44)
  ctx.quadraticCurveTo(width * 0.9, y + height * 0.28, width, y + height * 0.34)
  ctx.strokeStyle = '#f2cc85'
  ctx.lineWidth = 3.5
  ctx.shadowColor = 'rgba(245, 200, 110, 0.7)'
  ctx.shadowBlur = 14
  ctx.stroke()
  ctx.restore()

  if (withRunner) {
    // Minimal running silhouette on upper right ridge
    ctx.save()
    ctx.translate(width * 0.89, y + height * 0.16)
    ctx.fillStyle = '#0d1b32'
    ctx.beginPath()
    ctx.arc(10, 8, 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#0d1b32'
    ctx.lineWidth = 5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(8, 16)
    ctx.lineTo(1, 32)
    ctx.lineTo(-10, 44)
    ctx.moveTo(1, 32)
    ctx.lineTo(14, 46)
    ctx.moveTo(6, 20)
    ctx.lineTo(20, 14)
    ctx.moveTo(6, 20)
    ctx.lineTo(-7, 25)
    ctx.stroke()
    ctx.restore()
  }
}

function drawVectorIcon(ctx, iconId, cx, cy, color = '#f2cc85') {
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  switch (iconId) {
    case 'crown':
      ctx.beginPath()
      ctx.moveTo(cx - 22, cy + 12)
      ctx.lineTo(cx - 18, cy - 12)
      ctx.lineTo(cx - 6, cy - 2)
      ctx.lineTo(cx, cy - 16)
      ctx.lineTo(cx + 6, cy - 2)
      ctx.lineTo(cx + 18, cy - 12)
      ctx.lineTo(cx + 22, cy + 12)
      ctx.closePath()
      ctx.fill()
      break
    case 'trophy':
      ctx.beginPath()
      ctx.moveTo(cx - 14, cy - 16)
      ctx.lineTo(cx + 14, cy - 16)
      ctx.lineTo(cx + 10, cy + 2)
      ctx.lineTo(cx - 10, cy + 2)
      ctx.closePath()
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(cx, cy + 2)
      ctx.lineTo(cx, cy + 14)
      ctx.moveTo(cx - 12, cy + 14)
      ctx.lineTo(cx + 12, cy + 14)
      ctx.stroke()
      break
    case 'trend':
      ctx.beginPath()
      ctx.moveTo(cx - 20, cy + 12)
      ctx.lineTo(cx - 6, cy - 2)
      ctx.lineTo(cx + 4, cy + 6)
      ctx.lineTo(cx + 20, cy - 12)
      ctx.moveTo(cx + 10, cy - 12)
      ctx.lineTo(cx + 20, cy - 12)
      ctx.lineTo(cx + 20, cy - 2)
      ctx.stroke()
      break
    case 'star':
      ctx.beginPath()
      for (let i = 0; i < 5; i += 1) {
        const outer = ((i * 72 - 90) * Math.PI) / 180
        const inner = ((i * 72 - 54) * Math.PI) / 180
        const ox = cx + Math.cos(outer) * 20
        const oy = cy + Math.sin(outer) * 20
        const ix = cx + Math.cos(inner) * 9
        const iy = cy + Math.sin(inner) * 9
        if (i === 0) ctx.moveTo(ox, oy)
        else ctx.lineTo(ox, oy)
        ctx.lineTo(ix, iy)
      }
      ctx.closePath()
      ctx.fill()
      break
    case 'store':
      ctx.strokeRect(cx - 18, cy - 6, 36, 22)
      ctx.beginPath()
      ctx.moveTo(cx - 22, cy - 6)
      ctx.lineTo(cx - 16, cy - 18)
      ctx.lineTo(cx + 16, cy - 18)
      ctx.lineTo(cx + 22, cy - 6)
      ctx.closePath()
      ctx.fill()
      break
    case 'users':
      ctx.beginPath()
      ctx.arc(cx, cy - 10, 8, 0, Math.PI * 2)
      ctx.arc(cx - 16, cy - 6, 6, 0, Math.PI * 2)
      ctx.arc(cx + 16, cy - 6, 6, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(cx, cy + 16, 14, Math.PI, 0)
      ctx.fill()
      break
    case 'shield':
      ctx.beginPath()
      ctx.moveTo(cx, cy - 18)
      ctx.lineTo(cx + 16, cy - 11)
      ctx.lineTo(cx + 13, cy + 6)
      ctx.lineTo(cx, cy + 18)
      ctx.lineTo(cx - 13, cy + 6)
      ctx.lineTo(cx - 16, cy - 11)
      ctx.closePath()
      ctx.stroke()
      break
    case 'flag':
      ctx.beginPath()
      ctx.moveTo(cx - 10, cy + 18)
      ctx.lineTo(cx - 10, cy - 18)
      ctx.lineTo(cx + 16, cy - 10)
      ctx.lineTo(cx - 10, cy - 2)
      ctx.stroke()
      break
    case 'chart':
      ctx.fillRect(cx - 18, cy + 2, 8, 14)
      ctx.fillRect(cx - 4, cy - 6, 8, 22)
      ctx.fillRect(cx + 10, cy - 16, 8, 32)
      break
    case 'pie':
      ctx.beginPath()
      ctx.arc(cx, cy, 17, 0.3, Math.PI * 2)
      ctx.lineTo(cx, cy)
      ctx.closePath()
      ctx.stroke()
      break
    case 'doc':
      ctx.strokeRect(cx - 14, cy - 18, 28, 36)
      ctx.beginPath()
      ctx.moveTo(cx - 8, cy - 6)
      ctx.lineTo(cx + 8, cy - 6)
      ctx.moveTo(cx - 8, cy + 4)
      ctx.lineTo(cx + 8, cy + 4)
      ctx.stroke()
      break
    case 'building':
      ctx.strokeRect(cx - 14, cy - 18, 28, 36)
      ctx.fillRect(cx - 7, cy - 10, 5, 6)
      ctx.fillRect(cx + 2, cy - 10, 5, 6)
      ctx.fillRect(cx - 7, cy + 1, 5, 6)
      ctx.fillRect(cx + 2, cy + 1, 5, 6)
      break
    default:
      ctx.beginPath()
      ctx.arc(cx, cy, 16, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(cx, cy, 6, 0, Math.PI * 2)
      ctx.fill()
      break
  }
  ctx.restore()
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('头图加载失败，请重试'))
    img.src = src
  })
}

export async function exportAnnualMemoryPng(data) {
  const W = 1080
  const TOPBAR_H = 112
  const HEADER_H = 720
  const HERO_BOTTOM = TOPBAR_H + HEADER_H
  const DIVIDER_H = 200
  const FOOTER_H = 262
  const FOOTER_GAP = 16
  const CARD_X = 56
  const CARD_W = W - CARD_X * 2
  const LEFT_COL_W = 248
  const RIGHT_COL_X = CARD_X + LEFT_COL_W + 40
  const RIGHT_COL_W = CARD_W - LEFT_COL_W - 88
  const SERIF_FONT = '"Hannotate SC", "Kaiti SC", "STKaiti", "Songti SC", "PingFang SC", serif'
  const BODY_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif'

  // Pre-measure heights using an offscreen context
  const measureCanvas = document.createElement('canvas')
  const mctx = measureCanvas.getContext('2d')

  const measuredSections = data.sections.map((section) => {
    let itemsHeight = 0
    const measuredItems = section.items.map((item) => {
      let h = 36
      let headlineLines = []
      if (item.headline?.trim()) {
        mctx.font = `700 28px ${BODY_FONT}`
        headlineLines = wrapTextLines(mctx, item.headline.trim(), RIGHT_COL_W)
        h += headlineLines.length * 40 + 10
      }
      mctx.font = `400 23px ${BODY_FONT}`
      const detailLines = wrapTextLines(mctx, item.detail || '', RIGHT_COL_W)
      h += Math.max(1, detailLines.length) * 38
      const rowH = Math.max(146, h + 34)
      itemsHeight += rowH
      return { item, headlineLines, detailLines, rowH }
    })
    const cardH = 128 + itemsHeight + 28
    return { section, measuredItems, cardH }
  })

  const totalBodyH = measuredSections.reduce((sum, s) => sum + s.cardH, 0)
    + Math.max(0, measuredSections.length - 1) * DIVIDER_H
  const H = HERO_BOTTOM - 72 + totalBodyH + FOOTER_GAP + FOOTER_H

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  // Deeper navy canvas background matching reference
  const baseGrad = ctx.createLinearGradient(0, 0, 0, H)
  baseGrad.addColorStop(0, '#050e1f')
  baseGrad.addColorStop(0.5, '#07152b')
  baseGrad.addColorStop(1, '#040c1a')
  ctx.fillStyle = baseGrad
  ctx.fillRect(0, 0, W, H)

  // 0. Top brand bar for official reversed white Pulin logo
  ctx.fillStyle = '#051833'
  ctx.fillRect(0, 0, W, TOPBAR_H)

  // 1. Header background (AI generated landmark image OR crisp navy-gold gradient fallback)
  if (data.headerUrl) {
    try {
      const img = await loadImage(data.headerUrl)
      const scale = Math.max(W / img.width, HEADER_H / img.height)
      const dw = img.width * scale
      const dh = img.height * scale
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, TOPBAR_H, W, HEADER_H)
      ctx.clip()
      ctx.drawImage(img, (W - dw) / 2, TOPBAR_H + (HEADER_H - dh) / 2, dw, dh)
      ctx.restore()
    } catch {
      const sky = ctx.createLinearGradient(0, TOPBAR_H, 0, HERO_BOTTOM)
      sky.addColorStop(0, '#051833')
      sky.addColorStop(0.58, '#17345c')
      sky.addColorStop(1, '#091529')
      ctx.fillStyle = sky
      ctx.fillRect(0, TOPBAR_H, W, HEADER_H)
    }
  } else {
    const sky = ctx.createLinearGradient(0, TOPBAR_H, 0, HERO_BOTTOM)
    sky.addColorStop(0, '#051833')
    sky.addColorStop(0.55, '#193760')
    sky.addColorStop(0.75, '#7e6540')
    sky.addColorStop(1, '#091529')
    ctx.fillStyle = sky
    ctx.fillRect(0, TOPBAR_H, W, HEADER_H)
  }

  // Seamless blend between top brand bar and hero sky
  const topBarBlend = ctx.createLinearGradient(0, TOPBAR_H, 0, TOPBAR_H + 110)
  topBarBlend.addColorStop(0, '#051833')
  topBarBlend.addColorStop(0.55, 'rgba(5, 24, 51, 0.35)')
  topBarBlend.addColorStop(1, 'rgba(5, 24, 51, 0)')
  ctx.fillStyle = topBarBlend
  ctx.fillRect(0, TOPBAR_H, W, 110)

  // Draw official reversed white Pulin logo centered inside top brand bar
  try {
    const logoImg = await loadImage('/pulin/pulin-white-logo.png')
    const logoH = 46
    const logoW = (logoImg.width / logoImg.height) * logoH
    ctx.drawImage(logoImg, (W - logoW) / 2, (TOPBAR_H - logoH) / 2 + 8, logoW, logoH)
  } catch { /* ignore if logo fails to load */ }

  // Soft top vignette so overlaid title pops cleanly without muting the golden sunrise
  const topFade = ctx.createLinearGradient(0, TOPBAR_H, 0, TOPBAR_H + 320)
  topFade.addColorStop(0, 'rgba(6, 20, 44, 0.36)')
  topFade.addColorStop(0.65, 'rgba(6, 20, 44, 0.08)')
  topFade.addColorStop(1, 'rgba(6, 20, 44, 0)')
  ctx.fillStyle = topFade
  ctx.fillRect(0, TOPBAR_H, W, 320)

  // Seamless bottom fade so the hero river blends smoothly into the deep navy canvas with zero hard edge
  const bottomFadeH = 240
  const bottomFade = ctx.createLinearGradient(0, HERO_BOTTOM - bottomFadeH, 0, HERO_BOTTOM)
  bottomFade.addColorStop(0, 'rgba(5, 14, 31, 0)')
  bottomFade.addColorStop(0.55, 'rgba(5, 14, 31, 0.58)')
  bottomFade.addColorStop(0.88, 'rgba(5, 14, 31, 0.96)')
  bottomFade.addColorStop(1, '#050e1f')
  ctx.fillStyle = bottomFade
  ctx.fillRect(0, HERO_BOTTOM - bottomFadeH, W, bottomFadeH)

  const hasAiTitleHeader = Boolean(data.headerUrl && !data.customHeader)
  if (!hasAiTitleHeader) {
    // Fallback title overlay when no AI-rendered brush-calligraphy header is present
    ctx.save()
    ctx.translate(W / 2, TOPBAR_H + 228)
    ctx.transform(1, -0.02, -0.12, 1, 0, 0)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.shadowColor = 'rgba(2, 8, 22, 0.78)'
    ctx.shadowBlur = 30
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 10

    ctx.font = `900 162px ${SERIF_FONT}`
    ctx.lineWidth = 4
    ctx.strokeStyle = '#ffffff'
    ctx.fillStyle = '#ffffff'
    const mainTitle = `${data.city || '武汉'}朴邻`
    ctx.strokeText(mainTitle, 0, -68)
    ctx.fillText(mainTitle, 0, -68)

    const yearText = '2026'
    const subText = '年度记忆'
    ctx.font = `900 124px ${SERIF_FONT}`
    const yearW = ctx.measureText(yearText).width
    ctx.font = `900 108px ${SERIF_FONT}`
    const subW = ctx.measureText(subText).width
    const gap = 22
    const startX = -(yearW + gap + subW) / 2

    ctx.textAlign = 'left'
    ctx.font = `900 124px ${SERIF_FONT}`
    const goldTextGrad = ctx.createLinearGradient(0, 12, 0, 124)
    goldTextGrad.addColorStop(0, '#fff0c2')
    goldTextGrad.addColorStop(0.55, '#f1c46d')
    goldTextGrad.addColorStop(1, '#c88d32')
    ctx.fillStyle = goldTextGrad
    ctx.fillText(yearText, startX, 66)

    ctx.font = `900 108px ${SERIF_FONT}`
    ctx.lineWidth = 3
    ctx.strokeStyle = '#ffffff'
    ctx.fillStyle = '#ffffff'
    ctx.strokeText(subText, startX + yearW + gap, 66)
    ctx.fillText(subText, startX + yearW + gap, 66)

    ctx.shadowBlur = 12
    ctx.shadowColor = 'rgba(242, 204, 133, 0.7)'
    ctx.beginPath()
    ctx.moveTo(-360, 138)
    ctx.bezierCurveTo(-120, 108, 120, 106, 360, 122)
    ctx.bezierCurveTo(120, 118, -110, 126, -348, 146)
    ctx.closePath()
    const swooshGrad = ctx.createLinearGradient(-360, 125, 360, 125)
    swooshGrad.addColorStop(0, '#d99d43')
    swooshGrad.addColorStop(0.5, '#ffeab8')
    swooshGrad.addColorStop(1, 'rgba(242, 204, 133, 0.18)')
    ctx.fillStyle = swooshGrad
    ctx.fill()
    ctx.restore()
  }

  // Preload transparent original header & badge PNGs
  const SECTION_HEADER_IMAGES = {
    glory: '/pulin/memory-head-01.png',
    talent: '/pulin/memory-head-02.png',
    efficiency: '/pulin/memory-head-03.png',
    operation: '/pulin/memory-head-04.png',
  }
  const ITEM_BADGE_IMAGES = {
    'glory-1': '/pulin/memory-badge-glory-1.png',
    'glory-2': '/pulin/memory-badge-glory-2.png',
    'glory-3': '/pulin/memory-badge-glory-3.png',
    'glory-4': '/pulin/memory-badge-glory-4.png',
    'glory-5': '/pulin/memory-badge-glory-5.png',
    'talent-1': '/pulin/memory-badge-talent-1.png',
    'talent-2': '/pulin/memory-badge-talent-2.png',
    'talent-3': '/pulin/memory-badge-talent-3.png',
    'talent-4': '/pulin/memory-badge-talent-4.png',
    'eff-1': '/pulin/memory-badge-eff-1.png',
    'eff-2': '/pulin/memory-badge-eff-2.png',
    'eff-3': '/pulin/memory-badge-eff-3.png',
    'eff-4': '/pulin/memory-badge-eff-4.png',
    'eff-5': '/pulin/memory-badge-eff-5.png',
    'op-1': '/pulin/memory-badge-op-1.png',
    'op-2': '/pulin/memory-badge-op-2.png',
    'op-3': '/pulin/memory-badge-op-3.png',
  }
  const headImgs = {}
  const badgeImgs = {}
  let dividerRunnerImg = null
  let dividerWaveImg = null
  let footerRoadImg = null
  await Promise.all([
    ...Object.entries(SECTION_HEADER_IMAGES).map(async ([k, src]) => {
      try { headImgs[k] = await loadImage(src) } catch { /* fallback to canvas text */ }
    }),
    ...Object.entries(ITEM_BADGE_IMAGES).map(async ([k, src]) => {
      try { badgeImgs[k] = await loadImage(src) } catch { /* fallback to canvas icon */ }
    }),
    loadImage('/pulin/memory-divider-runner.png').then((img) => { dividerRunnerImg = img }).catch(() => {}),
    loadImage('/pulin/memory-divider-wave.png').then((img) => { dividerWaveImg = img }).catch(() => {}),
    loadImage('/pulin/memory-footer-road.jpg').then((img) => { footerRoadImg = img }).catch(() => {}),
  ])

  // 2. Render each section card overlapping UP onto the hero image
  let cursorY = HERO_BOTTOM - 72
  measuredSections.forEach(({ section, measuredItems, cardH }, sIdx) => {
    if (sIdx > 0) {
      const divY = cursorY - DIVIDER_H
      const divImg = sIdx === 2 ? dividerWaveImg : dividerRunnerImg
      if (divImg) {
        ctx.drawImage(divImg, 0, divY, W, DIVIDER_H)
        // Feather top and bottom edges so exported PNG matches preview with zero hard seam
        const topMask = ctx.createLinearGradient(0, divY, 0, divY + 56)
        topMask.addColorStop(0, '#061126')
        topMask.addColorStop(1, 'rgba(6, 17, 38, 0)')
        ctx.fillStyle = topMask
        ctx.fillRect(0, divY, W, 56)
        const botMask = ctx.createLinearGradient(0, divY + DIVIDER_H - 56, 0, divY + DIVIDER_H)
        botMask.addColorStop(0, 'rgba(6, 17, 38, 0)')
        botMask.addColorStop(1, '#061126')
        ctx.fillStyle = botMask
        ctx.fillRect(0, divY + DIVIDER_H - 56, W, 56)
      } else {
        drawDividerWave(ctx, divY, W, DIVIDER_H, sIdx === 1 || sIdx === 3)
      }
    }

    drawRoundedRect(ctx, CARD_X, cursorY, CARD_W, cardH, 24)
    const cardGrad = ctx.createLinearGradient(CARD_X, cursorY, CARD_X + CARD_W * 0.25, cursorY + cardH)
    cardGrad.addColorStop(0, 'rgba(24, 46, 80, 0.94)')
    cardGrad.addColorStop(0.5, 'rgba(13, 28, 54, 0.96)')
    cardGrad.addColorStop(1, 'rgba(8, 18, 37, 0.98)')
    ctx.fillStyle = cardGrad
    ctx.fill()
    ctx.strokeStyle = 'rgba(242, 204, 133, 0.30)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    // Section heading e.g. "01荣耀" — prefer original transparent calligraphy PNG
    if (headImgs[section.id]) {
      const hImg = headImgs[section.id]
      const targetH = 90
      const targetW = (hImg.width / hImg.height) * targetH
      ctx.drawImage(hImg, (W - targetW) / 2, cursorY + 26, targetW, targetH)
    } else {
      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const numStr = String(section.num || '')
      const titleStr = String(section.title || '')
      ctx.font = `italic 900 68px ${SERIF_FONT}`
      const nW = ctx.measureText(numStr).width
      ctx.font = `700 58px ${SERIF_FONT}`
      const tW = ctx.measureText(titleStr).width
      const headX = (W - (nW + 14 + tW)) / 2
      ctx.textAlign = 'left'
      const headGrad = ctx.createLinearGradient(0, cursorY + 34, 0, cursorY + 102)
      headGrad.addColorStop(0, '#ffe8b3')
      headGrad.addColorStop(1, '#cf9945')
      ctx.fillStyle = headGrad
      ctx.font = `italic 900 68px ${SERIF_FONT}`
      ctx.fillText(numStr, headX, cursorY + 72)
      ctx.font = `700 58px ${SERIF_FONT}`
      ctx.fillText(titleStr, headX + nW + 14, cursorY + 72)
      ctx.restore()
    }

    // Rows
    let rowY = cursorY + 122
    measuredItems.forEach(({ item, headlineLines, detailLines, rowH }, idx) => {
      if (idx > 0) {
        const lineGrad = ctx.createLinearGradient(CARD_X + 36, rowY, CARD_X + CARD_W - 36, rowY)
        lineGrad.addColorStop(0, 'rgba(255, 255, 255, 0)')
        lineGrad.addColorStop(0.28, 'rgba(255, 240, 204, 0.85)')
        lineGrad.addColorStop(0.5, 'rgba(255, 246, 224, 0.95)')
        lineGrad.addColorStop(0.72, 'rgba(255, 240, 204, 0.85)')
        lineGrad.addColorStop(1, 'rgba(255, 255, 255, 0)')
        ctx.strokeStyle = lineGrad
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(CARD_X + 36, rowY)
        ctx.lineTo(CARD_X + CARD_W - 36, rowY)
        ctx.stroke()
      }

      // Vertical rule separating icon column and text column
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(CARD_X + LEFT_COL_W + 16, rowY + 24)
      ctx.lineTo(CARD_X + LEFT_COL_W + 16, rowY + rowH - 24)
      ctx.stroke()

      // Left icon + item name — prefer original transparent badge PNG
      const iconCx = CARD_X + LEFT_COL_W / 2 + 8
      if (badgeImgs[item.id]) {
        const bImg = badgeImgs[item.id]
        const maxW = 196
        const maxH = rowH - 28
        const sc = Math.min(maxW / bImg.width, maxH / bImg.height)
        const bw = bImg.width * sc
        const bh = bImg.height * sc
        ctx.drawImage(bImg, iconCx - bw / 2, rowY + (rowH - bh) / 2, bw, bh)
      } else {
        drawVectorIcon(ctx, item.icon, iconCx, rowY + rowH * 0.4, '#f2cc85')
        ctx.fillStyle = '#ffe2a6'
        ctx.font = `700 32px ${SERIF_FONT}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(item.name || '', iconCx, rowY + rowH * 0.4 + 44)
      }

      // Right headline & detail
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      let textY = rowY + 26
      if (headlineLines.length) {
        ctx.save()
        ctx.fillStyle = '#ffffff'
        ctx.shadowColor = 'rgba(2, 8, 22, 0.55)'
        ctx.shadowBlur = 10
        ctx.shadowOffsetY = 2
        ctx.font = `700 28px ${BODY_FONT}`
        headlineLines.forEach((line) => {
          ctx.fillText(line, RIGHT_COL_X, textY)
          textY += 40
        })
        ctx.restore()
        textY += 8
      }
      ctx.fillStyle = '#edf2f9'
      ctx.font = `400 23px ${BODY_FONT}`
      detailLines.forEach((line) => {
        ctx.fillText(line, RIGHT_COL_X, textY)
        textY += 38
      })

      rowY += rowH
    })

    // Footnote on last section
    if (sIdx === measuredSections.length - 1 && data.footnote?.trim()) {
      ctx.fillStyle = 'rgba(215, 224, 238, 0.56)'
      ctx.font = `400 18px ${BODY_FONT}`
      ctx.textAlign = 'right'
      ctx.textBaseline = 'bottom'
      ctx.fillText(data.footnote.trim(), CARD_X + CARD_W - 34, cursorY + cardH - 18)
    }

    cursorY += cardH + DIVIDER_H
  })

  // 3. Original golden road footer banner with seamless top feather
  const footY = H - FOOTER_H
  if (footerRoadImg) {
    ctx.drawImage(footerRoadImg, 0, footY, W, FOOTER_H)
    const footFade = ctx.createLinearGradient(0, footY, 0, footY + 46)
    footFade.addColorStop(0, '#040c1a')
    footFade.addColorStop(1, 'rgba(4, 12, 26, 0)')
    ctx.fillStyle = footFade
    ctx.fillRect(0, footY, W, 46)
  } else {
    const footGrad = ctx.createLinearGradient(0, footY, 0, H)
    footGrad.addColorStop(0, '#09172e')
    footGrad.addColorStop(1, '#071326')
    ctx.fillStyle = footGrad
    ctx.fillRect(0, footY, W, FOOTER_H)
    ctx.fillStyle = '#f4d28b'
    ctx.font = `800 50px ${SERIF_FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(data.tagline || '周期藏轮回，更迭见新生', W / 2, footY + FOOTER_H * 0.56)
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('长图导出失败，请重试')
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${data.city || '武汉'}${data.suffix || '朴邻'}_${data.year || '2026'}${data.subtitle || '年终回顾'}.png`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}
