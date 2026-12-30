import express from 'express'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import { isSuperAdmin } from '../shared/adminAccount.js'
import {
  DIGITAL_HUMAN_SPEECH_CREDITS,
  digitalHumanVideoCreditCost,
} from '../shared/modelCredits.js'
import {
  createDashScopeVoiceClient,
  createMaiziDigitalHumanClient,
  DIGITAL_HUMAN_DEFAULT_VOICE_MODEL,
} from './digitalHuman.js'

const execFileAsync = promisify(execFile)
const MAX_VIDEO_BYTES = 200 * 1024 * 1024
const SOURCE_NAME_RE = /^prop-src-[a-f0-9-]{36}\.mp4$/i
const OUTPUT_NAME_RE = /^prop-out-[a-f0-9-]{36}\.mp4$/i

export function estimatePropertySeconds(text, speed = 1) {
  const clean = String(text || '').trim()
  if (!clean) return 0
  const chars = Array.from(clean.replace(/\s+/g, '')).length
  return Math.max(2, Math.ceil(chars / (4.1 * (Number(speed) || 1))))
}

async function probeMedia(filePath) {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v', 'error',
      '-print_format', 'json',
      '-show_format',
      '-show_streams',
      filePath,
    ], { timeout: 30_000 })
    const info = JSON.parse(stdout || '{}')
    const videoStream = (info.streams || []).find((s) => s.codec_type === 'video')
    const audioStream = (info.streams || []).find((s) => s.codec_type === 'audio')
    const duration = Number(info.format?.duration || videoStream?.duration || 0)
    return {
      durationSeconds: Number.isFinite(duration) && duration > 0 ? duration : 0,
      width: Number(videoStream?.width) || 1280,
      height: Number(videoStream?.height) || 720,
      hasAudio: Boolean(audioStream),
    }
  } catch {
    return { durationSeconds: 0, width: 1280, height: 720, hasAudio: false }
  }
}

async function extractKeyframes(videoPath, durationSeconds, count = 6) {
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'dgen-prop-frames-'))
  try {
    const frames = []
    const usableDuration = Math.max(1, durationSeconds || 10)
    for (let i = 0; i < count; i++) {
      const ratio = count === 1 ? 0.5 : (i + 0.5) / count
      const t = Math.max(0.1, Math.min(usableDuration - 0.1, usableDuration * ratio))
      const outPath = path.join(dir, `f-${i}.jpg`)
      await execFileAsync('ffmpeg', [
        '-v', 'error', '-y',
        '-ss', t.toFixed(2),
        '-i', videoPath,
        '-frames:v', '1',
        '-vf', 'scale=640:-2',
        '-q:v', '5',
        outPath,
      ], { timeout: 25_000 }).catch(() => {})
      if (fs.existsSync(outPath)) {
        const buf = await fs.promises.readFile(outPath)
        frames.push(`data:image/jpeg;base64,${buf.toString('base64')}`)
      }
    }
    return frames
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true })
  }
}

function fallbackPropertyScripts(durationSeconds, houseInfo) {
  const extra = String(houseInfo || '').trim()
  const targetChars = Math.max(40, Math.min(220, Math.round((durationSeconds || 25) * 3.8)))
  return {
    detectedSpaces: ['玄关/客厅', '阳台采光', '卧室/起居区', '厨房与卫浴'],
    introScript: extra
      ? `大家好！今天带大家看一套非常值得关注的优质房源：${extra.slice(0, 22)}，一起进去看看吧！`
      : '大家好！今天带大家沉浸式看看这套采光通透、布局超赞的优质好房，一起进去看看吧！',
    bodyScript: `走进室内，首先看到的是宽敞明亮的客厅区域，整体动线流畅、视野开阔，日常会客或家庭休闲都非常舒适。采光表现同样出色，白天自然光充足。继续往里看，卧室空间方正实用，收纳和休息互不干扰；厨房与卫浴区域布局合理、干湿分离，日常居住打理省心又方便。${extra ? `补充亮点：${extra}。` : ''}`.slice(0, targetChars + 40),
    outroScript: '整体看下来这套房子的空间感和居住舒适度都很不错。如果你想了解详细报价或预约实地看房，欢迎随时私信联系我！',
  }
}

async function analyzeFramesWithVision({ frames, durationSeconds, houseInfo }) {
  const apiKey = process.env.DASHSCOPE_API_KEY || ''
  if (!apiKey || !frames.length) {
    return fallbackPropertyScripts(durationSeconds, houseInfo)
  }
  const bodyChars = Math.max(35, Math.min(260, Math.round((durationSeconds || 25) * 3.8)))
  const content = [
    {
      type: 'text',
      text: [
        '你是专业房产经纪人短视频编导。下面按时间顺序抽取了同一套房源实拍视频的关键帧画面。',
        `视频时长约 ${Math.round(durationSeconds || 25)} 秒。`,
        houseInfo ? `用户补充房源信息：${houseInfo}` : '',
        '请按「数字人出镜开场 → 房源实拍画外解说 → 数字人出镜收尾」三段式结构输出 JSON：',
        `- detectedSpaces：按时间顺序识别到的空间名称数组（如 ["客厅","阳台","厨房","主卧","卫浴"]）`,
        `- introScript：开场白（20–28字，约5–6秒，热情自然，不要出现括号或表情）`,
        `- bodyScript：房源画外解说词（严格控制在 ${bodyChars} 字左右，按画面空间顺序自然衔接介绍亮点，口语化）`,
        `- outroScript：结尾引导（22–30字，约5–6秒，引导私信或预约看房）`,
        '严格只返回 JSON 对象：{"detectedSpaces":[],"introScript":"","bodyScript":"","outroScript":""}',
      ].filter(Boolean).join('\n'),
    },
    ...frames.map((url) => ({ type: 'image_url', image_url: { url } })),
  ]
  const models = ['qwen3-vl-plus', 'qwen-vl-plus', 'qwen-vl-max']
  for (const model of models) {
    try {
      const response = await fetch('https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content }],
          response_format: { type: 'json_object' },
        }),
        signal: AbortSignal.timeout(45_000),
      })
      if (!response.ok) continue
      const data = await response.json()
      const raw = data?.choices?.[0]?.message?.content || ''
      const parsed = JSON.parse(String(raw).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, ''))
      if (parsed?.introScript && parsed?.bodyScript && parsed?.outroScript) {
        return {
          detectedSpaces: Array.isArray(parsed.detectedSpaces) ? parsed.detectedSpaces.slice(0, 10) : [],
          introScript: String(parsed.introScript).trim().slice(0, 120),
          bodyScript: String(parsed.bodyScript).trim().slice(0, 800),
          outroScript: String(parsed.outroScript).trim().slice(0, 120),
        }
      }
    } catch {
      // try next model
    }
  }
  return fallbackPropertyScripts(durationSeconds, houseInfo)
}

async function normalizeClipToMp4({ inputVideo, inputAudio, ambientAudio = false, outputPath, width = 1280, height = 720, durationSeconds }) {
  const vf = `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black,fps=30,format=yuv420p`
  const args = ['-v', 'error', '-y']
  if (inputAudio && ambientAudio) {
    args.push('-stream_loop', '-1', '-i', inputVideo, '-i', inputAudio)
    args.push('-filter_complex', `[0:v]${vf}[v];[0:a]volume=0.12[amb];[1:a]volume=1.0[vo];[amb][vo]amix=inputs=2:duration=shortest:normalize=0[a]`)
    args.push('-map', '[v]', '-map', '[a]')
  } else if (inputAudio) {
    args.push('-stream_loop', '-1', '-i', inputVideo, '-i', inputAudio)
    args.push('-vf', vf)
    args.push('-map', '0:v:0', '-map', '1:a:0')
  } else {
    args.push('-i', inputVideo)
    args.push('-vf', vf)
    args.push('-map', '0:v:0', '-map', '0:a:0?')
  }
  if (durationSeconds && durationSeconds > 0) {
    args.push('-t', durationSeconds.toFixed(2))
  }
  args.push(
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23',
    '-c:a', 'aac', '-ar', '44100', '-ac', '2', '-b:a', '128k',
    '-movflags', '+faststart',
    outputPath,
  )
  await execFileAsync('ffmpeg', args, { timeout: 180_000 })
}

export function installDigitalHumanProperty(app, {
  dataDir,
  requireAuth,
  spendCredits,
  refundCredits,
}) {
  const dhDir = path.join(dataDir, 'digital-human')
  const assetsDir = path.join(dhDir, 'assets')
  const avatarsPath = path.join(dhDir, 'avatars.json')
  const tasksPath = path.join(dhDir, 'property-tasks.json')
  fs.mkdirSync(assetsDir, { recursive: true })

  let tasks = []
  try {
    if (fs.existsSync(tasksPath)) {
      const loaded = JSON.parse(fs.readFileSync(tasksPath, 'utf8'))
      if (Array.isArray(loaded)) tasks = loaded
    }
  } catch {
    tasks = []
  }

  let recoveredAny = false
  for (const task of tasks) {
    if (['PENDING', 'RUNNING'].includes(task.status)) {
      task.status = 'FAILED'
      task.statusMessage = '服务重启中断'
      task.error = '服务重启导致任务中断，请重新生成'
      if (task.chargedCredits > 0 && !task.refunded && task.creditReceipt) {
        try {
          const refundedUser = refundCredits(task.userId, task.chargedCredits, task.creditReceipt)
          if (refundedUser) {
            task.refunded = true
            task.error = '服务重启导致任务中断，积分已自动退回'
          }
        } catch { /* retry next restart if needed */ }
      }
      task.updatedAt = Date.now()
      recoveredAny = true
    }
  }
  if (recoveredAny) {
    try { saveTasks() } catch { /* ignore */ }
  }

  function saveTasks() {
    const tmp = `${tasksPath}.next`
    fs.writeFileSync(tmp, JSON.stringify(tasks), { mode: 0o600 })
    fs.renameSync(tmp, tasksPath)
  }

  function loadAvatars() {
    try {
      if (fs.existsSync(avatarsPath)) {
        const loaded = JSON.parse(fs.readFileSync(avatarsPath, 'utf8'))
        return Array.isArray(loaded) ? loaded : []
      }
    } catch { /* ignore */ }
    return []
  }

  function requireSuperAdmin(req, res, next) {
    if (!isSuperAdmin(req.user?.email)) {
      return res.status(403).json({ error: '房源口播成片目前仅对超级管理员内测开放' })
    }
    return next()
  }

  function patchTask(id, fn) {
    tasks = tasks.map((item) => (item.id === id ? { ...fn(item), updatedAt: Date.now() } : item))
    saveTasks()
    return tasks.find((item) => item.id === id)
  }

  async function synthesizeVoice({ text, avatar, model, speed }) {
    const useDashScope = Boolean(process.env.DASHSCOPE_API_KEY) && (!avatar || avatar.mode === 'preset' || avatar.voiceProvider === 'dashscope')
    if (useDashScope) {
      const res = await createDashScopeVoiceClient().synthesizeSpeech({
        text,
        voiceId: avatar.voiceId,
        model,
        speed,
      })
      if (res.buffer) return res.buffer
      const dl = await fetch(res.audioUrl, { signal: AbortSignal.timeout(60_000) })
      if (!dl.ok) throw new Error(`下载合成语音失败（HTTP ${dl.status}）`)
      return Buffer.from(await dl.arrayBuffer())
    }
    const maizi = createMaiziDigitalHumanClient()
    const res = await maizi.synthesizeSpeech({
      text,
      voiceId: avatar.voiceId,
      model,
      speed,
      languageBoost: 'Chinese',
    })
    return res.buffer || await maizi.downloadBuffer(res.audioUrl)
  }

  async function waitForLipsync(maizi, taskId, timeoutMs = 12 * 60_000) {
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
      const res = await maizi.pollTask(taskId)
      if (res.status === 'failed' || res.status === 'violation') {
        throw new Error(res.error || '数字人对口型渲染失败')
      }
      if (res.status === 'completed' && res.resultUrls?.[0]) {
        return res.resultUrls[0]
      }
      await delay(5000)
    }
    throw new Error('数字人对口型渲染超时')
  }

  async function runPropertyPipeline(taskId, { avatar, sourceVideoPath, introScript, bodyScript, outroScript, speed, aspect, keepAmbient, creditReceipt, chargedCredits, userId }) {
    const workDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'dgen-prop-render-'))
    const tempFiles = []
    try {
      const publicBase = String(process.env.VIBBIT_PUBLIC_BASE_URL || process.env.PUBLIC_BASE_URL || 'https://17design.fun').replace(/\/+$/, '')
      const model = avatar.voiceModel || DIGITAL_HUMAN_DEFAULT_VOICE_MODEL
      const targetW = aspect === '9:16' ? 720 : 1280
      const targetH = aspect === '9:16' ? 1280 : 720

      patchTask(taskId, (t) => ({ ...t, status: 'RUNNING', statusMessage: '正在用数字人音色合成开场、解说和结尾语音…' }))
      const [introBuf, bodyBuf, outroBuf] = await Promise.all([
        synthesizeVoice({ text: introScript, avatar, model, speed }),
        synthesizeVoice({ text: bodyScript, avatar, model, speed }),
        synthesizeVoice({ text: outroScript, avatar, model, speed }),
      ])

      const introAudioName = `prop-aud-${randomUUID()}.mp3`
      const outroAudioName = `prop-aud-${randomUUID()}.mp3`
      const bodyAudioPath = path.join(workDir, 'body.mp3')
      const introAudioPath = path.join(assetsDir, introAudioName)
      const outroAudioPath = path.join(assetsDir, outroAudioName)
      tempFiles.push(introAudioPath, outroAudioPath)
      await Promise.all([
        fs.promises.writeFile(introAudioPath, introBuf),
        fs.promises.writeFile(bodyAudioPath, bodyBuf),
        fs.promises.writeFile(outroAudioPath, outroBuf),
      ])

      const bodyMeta = await probeMedia(bodyAudioPath)
      const srcMeta = await probeMedia(sourceVideoPath)

      patchTask(taskId, (t) => ({ ...t, statusMessage: '正在提交片头与片尾数字人对口型渲染…' }))
      const maizi = createMaiziDigitalHumanClient()
      const portraitUrl = `${publicBase}/api/digital-human/assets/${avatar.portraitFile}`
      const introAudioUrl = `${publicBase}/api/digital-human/assets/${introAudioName}`
      const outroAudioUrl = `${publicBase}/api/digital-human/assets/${outroAudioName}`

      const [introJob, outroJob] = await Promise.all([
        maizi.createLipsyncVideo({ imageUrl: portraitUrl, audioUrl: introAudioUrl }),
        maizi.createLipsyncVideo({ imageUrl: portraitUrl, audioUrl: outroAudioUrl }),
      ])

      patchTask(taskId, (t) => ({ ...t, statusMessage: '等待数字人片头与片尾渲染完成（约 5–10 分钟）…' }))
      const [introVideoUrl, outroVideoUrl] = await Promise.all([
        waitForLipsync(maizi, introJob.taskId),
        waitForLipsync(maizi, outroJob.taskId),
      ])

      const introRaw = path.join(workDir, 'intro-raw.mp4')
      const outroRaw = path.join(workDir, 'outro-raw.mp4')
      const [introVidBuf, outroVidBuf] = await Promise.all([
        maizi.downloadBuffer(introVideoUrl),
        maizi.downloadBuffer(outroVideoUrl),
      ])
      await Promise.all([
        fs.promises.writeFile(introRaw, introVidBuf),
        fs.promises.writeFile(outroRaw, outroVidBuf),
      ])

      patchTask(taskId, (t) => ({ ...t, statusMessage: '正在将片头 + 房源实拍 + 片尾无缝拼接成片…' }))
      const introNorm = path.join(workDir, '01-intro.mp4')
      const bodyNorm = path.join(workDir, '02-body.mp4')
      const outroNorm = path.join(workDir, '03-outro.mp4')
      await normalizeClipToMp4({ inputVideo: introRaw, outputPath: introNorm, width: targetW, height: targetH })
      await normalizeClipToMp4({
        inputVideo: sourceVideoPath,
        inputAudio: bodyAudioPath,
        ambientAudio: Boolean(keepAmbient && srcMeta.hasAudio),
        outputPath: bodyNorm,
        width: targetW,
        height: targetH,
        durationSeconds: Math.max(2, bodyMeta.durationSeconds || srcMeta.durationSeconds || 10),
      })
      await normalizeClipToMp4({ inputVideo: outroRaw, outputPath: outroNorm, width: targetW, height: targetH })

      const concatList = path.join(workDir, 'list.txt')
      await fs.promises.writeFile(concatList, `file '${introNorm}'\nfile '${bodyNorm}'\nfile '${outroNorm}'\n`)
      const outFile = `prop-out-${randomUUID()}.mp4`
      const outPath = path.join(assetsDir, outFile)
      await execFileAsync('ffmpeg', [
        '-v', 'error', '-y',
        '-f', 'concat', '-safe', '0', '-i', concatList,
        '-c', 'copy', '-movflags', '+faststart',
        outPath,
      ], { timeout: 120_000 })

      const outMeta = await probeMedia(outPath)
      patchTask(taskId, (t) => ({
        ...t,
        status: 'COMPLETED',
        statusMessage: '合成完成',
        videoUrl: `/api/digital-human/assets/${outFile}`,
        durationSeconds: Math.round(outMeta.durationSeconds),
        error: null,
      }))
    } catch (error) {
      let refundedOk = false
      if (chargedCredits > 0) {
        try {
          const refundedUser = refundCredits(userId, chargedCredits, creditReceipt)
          refundedOk = Boolean(refundedUser)
        } catch { /* ignore */ }
      }
      patchTask(taskId, (t) => ({
        ...t,
        status: 'FAILED',
        statusMessage: '合成失败',
        error: error?.message || '房源口播成片合成失败',
        refunded: refundedOk,
      }))
    } finally {
      await fs.promises.rm(workDir, { recursive: true, force: true }).catch(() => {})
      for (const f of tempFiles) {
        await fs.promises.rm(f, { force: true }).catch(() => {})
      }
    }
  }

  app.post(
    '/api/digital-human/property/analyze',
    requireAuth,
    requireSuperAdmin,
    express.raw({ type: '*/*', limit: '200mb' }),
    async (req, res, next) => {
      try {
        const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0)
        if (!buffer.length) return res.status(400).json({ error: '请上传房源实拍视频' })
        if (buffer.length > MAX_VIDEO_BYTES) return res.status(413).json({ error: '视频超过 200MB 上限，请裁剪后上传' })
        const houseInfo = String(req.query?.houseInfo || '').trim().slice(0, 200)
        const sourceFile = `prop-src-${randomUUID()}.mp4`
        const sourcePath = path.join(assetsDir, sourceFile)
        await fs.promises.writeFile(sourcePath, buffer)

        const meta = await probeMedia(sourcePath)
        if (!meta.durationSeconds || meta.durationSeconds < 3) {
          await fs.promises.rm(sourcePath, { force: true }).catch(() => {})
          return res.status(400).json({ error: '未能识别有效视频时长，请上传常见 MP4/MOV 视频' })
        }
        const frames = await extractKeyframes(sourcePath, meta.durationSeconds, 6)
        const analyzed = await analyzeFramesWithVision({ frames, durationSeconds: meta.durationSeconds, houseInfo })
        return res.json({
          sourceVideoId: sourceFile,
          sourceVideoUrl: `/api/digital-human/assets/${sourceFile}`,
          durationSeconds: Number(meta.durationSeconds.toFixed(1)),
          width: meta.width,
          height: meta.height,
          hasAudio: meta.hasAudio,
          ...analyzed,
        })
      } catch (error) {
        next(error)
      }
    },
  )

  app.get('/api/digital-human/property/tasks', requireAuth, requireSuperAdmin, (req, res) => {
    const mine = tasks
      .filter((t) => t.userId === req.user.id)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 30)
    res.set('Cache-Control', 'no-store').json({ tasks: mine })
  })

  app.post('/api/digital-human/property/render', requireAuth, requireSuperAdmin, express.json(), async (req, res, next) => {
    let chargedCredits = 0
    let creditReceipt = null
    try {
      const {
        avatarId,
        sourceVideoId,
        introScript = '',
        bodyScript = '',
        outroScript = '',
        speed = 1.0,
        aspect = '16:9',
        keepAmbient = true,
      } = req.body || {}
      if (!SOURCE_NAME_RE.test(String(sourceVideoId || ''))) {
        return res.status(400).json({ error: '房源视频无效，请重新上传分析' })
      }
      const sourceVideoPath = path.join(assetsDir, sourceVideoId)
      if (!fs.existsSync(sourceVideoPath)) {
        return res.status(404).json({ error: '房源视频已过期，请重新上传' })
      }
      const avatars = loadAvatars()
      const avatar = avatars.find((a) => a.id === avatarId && (a.userId === req.user.id || a.visibility === 'team'))
      if (!avatar || avatar.status !== 'ready' || !avatar.voiceId) {
        return res.status(400).json({ error: '请先选择一个就绪的数字人' })
      }
      const cleanIntro = String(introScript).trim()
      const cleanBody = String(bodyScript).trim()
      const cleanOutro = String(outroScript).trim()
      if (!cleanIntro || !cleanBody || !cleanOutro) {
        return res.status(400).json({ error: '开场白、房源解说和结尾引导均不能为空' })
      }

      const safeSpeed = Math.min(1.5, Math.max(0.7, Number(speed) || 1))
      const introSec = estimatePropertySeconds(cleanIntro, safeSpeed)
      const outroSec = estimatePropertySeconds(cleanOutro, safeSpeed)
      const totalCost = digitalHumanVideoCreditCost(introSec) + digitalHumanVideoCreditCost(outroSec) + DIGITAL_HUMAN_SPEECH_CREDITS * 3
      creditReceipt = {}
      const chargedUser = spendCredits(req.user.id, totalCost, creditReceipt)
      chargedCredits = totalCost

      const now = Date.now()
      const task = {
        id: randomUUID(),
        userId: req.user.id,
        avatarId: avatar.id,
        avatarName: avatar.name,
        portraitUrl: `/api/digital-human/assets/${avatar.portraitFile}`,
        introScript: cleanIntro,
        bodyScript: cleanBody,
        outroScript: cleanOutro,
        aspect: aspect === '9:16' ? '9:16' : '16:9',
        status: 'PENDING',
        statusMessage: '已入队，准备合成…',
        videoUrl: '',
        durationSeconds: 0,
        chargedCredits: totalCost,
        creditReceipt,
        refunded: false,
        error: null,
        createdAt: now,
        updatedAt: now,
      }
      tasks.push(task)
      saveTasks()
      chargedCredits = 0

      void runPropertyPipeline(task.id, {
        avatar,
        sourceVideoPath,
        introScript: cleanIntro,
        bodyScript: cleanBody,
        outroScript: cleanOutro,
        speed: safeSpeed,
        aspect: task.aspect,
        keepAmbient: Boolean(keepAmbient),
        creditReceipt,
        chargedCredits: totalCost,
        userId: req.user.id,
      })

      return res.status(202).json({ task, user: chargedUser })
    } catch (error) {
      if (chargedCredits > 0 && creditReceipt) {
        try { refundCredits(req.user.id, chargedCredits, creditReceipt) } catch { /* ignore */ }
      }
      next(error)
    }
  })

  app.delete('/api/digital-human/property/tasks/:id', requireAuth, requireSuperAdmin, (req, res) => {
    const idx = tasks.findIndex((t) => t.id === req.params.id && t.userId === req.user.id)
    if (idx === -1) return res.status(404).json({ error: '任务不存在' })
    const target = tasks[idx]
    if (['PENDING', 'RUNNING'].includes(target.status)) {
      return res.status(409).json({ error: '任务仍在合成中，请等待完成后再删除' })
    }
    const [removed] = tasks.splice(idx, 1)
    saveTasks()
    if (removed.videoUrl) {
      const name = path.basename(removed.videoUrl)
      if (OUTPUT_NAME_RE.test(name)) {
        fs.promises.rm(path.join(assetsDir, name), { force: true }).catch(() => {})
      }
    }
    return res.json({ ok: true })
  })
}
