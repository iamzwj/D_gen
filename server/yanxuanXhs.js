import { houseStyle, roomBrief } from './houseStyles.js'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import express from 'express'
import sharp from 'sharp'
import { UNIFORM_IMAGE_MODEL, imageCreditCost } from '../shared/modelCredits.js'

export const YANXUAN_XHS_MODEL = UNIFORM_IMAGE_MODEL
export const YANXUAN_XHS_RATIO = '3:4'
export const YANXUAN_XHS_SIZE = '864x1152'
export const YANXUAN_XHS_SPACES = ['客厅', '卧室', '厨房', '卫生间', '书房', '儿童房']
export const YANXUAN_XHS_COPY_VERSIONS = [
  { role: 'designer', label: '设计师文案', emoji: '✨' },
  { role: 'foreman', label: '工长文案', emoji: '💪' },
  { role: 'official', label: '官方号文案', emoji: '🔍' },
]

const MAX_TASKS_PER_USER = 50

const roomSubjects = {
  客厅: '沙发两端、茶几、对面电视墙或主墙、远端窗景和地面通道',
  卧室: '床头到床尾、床侧通道、衣柜和窗边区域',
  厨房: '橱柜全貌、操作台、水槽、灶台和过道',
  卫生间: '洗手台、坐便区、淋浴区和干湿分区边界',
  书房: '书桌、座椅、书柜和活动通道',
  儿童房: '儿童床、收纳架、学习桌和地面游戏区',
}

function roomView(space) {
  return `${space}必须采用全景远景。相机离地约${space === '儿童房' ? 1 : 1.4}米，水平拍摄，使用等效18至22毫米广角镜头。竖版3:4画面同时完整容纳${roomSubjects[space]}，保留适量天花与四周余量。校正垂直线和边缘透视，保持家具真实比例，避免鱼眼、局部特写、近景遮挡和裁切主体。\n${roomBrief(space)}`
}

export function fallbackRoomPlans(style) {
  const safeStyle = String(style || '').trim() || '奶油风'
  const commonTail =
    '全屋同套案例统一材质与色温，自然柔光漫射，建筑室内摄影实拍质感，小红书高赞家居案例大片，竖版3:4构图，画面干净通透，无任何文字、水印、英文标识或人物出现。'
  if (houseStyle(safeStyle,0)) return YANXUAN_XHS_SPACES.map((space,i)=>({
    space, prompt: space+'住宅实拍。'+houseStyle(safeStyle,i)+commonTail+'\n'+roomView(space)
  }))
  return [
    {
      space: '客厅',
      prompt: `${safeStyle}高级住宅客厅室内实拍效果图。宽敞通透的客餐厅一体化布局，标志性${safeStyle}沙发、茶几、柔和窗帘与艺术吊灯，大面积落地窗引入明媚自然采光，地面材质细腻温润，软装层次高级克制，充满真实居住氛围。${commonTail}`,
    },
    {
      space: '卧室',
      prompt: `${safeStyle}主卧室内实拍效果图。与同套住宅客厅保持完全一致的配色与木饰面语言，舒适大床搭配低饱和亲肤床品，柔和无主灯与床头壁灯营造松弛睡眠氛围，通顶隐形衣柜与飘窗休闲角，安静治愈。${commonTail}`,
    },
    {
      space: '厨房',
      prompt: `${safeStyle}开放式或半开放式现代厨房室内实拍效果图。延续整屋${safeStyle}色调的定制橱柜与细腻石材台面，嵌入式厨电整齐利落，中岛吧台与吊柜下方隐藏灯带提供温暖操作光，整洁实用又具美学质感。${commonTail}`,
    },
    {
      space: '卫生间',
      prompt: `${safeStyle}干湿分离主卫室内实拍效果图。呼应整屋${safeStyle}风格的哑光微水泥或柔和质感瓷砖，悬浮浴室柜配智能圆弧发光镜、精致五金龙头与玻璃淋浴隔断，简洁通透宛如精品酒店。${commonTail}`,
    },
    {
      space: '书房',
      prompt: `${safeStyle}居家书房与阅读角室内实拍效果图。与全屋一脉相承的${safeStyle}定制满墙书柜与长条书桌，温暖台灯与舒适单人椅，窗边绿植点缀，兼顾高效办公与静谧松弛感。${commonTail}`,
    },
    {
      space: '儿童房',
      prompt: `${safeStyle}温馨童趣儿童房室内实拍效果图。在统一${safeStyle}柔和基调上融入温和明快的点缀色，圆角实木儿童床、低矮绘本收纳架、柔软地毯与窗边学习桌，安全环保、采光充足且富有成长陪伴感。${commonTail}`,
    },
  ].map(({ space, prompt }) => ({ space, prompt: `${prompt}\n${roomView(space)}` }))
}

export async function planWholeHouseRooms({ style, complete }) {
  const fallback = fallbackRoomPlans(style)
  if (typeof complete !== 'function') return fallback
  try {
    const raw = await complete([
      {
        role: 'system',
        content: [
          '你是资深全案室内设计师兼建筑空间摄影指导。',
          '根据用户指定的装修风格，先定下整套 110㎡ 住宅统一的主色调、地面墙面材质、木作质感与自然光氛围，再依次为 6 个空间生成高度统一的室内实拍效果图生图提示词：客厅、卧室、厨房、卫生间、书房、儿童房。',
          '各房间遵循指定机位与用灯方式，勿复用同款灯、装饰画、绿植、地毯和窗外视角。只补充本空间的功能布局与生活细节，不另选材料、窗型、灯具和色板。',
          '1）6 个空间必须明显属于同一套房子（色彩体系、材质肌理、光影色温前后呼应）；',
          '2）每条提示词全部使用简体中文，严禁出现英文单词或字母；',
          '3）呈现小红书高赞实拍家居案例质感：3:4 竖版构图、自然日光、克制高级的软装细节，严禁出现文字、水印、LOGO 或人物；',
          ...YANXUAN_XHS_SPACES.map((space,i)=>roomView(space)+houseStyle(style,i)),
          '4）严格只返回 JSON 对象，不要 markdown 代码块，格式：{"rooms":[{"space":"客厅","prompt":"完整中文生图提示词"}, ...]}，严格按 客厅、卧室、厨房、卫生间、书房、儿童房 顺序返回 6 项。',
        ].join('\n'),
      },
      {
        role: 'user',
        content: `装修风格：${style}\n请输出全屋 6 个空间（客厅、卧室、厨房、卫生间、书房、儿童房）的室内实拍效果图提示词 JSON。`,
      },
    ])
    const cleaned = String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
    const parsed = JSON.parse(cleaned)
    const rooms = Array.isArray(parsed?.rooms) ? parsed.rooms : []
    if (rooms.length < YANXUAN_XHS_SPACES.length) return fallback
    const guardrail = '全屋统一材质色温，建筑室内实拍摄影质感，竖版3:4构图，画面干净无任何文字、水印、英文或人物。'
    return YANXUAN_XHS_SPACES.map((space, idx) => {
      const matched = rooms.find((item) => String(item?.space || '').trim() === space) || rooms[idx]
      const prompt = String(matched?.prompt || '').trim()
      if (prompt.length < 25 || (houseStyle(style,idx) && matched.space !== space) || (style==='中古风' && /发光镜|奶油风|无主灯|浅橡木|现代极简/.test(prompt))) return fallback[idx]
      return {
        space,
        prompt: `${houseStyle(style,idx)}\n${prompt}\n${guardrail}\n以以下取景为准：${roomView(space)}`,
      }
    })
  } catch (error) {
    console.warn('yanxuan-xhs-room-plan-fallback:', error?.message || error)
    return fallback
  }
}

function shortTitle(style, index) {
  const suffix = ['全屋配色与采光设计', '施工避坑细节', '六个空间的生活灵感'][index]
  const title = String(style || '').replace(/\s+/gu, '') + suffix
  return Array.from(title).length <= 20 ? title : suffix
}

function limitCopyTitle(copy, index, style) {
  const [line] = copy.split(/\r?\n/, 1)
  const title = line.replace(/^\s*(?:版本[123]|第[一二三]篇|篇[123])?\s*[:：]?\s*(?:标题[:：])?\s*/u, '').trim()
  if (title && Array.from(title).length <= 20) return title + copy.slice(line.length)
  const phrase = title.split(/[，。！？；｜|]/u).find(part => {
    const length = Array.from(part.trim()).length
    return length >= 6 && length <= 20 && !/㎡|深圳/.test(part)
  })
  const replacement = phrase?.trim() || shortTitle(style, index)
  return line.length === copy.length ? replacement + '\n\n' + copy : replacement + copy.slice(line.length)
}

export function fallbackXhsCopies(style) {
  const safeStyle = String(style || '').trim() || '奶油风'
  return [
    `${shortTitle(safeStyle, 0)}\n\n✨ 深圳南山 112㎡。这套新家从玄关到客餐厅全部统一低饱和材质语言，大面积自然采光配合柔和无主灯，把空间通透感拉满～\n\n🌿 空间设计亮点：\n• 客厅弱化厚重电视墙，用柔和肌理与温暖软装放大呼吸感\n• 卧室与书房延续同色木作，静谧又耐看\n• 厨卫细节克制留白，越住越有松弛感\n\n好的设计从来不是堆砌元素，而是让下班回家的每一刻都慢下来 💛\n\n#${safeStyle} #装修灵感 #新家装修 #室内设计 #深圳装修`,
    `${shortTitle(safeStyle, 1)}\n\n💪 深圳宝安 108㎡。很多业主做${safeStyle}总觉得效果图好看、落地显廉价，其实全看施工和收口：\n\n🔧 落地避坑重点：\n1. 全屋墙顶面色温先打小样看自然光，别只看色卡\n2. 柜门板与踢脚线提前对色，色差差一度整体质感就散\n3. 厨房台面和卫生间坡度收口做精细，好打理才是真高级\n4. 灯光色温统一 3500K-4000K，显色指数选高一点才不发灰\n\n装修三分看设计、七分看落地，把隐蔽工程和收口做扎实，住十年都顺心 👍\n\n#${safeStyle} #装修干货 #装修避坑 #全屋定制 #深圳装修`,
    `${shortTitle(safeStyle, 2)}\n\n🔍 深圳福田 118㎡。从阳光洒满的客厅，到安静治愈的主卧、干净顺手的厨房、清爽通透的卫生间，再到各自拥有小天地的书房和儿童房，每一处都在为生活本身服务。\n\n🏡 居住体验加分项：\n• 动线流畅不绕路，小户型也能住出大宅开阔感\n• 材质温润环保、收纳藏露有度，日常随手一拍都很出片\n• 光影随早晚变化流动，家真的会越住越有温度\n\n评论区聊聊，这 6 个空间里你最心动哪一间？👇\n\n#${safeStyle} #理想家 #家居美学 #装修案例 #全屋装修`,
  ]
}

export async function generateXhsCopywriting({ style, complete }) {
  const fallback = fallbackXhsCopies(style)
  if (typeof complete !== 'function') return fallback
  try {
    const prompt = `请根据以下装修风格，生成3篇差异化的小红书种草文案。

装修风格：${style}

要求：
1. 三篇文案分别从以下三个身份视角撰写，视角和角度一一对应：
   - 第一篇：设计师视角（侧重氛围感、美学搭配、空间设计理念）
   - 第二篇：工长视角（侧重实用性、施工细节、材料工艺、避坑经验）
   - 第三篇：官方号视角（侧重细节感、品牌调性、品质生活、精致体验）
2. 每篇首行只写完整标题，最多20个字符，标点、空格、数字和表情均计入，不加版本号、标题标签或 Markdown。空一行再写正文，包含：案例分享（坐标随机深圳区域、面积95-125㎡随机）、核心亮点、情绪共鸣
3. 使用小红书调性：emoji、口语化表达、种草基因
4. 全程不植入任何品牌信息，纯空间种草内容
5. 三篇文案要有明显差异化，身份口吻、标题、句式、语气各不相同

请严格按以下JSON格式输出，不要输出其他内容：
{
  "copies": [
    "第一篇文案完整内容（设计师视角）",
    "第二篇文案完整内容（工长视角）",
    "第三篇文案完整内容（官方号视角）"
  ]
}`

    const raw = await complete([{ role: 'user', content: prompt }])
    const text = String(raw || '').trim()
    const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
    const jsonMatch = cleaned.match(/\{[\s\S]*"copies"[\s\S]*\}/)
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0])
      if (Array.isArray(parsed.copies)) {
        const valid = parsed.copies.map((item) => String(item || '').trim()).filter(Boolean)
        if (valid.length >= 3) return valid.slice(0, 3).map((text, index) => limitCopyTitle(text, index, style))
      }
    }
    const parts = cleaned.split(/(?=版本[123]|第[一二三]篇|篇[123])|#{3,}/).map((p) => p.trim()).filter((p) => p.length > 20)
    if (parts.length >= 3) return parts.slice(0, 3).map((text, index) => limitCopyTitle(text, index, style))
    return fallback
  } catch (error) {
    console.warn('yanxuan-xhs-copy-fallback:', error?.message || error)
    return fallback
  }
}

export function installYanxuanXhs(app, {
  dataDir,
  requireAuth,
  spendCredits,
  refundCredits,
  complete,
  generateRoomImage,
}) {
  const assetsDir = path.join(dataDir, 'yanxuan-xhs-assets')
  const tasksFile = path.join(dataDir, 'yanxuan-xhs-tasks.json')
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
            const succeededCount = (task.rooms || []).filter((r) => r.status === 'succeeded').length
            const totalSlots = task.roomCount || YANXUAN_XHS_SPACES.length
            const unrefundedCount = Math.max(0, totalSlots - succeededCount - (task.refundedCount || 0))
            let refundedDelta = 0
            if (unrefundedCount > 0 && task.creditCostPerImage > 0 && task.userId) {
              try {
                const refundedUser = refundCredits(
                  task.userId,
                  unrefundedCount * task.creditCostPerImage,
                  task.creditReceipt,
                  (task.refundedCount || 0) * task.creditCostPerImage,
                )
                if (refundedUser) refundedDelta = unrefundedCount
              } catch { /* best-effort */ }
            }
            return {
              ...task,
              status: succeededCount === totalSlots ? 'completed' : succeededCount ? 'partial' : 'failed',
              statusMessage: succeededCount > 0 ? `服务重启前已完成 ${succeededCount} 张效果图` : '',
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
    if (Array.isArray(task.copies)) {
      copy.copies = task.copies.map((text, index) =>
        typeof text === 'string' && Array.from(text.split('\n', 1)[0]).length > 20
          ? limitCopyTitle(text, index, task.style) : text)
    }
    if (copy.status === 'completed' || copy.status === 'partial') {
      const count = (copy.rooms || []).filter(room => room.status === 'succeeded' && room.url).length
      if (count < YANXUAN_XHS_SPACES.length) copy.status = count ? 'partial' : 'failed'
    }
    copy.rooms = (copy.rooms || []).map(room => {
      if (room.status === 'succeeded' && room.url) return room
      if (copy.status === 'running') return room
      const timeout = /timeout|timed out|超时/i.test(room.error || '')
      return { ...room, status: 'failed', error: timeout ? '生成超时' : room.error || '生成中断' }
    })
    delete copy.userId
    delete copy.creditReceipt
    return copy
  }

  async function executeWorkflow(task) {
    const markNode = (nodeTitle, statusMessage) => {
      patchTask(task.id, (current) => ({
        ...current,
        statusMessage,
        completedNodes: current.completedNodes.includes(nodeTitle) ? current.completedNodes : [...current.completedNodes, nodeTitle],
      }))
    }

    try {
      patchTask(task.id, (current) => ({
        ...current,
        statusMessage: '正在规划全屋 6 空间风格基调并撰写 3 篇种草文案…',
      }))

      // Run room planning and copywriting concurrently so copywriting lands immediately.
      const copyPromise = generateXhsCopywriting({ style: task.style, complete }).then((copies) => {
        patchTask(task.id, (current) => ({
          ...current,
          copies,
          completedNodes: current.completedNodes.includes('撰写 3 篇小红书种草文案')
            ? current.completedNodes
            : [...current.completedNodes, '撰写 3 篇小红书种草文案'],
        }))
        return copies
      })

      const roomPlans = await planWholeHouseRooms({ style: task.style, complete })
      markNode('规划 6 空间全屋基调', '正在生成客厅，确定全屋材质与配色…')

      patchTask(task.id, (current) => ({
        ...current,
        rooms: roomPlans.map((plan, index) => ({
          index,
          space: plan.space,
          status: index === 0 ? 'running' : 'pending',
          url: '',
          thumbnailUrl: '',
          error: '',
        })),
      }))

      let finishedImages = 0
      async function renderRoom(plan, index, reference) {
          const rawBuffer = await generateRoomImage({
            model: YANXUAN_XHS_MODEL,
            prompt: reference ? plan.prompt + '\n参考图是本宅客厅，只参考木种、窗框材质、门套与白平衡。窗户大小和位置随功能改变，窗外为同一小区不同方向。严禁照搬主灯、挂画、花瓶、窗外树形、房间尺度、光斑和相机位置。厨卫优先遵循防滑地材要求。现在移步到独立的'+plan.space+'，只拍该房间，不能复刻客厅家具或构图。' : plan.prompt,
            images: reference ? [reference] : [],
            ratio: YANXUAN_XHS_RATIO,
            size: YANXUAN_XHS_SIZE,
            quality: 'high',
          })
          const normalized = await sharp(rawBuffer, { failOn: 'none' }).rotate().png({ compressionLevel: 7 }).toBuffer()
          const fileName = `room-${task.id}-${index + 1}.png`
          const thumbName = `room-${task.id}-${index + 1}.thumb.webp`
          await fs.promises.writeFile(path.join(assetsDir, fileName), normalized)
          await sharp(normalized).resize({ width: 540, withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(assetsDir, thumbName))

          finishedImages += 1
          const url = `/api/yanxuan-xhs/assets/${fileName}`
          const thumbnailUrl = `/api/yanxuan-xhs/assets/${thumbName}`
          patchTask(task.id, (current) => ({
            ...current,
            statusMessage:
              finishedImages < YANXUAN_XHS_SPACES.length
                ? `已完成 ${finishedImages}/${YANXUAN_XHS_SPACES.length} 个空间效果图…`
                : '正在收尾整理图文结果…',
            rooms: current.rooms.map((slot) =>
              slot.index === index ? { ...slot, status: 'succeeded', url, thumbnailUrl, error: '' } : slot,
            ),
          }))
          return normalized
      }
      const living = renderRoom(roomPlans[0],0)
      const reference = living.then(async png => {
        const jpg = await sharp(png).resize({width:768,withoutEnlargement:true}).jpeg({quality:90}).toBuffer()
        return 'data:image/jpeg;base64,' + jpg.toString('base64')
      }).catch(()=>null)
      const ready = reference.then(ref => {
        patchTask(task.id, current => ({
          ...current,
          statusMessage: ref ? '正在参考客厅生成其他空间…' : '正在按全屋设计方案生成其他空间…',
          rooms: current.rooms.map(room => room.index ? {...room,status:'running'} :
            ref || room.status === 'succeeded' ? room : {...room,status:'failed',error:'客厅生成失败'}),
        }))
        return ref
      })
      const imageOutcomesPromise = Promise.allSettled([living,
        ...roomPlans.slice(1).map((plan,i)=>ready.then(ref=>renderRoom(plan,i+1,ref)))
      ])

      const [imageOutcomes] = await Promise.all([imageOutcomesPromise, copyPromise])

      let failedCount = 0
      imageOutcomes.forEach((outcome, index) => {
        if (outcome.status === 'rejected') {
          failedCount += 1
          const errMsg = outcome.reason?.message || '空间效果图生成失败'
          patchTask(task.id, (current) => ({
            ...current,
            rooms: current.rooms.map((slot) =>
              slot.index === index ? { ...slot, status: 'failed', error: errMsg } : slot,
            ),
          }))
        }
      })

      if (failedCount > 0 && task.creditCostPerImage > 0) {
        const current = tasks.find((item) => item.id === task.id)
        const alreadyRefunded = current?.refundedCount || 0
        const toRefund = Math.max(0, failedCount - alreadyRefunded)
        if (toRefund > 0) {
          refundCredits(
            task.userId,
            toRefund * task.creditCostPerImage,
            task.creditReceipt,
            alreadyRefunded * task.creditCostPerImage,
          )
          patchTask(task.id, (item) => ({ ...item, refundedCount: (item.refundedCount || 0) + toRefund }))
        }
      }

      const succeededCount = YANXUAN_XHS_SPACES.length - failedCount
      if (succeededCount > 0) {
        markNode('生成 6 空间装修效果图', `已完成 ${succeededCount} 张效果图与 3 篇种草文案`)
        patchTask(task.id, (current) => ({
          ...current,
          status: failedCount ? 'partial' : 'completed',
          statusMessage:
            failedCount > 0
              ? `已完成 ${succeededCount} 张效果图与 3 篇文案（失败 ${failedCount} 张积分已退回）`
              : `已完成全部 ${succeededCount} 个空间效果图与 3 篇小红书种草文案`,
          error: null,
        }))
      } else {
        const firstErr = imageOutcomes.find((r) => r.status === 'rejected')?.reason?.message || '效果图生成失败'
        patchTask(task.id, (current) => ({
          ...current,
          status: 'failed',
          statusMessage: '',
          error: `${firstErr}（积分已退回）`,
        }))
      }
    } catch (error) {
      const current = tasks.find((item) => item.id === task.id)
      const unrefunded = Math.max(0, YANXUAN_XHS_SPACES.length - (current?.refundedCount || 0))
      if (unrefunded > 0 && task.creditCostPerImage > 0) {
        try {
          refundCredits(
            task.userId,
            unrefunded * task.creditCostPerImage,
            task.creditReceipt,
            (current?.refundedCount || 0) * task.creditCostPerImage,
          )
        } catch { /* best-effort */ }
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

  // Immutable room IDs. Cache only the share copy, never overwrite the PNG.
  const sharing = new Map()
  app.get(/^\/api\/yanxuan-xhs\/assets\/(room-[a-f0-9-]{36}-[1-6])\.share\.jpg$/, async (req, res, next) => {
    const name = req.params[0]
    const dest = path.join(assetsDir, name + '.share.jpg')
    try {
      if (!fs.existsSync(dest)) {
        const original = path.join(assetsDir, name + '.png')
        if (!fs.existsSync(original)) return res.sendStatus(404)
        if (!sharing.has(name)) {
          const tmp = dest + '.' + randomUUID()
          sharing.set(name, sharp(original).flatten({background:'#fff'}).jpeg({quality:92, chromaSubsampling:'4:4:4'})
            .toFile(tmp).then(() => fs.promises.rename(tmp, dest))
            .finally(() => { sharing.delete(name); fs.promises.unlink(tmp).catch(() => {}) }))
        }
        await sharing.get(name)
      }
      next()
    } catch (error) { next(error) }
  })

  app.use('/api/yanxuan-xhs/assets', express.static(assetsDir, { fallthrough: false, maxAge: '7d' }))

  app.get('/api/yanxuan-xhs/tasks', requireAuth, (req, res) => {
    const userTasks = tasks
      .filter((item) => item.userId === req.user.id)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, MAX_TASKS_PER_USER)
      .map(publicTask)
    res.set('Cache-Control', 'no-store').json({
      tasks: userTasks,
      creditCost: imageCreditCost(YANXUAN_XHS_MODEL) * YANXUAN_XHS_SPACES.length,
      spaceLabels: YANXUAN_XHS_SPACES,
      copyVersions: YANXUAN_XHS_COPY_VERSIONS,
    })
  })

  app.post('/api/yanxuan-xhs/tasks', requireAuth, async (req, res, next) => {
    let chargedCredits = 0
    const creditReceipt = {}
    try {
      const style = String(req.body?.style || '').trim()
      if (!style) return res.status(400).json({ error: '请输入或选择装修风格' })
      if (style.length > 40) return res.status(400).json({ error: '装修风格名称请控制在 40 字以内' })

      const creditCostPerImage = imageCreditCost(YANXUAN_XHS_MODEL)
      const totalCost = creditCostPerImage * YANXUAN_XHS_SPACES.length
      const chargedUser = spendCredits(req.user.id, totalCost, creditReceipt)
      chargedCredits = totalCost

      const task = {
        id: randomUUID(),
        userId: req.user.id,
        style,
        roomCount: YANXUAN_XHS_SPACES.length,
        model: YANXUAN_XHS_MODEL,
        creditCostPerImage,
        chargedCredits: totalCost,
        refundedCount: 0,
        creditReceipt,
        status: 'running',
        statusMessage: '正在启动研选小红书图文工作流…',
        completedNodes: [],
        rooms: YANXUAN_XHS_SPACES.map((space, index) => ({
          index,
          space,
          status: 'pending',
          url: '',
          thumbnailUrl: '',
          error: '',
        })),
        copies: [],
        error: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }

      tasks = [task, ...tasks].slice(0, 500)
      saveTasks()
      chargedCredits = 0

      setImmediate(() => {
        void executeWorkflow(task)
      })

      res.status(202).json({ task: publicTask(task), user: chargedUser })
    } catch (error) {
      if (chargedCredits > 0) {
        try { refundCredits(req.user.id, chargedCredits, creditReceipt) } catch { /* best-effort */ }
      }
      next(error)
    }
  })

  app.delete('/api/yanxuan-xhs/tasks/:id', requireAuth, (req, res) => {
    const target = tasks.find((item) => item.id === req.params.id && item.userId === req.user.id)
    if (!target) return res.status(404).json({ error: '任务不存在或无权删除' })
    if (target.status === 'running') return res.status(409).json({ error: '正在生成中的任务暂不支持删除' })
    tasks = tasks.filter((item) => item.id !== target.id)
    saveTasks()
    res.json({ ok: true })
  })

  app.delete('/api/yanxuan-xhs/tasks', requireAuth, (req, res) => {
    tasks = tasks.filter((item) => item.userId !== req.user.id || item.status === 'running')
    saveTasks()
    res.json({ ok: true })
  })

  return {
    getTasks: () => tasks,
  }
}
