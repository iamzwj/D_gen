import express from 'express'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import { compressReferenceImage } from './imageCompression.js'
import { isSuperAdmin } from '../shared/adminAccount.js'
import {
  DIGITAL_HUMAN_CLONE_CREDITS,
  DIGITAL_HUMAN_SPEECH_CREDITS,
  DIGITAL_HUMAN_VIDEO_CREDITS_PER_SECOND,
  digitalHumanVideoCreditCost,
} from '../shared/modelCredits.js'

const execFileAsync = promisify(execFile)

export const DIGITAL_HUMAN_DEFAULT_VOICE_MODEL = 'speech-2.8-hd'
export const DIGITAL_HUMAN_VOICE_MODELS = new Set(['speech-2.8-hd', 'speech-2.8-turbo'])
export const MAX_CLONE_AUDIO_SECONDS = 300
export const MIN_CLONE_AUDIO_SECONDS = 10
export const MAX_LIPSYNC_AUDIO_SECONDS = 180
export const MAX_AUDIO_UPLOAD_BYTES = 20 * 1024 * 1024
export const MAX_VIDEO_EXTRACT_BYTES = 200 * 1024 * 1024
export const MAX_SCRIPT_CHARS = 1000
export const SYNC_TTS_MAX_UTF8_BYTES = 1900

export const PRESET_DIGITAL_HUMAN_VOICES = [
  { id: 'Chinese (Mandarin)_News_Anchor', label: '播音主播', desc: '清晰标准，适合正式宣讲与播报' },
  { id: 'Chinese (Mandarin)_Gentleman', label: '沉稳男声', desc: '专业稳重，适合商务与品牌介绍' },
  { id: 'Chinese (Mandarin)_Warm_Bestie', label: '亲切女声', desc: '温和自然，适合社区与服务口播' },
  { id: 'female-yujie', label: '干练女声', desc: '节奏明快，适合产品与活动推介' },
  { id: 'female-shaonv', label: '清甜女声', desc: '青春有活力，适合种草与日常分享' },
  { id: 'male-qn-qingse', label: '青年男声', desc: '自然轻松，适合日常短视频口播' },
]

const PRESET_VOICE_IDS = new Set(PRESET_DIGITAL_HUMAN_VOICES.map((voice) => voice.id))
const ASSET_FILENAME_RE = /^(?:prop-(?:src|aud|out)-)?[a-f0-9-]{36}\.(?:jpg|jpeg|png|webp|mp3|wav|mp4)$/i
const DEFAULT_MOTION_PROMPT = '人物自然面对镜头清晰口播说话，表情自然亲切，头部与肩部有轻微自然动作，不要夸张手势，画面保持稳定。'

function sanitizeErrorText(text, apiKey) {
  const value = typeof text === 'string' ? text : JSON.stringify(text)
  return (apiKey ? value.replaceAll(apiKey, '[redacted]') : value).slice(0, 500)
}

function normalizeMaiziStatus(status) {
  const s = String(status || '').trim().toLowerCase()
  if (['completed', 'succeeded', 'success', 'ready'].includes(s)) return 'completed'
  if (['failed', 'error', 'cancelled', 'canceled'].includes(s)) return 'failed'
  if (s === 'violation') return 'violation'
  if (['processing', 'running', 'creating', 'activating'].includes(s)) return 'running'
  return 'pending'
}

function extractResultUrls(payload) {
  const sources = [
    payload?.result_urls,
    payload?.data?.result_urls,
    payload?.output?.result_urls,
    payload?.video_url ? [payload.video_url] : null,
    payload?.audio_url ? [payload.audio_url] : null,
    payload?.data?.video_url ? [payload.data.video_url] : null,
    payload?.data?.audio_url ? [payload.data.audio_url] : null,
  ]
  const urls = []
  for (const list of sources) {
    if (!Array.isArray(list)) continue
    for (const item of list) {
      const url = typeof item === 'string' ? item : item?.url
      if (url && typeof url === 'string' && !urls.includes(url)) urls.push(url)
    }
  }
  return urls
}

export function createDashScopeVoiceClient({
  apiKey = process.env.DASHSCOPE_API_KEY || '',
  endpoint = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
  fetchImpl = fetch,
} = {}) {
  function dashScopeModel(model) {
    const clean = String(model || DIGITAL_HUMAN_DEFAULT_VOICE_MODEL).trim()
    if (clean.startsWith('MiniMax/')) return clean
    return `MiniMax/${DIGITAL_HUMAN_VOICE_MODELS.has(clean) ? clean : DIGITAL_HUMAN_DEFAULT_VOICE_MODEL}`
  }

  async function call(body, timeoutMs = 90_000) {
    if (!apiKey) throw Object.assign(new Error('服务端尚未配置 DASHSCOPE_API_KEY'), { status: 500 })
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    })
    const raw = await response.text()
    let data
    try {
      data = raw ? JSON.parse(raw) : {}
    } catch {
      const error = new Error(`阿里云百炼返回异常（HTTP ${response.status}）`)
      error.status = response.status
      throw error
    }
    if (!response.ok) {
      const detail = data?.message || data?.error?.message || `HTTP ${response.status}`
      const error = new Error(`阿里云百炼：${sanitizeErrorText(detail, apiKey)}`)
      error.status = response.status
      throw error
    }
    const baseResp = data?.output?.base_resp
    if (baseResp && Number(baseResp.status_code) !== 0) {
      const error = new Error(`阿里云百炼：${sanitizeErrorText(baseResp.status_msg || `错误码 ${baseResp.status_code}`, apiKey)}`)
      error.status = 502
      throw error
    }
    return data
  }

  async function cloneVoice({ audioUrl, model = DIGITAL_HUMAN_DEFAULT_VOICE_MODEL, previewText = '你好，这是声音克隆试听。' }) {
    if (!audioUrl) throw Object.assign(new Error('缺少音频公网地址'), { status: 400 })
    const voiceId = `dgen_${randomUUID().replace(/-/g, '').slice(0, 16)}`
    const data = await call({
      model: dashScopeModel(model),
      input: {
        action: 'voice_clone',
        voice_id: voiceId,
        audio_url: audioUrl,
        text: String(previewText || '你好，这是声音克隆试听。').slice(0, 500),
      },
    }, 120_000)
    return { voiceId, taskId: null, status: 'completed', raw: data }
  }

  async function synthesizeSpeech({
    text,
    voiceId,
    model = DIGITAL_HUMAN_DEFAULT_VOICE_MODEL,
    speed = 1.0,
    vol = 1.0,
    pitch = 0,
  }) {
    const cleanText = String(text || '').trim()
    if (!cleanText) throw Object.assign(new Error('口播文案不能为空'), { status: 400 })
    const data = await call({
      model: dashScopeModel(model),
      input: {
        text: cleanText,
        voice_setting: {
          voice_id: voiceId,
          speed: Math.min(2, Math.max(0.5, Number(speed) || 1)),
          vol: Math.min(10, Math.max(0.1, Number(vol) || 1)),
          pitch: Math.min(12, Math.max(-12, Math.round(Number(pitch) || 0))),
        },
        audio_setting: {
          format: 'mp3',
          sample_rate: 32000,
          bitrate: 128000,
        },
      },
    }, 120_000)
    const audioHex = data?.output?.data?.audio
    if (audioHex && typeof audioHex === 'string') {
      return { buffer: Buffer.from(audioHex, 'hex'), audioUrl: null, taskId: null }
    }
    const audioUrl = data?.output?.audio?.url || extractResultUrls(data)[0] || null
    if (!audioUrl) throw new Error('阿里云百炼语音合成未返回音频数据')
    return { buffer: null, audioUrl, taskId: null }
  }

  return { cloneVoice, synthesizeSpeech }
}

export function createMaiziDigitalHumanClient({
  baseUrl = process.env.MAIZI_BASE_URL || 'https://api.maizitech.ai',
  apiKey = process.env.MAIZI_API_KEY || '',
  fetchImpl = fetch,
} = {}) {
  const base = String(baseUrl).replace(/\/+$/, '').replace(/\/v[12]$/, '')

  async function requestJson(endpoint, { method = 'GET', body, timeoutMs = 60_000, signal } = {}) {
    if (!apiKey) throw Object.assign(new Error('服务端尚未配置 MaiziAI API Key'), { status: 500 })
    const isForm = body instanceof FormData
    const combinedSignal = signal
      ? AbortSignal.any([AbortSignal.timeout(timeoutMs), signal])
      : AbortSignal.timeout(timeoutMs)
    const upload = endpoint === '/v1/audio/files'
    const origin = upload && base === 'https://api.maizitech.ai' ? 'https://www.maizitech.ai' : base
    const clone = endpoint === '/v1/audio/voices/clone'
    let response, raw
    for (let attempt = 0; ; attempt++) {
      try {
        response = await fetchImpl(`${origin}${endpoint}`, {
          method,
          headers: {
            Authorization: `Bearer ${apiKey}`,
            ...(!isForm && body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          },
          ...(body !== undefined ? { body: isForm ? body : JSON.stringify(body) } : {}),
          signal: combinedSignal,
        })

        const contentType = String(response.headers.get('content-type') || '').toLowerCase()
        if (response.ok && contentType.startsWith('audio/')) {
          const audioBuffer = Buffer.from(await response.arrayBuffer())
          return { binaryAudio: audioBuffer, contentType }
        }

        raw = await response.text()
        break
      } catch (error) {
        if (signal?.aborted || (!upload && !clone && method !== 'GET')) throw error
        const code = error.cause?.code || error.code || error.name
        const beforeSend = ['EAI_AGAIN', 'ENOTFOUND', 'ECONNREFUSED', 'ENETUNREACH', 'UND_ERR_CONNECT_TIMEOUT'].includes(code)
        const stage = upload ? '上传声音样本' : clone ? '提交音色克隆' : '查询云端任务'
        console.warn('digital-human-network', { stage, code, attempt })
        // A lost POST response may represent an accepted paid job.
        if (!combinedSignal.aborted && attempt < 2 && (beforeSend || !clone)) {
          await delay(400 * (attempt + 1), undefined, { signal: combinedSignal }).catch(() => {})
          if (!combinedSignal.aborted) continue
        }
        const reason = clone && !beforeSend ? '连接中断，无法确认服务商是否受理，请勿连续提交' : '无法连接云端服务，请稍后再试'
        throw Object.assign(new Error(stage + '时' + reason, { cause: error }), { status: 502 })
      }
    }
    let data
    try {
      data = raw ? JSON.parse(raw) : {}
    } catch {
      if (!response.ok) {
        const error = new Error(`MaiziAI 服务返回异常（HTTP ${response.status}）`)
        error.status = response.status
        throw error
      }
      throw new Error(`MaiziAI 返回无效响应（HTTP ${response.status}）`)
    }

    if (!response.ok) {
      const detail = data?.detail || data?.error?.message || data?.error_msg || data?.error || data?.message || `HTTP ${response.status}`
      const error = new Error(`MaiziAI：${sanitizeErrorText(detail, apiKey)}`)
      error.status = response.status
      throw error
    }
    return data
  }

  async function uploadAudioFile({ buffer, filename = 'voice-sample.mp3', mimeType = 'audio/mpeg', purpose = 'voice_clone', model = DIGITAL_HUMAN_DEFAULT_VOICE_MODEL }) {
    const form = new FormData()
    form.append('purpose', purpose)
    form.append('model', model)
    form.append('file', new Blob([buffer], { type: mimeType }), filename)
    // Only retry file transfer, never replay a paid clone on an ambiguous response.
    const send = () => requestJson('/v1/audio/files', { method: 'POST', body: form, timeoutMs: 65_000 })
    const data = await send().catch(async (error) => {
      if (![500, 502, 503, 504].includes(error.status) && !error.message.includes('音频上传失败')) throw error
      if (purpose === 'voice_clone' && mimeType === 'audio/mpeg') {
        const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'dgen-voice-'))
        try {
          const input = path.join(dir, 'sample.mp3')
          const output = path.join(dir, 'sample.wav')
          await fs.promises.writeFile(input, buffer)
          await execFileAsync('ffmpeg', ['-v', 'error', '-i', input, '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', output], { timeout: 30000 })
          form.set('file', new Blob([await fs.promises.readFile(output)], { type: 'audio/wav' }), 'sample.wav')
        } finally {
          await fs.promises.rm(dir, { recursive: true, force: true })
        }
      }
      return send()
    })
    const fileId = data?.file_id || data?.id || data?.data?.file_id
    if (!fileId) throw new Error('声音样本上传成功但未返回 file_id')
    return { fileId, raw: data }
  }

  async function cloneVoice({
    name,
    fileId,
    model = DIGITAL_HUMAN_DEFAULT_VOICE_MODEL,
    needNoiseReduction = true,
    needVolumeNormalization = true,
  }) {
    const payload = {
      name: String(name || '').trim().slice(0, 80),
      file_id: fileId,
      model,
      need_noise_reduction: Boolean(needNoiseReduction),
      need_volume_normalization: Boolean(needVolumeNormalization),
    }
    const data = await requestJson('/v1/audio/voices/clone', { method: 'POST', body: payload, timeoutMs: 60_000 })
    const taskId = data?.id || data?.task_id || data?.data?.id || null
    const voiceId = data?.voice_id || data?.data?.voice_id || null
    if (!taskId && !voiceId) throw new Error('音色克隆请求未返回任务 ID')
    return { taskId, voiceId, status: normalizeMaiziStatus(data?.status || (voiceId ? 'completed' : 'pending')), raw: data }
  }

  async function listVoices() {
    const data = await requestJson('/v1/audio/voices', { method: 'GET', timeoutMs: 30_000 })
    if (Array.isArray(data?.data)) return data.data
    if (Array.isArray(data)) return data
    return []
  }

  async function pollTask(taskId) {
    const data = await requestJson(`/v1/tasks/${encodeURIComponent(taskId)}`, { method: 'GET', timeoutMs: 30_000 })
    const node = data?.data && !Array.isArray(data.data) ? data.data : data
    return {
      id: node?.id || node?.task_id || taskId,
      status: normalizeMaiziStatus(node?.status),
      resultUrls: extractResultUrls(data),
      voiceId: node?.voice_id || data?.voice_id || null,
      error: node?.error_msg || node?.error || data?.error_msg || null,
      raw: data,
    }
  }

  async function resolveClonedVoiceId(taskId, fallbackName) {
    const voices = await listVoices()
    const matchedByTask = voices.find((voice) => voice?.task_id === taskId && (!voice.status || voice.status === 'ready'))
      || voices.find((voice) => voice?.task_id === taskId)
    if (matchedByTask?.id) return { voiceId: matchedByTask.id, status: matchedByTask.status || 'ready' }
    if (fallbackName) {
      const matchedByName = voices.find((voice) => voice?.name === fallbackName && voice?.type !== 'system' && (!voice.status || voice.status === 'ready'))
      if (matchedByName?.id) return { voiceId: matchedByName.id, status: matchedByName.status || 'ready' }
    }
    return { voiceId: null, status: 'creating' }
  }

  async function waitForVoiceClone(taskId, { fallbackName = '', timeoutMs = 75_000, pollIntervalMs = 2000 } = {}) {
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
      const task = await pollTask(taskId)
      if (task.status === 'failed' || task.status === 'violation') {
        return { status: 'failed', voiceId: null, error: task.error || '音色克隆失败，请检查音频清晰度后重试' }
      }
      if (task.status === 'completed') {
        if (task.voiceId) return { status: 'ready', voiceId: task.voiceId, error: null }
        const resolved = await resolveClonedVoiceId(taskId, fallbackName)
        if (resolved.voiceId) return { status: 'ready', voiceId: resolved.voiceId, error: null }
        return { status: 'creating', voiceId: null, error: null }
      }
      await delay(pollIntervalMs)
    }
    const resolved = await resolveClonedVoiceId(taskId, fallbackName).catch(() => ({ voiceId: null }))
    if (resolved.voiceId) return { status: 'ready', voiceId: resolved.voiceId, error: null }
    return { status: 'creating', voiceId: null, error: null }
  }

  async function synthesizeSpeech({
    text,
    voiceId,
    model = DIGITAL_HUMAN_DEFAULT_VOICE_MODEL,
    speed = 1.0,
    vol = 1.0,
    pitch = 0,
    languageBoost = 'Chinese',
    pollIntervalMs = 2000,
    timeoutMs = 120_000,
  }) {
    const cleanText = String(text || '').trim()
    if (!cleanText) throw Object.assign(new Error('口播文案不能为空'), { status: 400 })
    const utf8Bytes = Buffer.byteLength(cleanText, 'utf8')
    const endpoint = utf8Bytes <= SYNC_TTS_MAX_UTF8_BYTES ? '/v1/audio/speech' : '/v1/audio/generations'
    const payload = {
      model: DIGITAL_HUMAN_VOICE_MODELS.has(model) ? model : DIGITAL_HUMAN_DEFAULT_VOICE_MODEL,
      text: cleanText,
      voice_setting: {
        voice_id: voiceId,
        speed: Math.min(2, Math.max(0.5, Number(speed) || 1)),
        vol: Math.min(10, Math.max(0.1, Number(vol) || 1)),
        pitch: Math.min(12, Math.max(-12, Math.round(Number(pitch) || 0))),
      },
      audio_setting: {
        format: 'mp3',
        sample_rate: 32000,
        bitrate: 128000,
      },
      language_boost: languageBoost,
      aigc_watermark: false,
    }

    const data = await requestJson(endpoint, { method: 'POST', body: payload, timeoutMs: 120_000 })
    if (data?.binaryAudio) {
      return { buffer: data.binaryAudio, audioUrl: null, taskId: null }
    }
    const initialUrls = extractResultUrls(data)
    const initialStatus = normalizeMaiziStatus(data?.status || (initialUrls.length ? 'completed' : 'pending'))
    const taskId = data?.id || data?.task_id || data?.data?.id || null
    if (initialUrls.length) return { audioUrl: initialUrls[0], taskId, buffer: null }
    if (initialStatus === 'failed' || initialStatus === 'violation') {
      throw new Error(data?.error_msg || data?.error || '语音合成失败')
    }
    if (!taskId) throw new Error('语音合成未返回音频地址或任务 ID')

    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
      await delay(pollIntervalMs)
      const task = await pollTask(taskId)
      if (task.status === 'completed' && task.resultUrls.length) {
        return { audioUrl: task.resultUrls[0], taskId, buffer: null }
      }
      if (task.status === 'failed' || task.status === 'violation') {
        throw new Error(task.error || '语音合成失败，请稍后重试')
      }
    }
    throw new Error('语音合成等待超时，请稍后重试')
  }

  async function uploadPublicFile({ buffer, filename, mimeType, type }) {
    const form = new FormData()
    form.append('file', new Blob([buffer], { type: mimeType }), filename)
    if (type) form.append('type', type)
    const data = await requestJson('/v1/files/upload', { method: 'POST', body: form, timeoutMs: 120_000 })
    const url = data?.url || data?.file_url || data?.data?.url || data?.data?.file_url
    if (!url) throw new Error('文件上传到 MaiziAI 后未返回可用地址')
    return url
  }

  async function createLipsyncVideo({ imageUrl, audioUrl, prompt }) {
    if (!imageUrl || !audioUrl) throw Object.assign(new Error('缺少人物图片或音频地址'), { status: 400 })
    const payload = {
      model: 'digital-human-lipsync',
      image_urls: [imageUrl],
      audio_urls: [audioUrl],
      ...(String(prompt || '').trim() ? { prompt: String(prompt).trim().slice(0, 4000) } : {}),
    }
    const data = await requestJson('/v1/videos/generations', { method: 'POST', body: payload, timeoutMs: 180_000 })
    const taskId = data?.id || data?.task_id || data?.data?.id
    if (!taskId) throw new Error('数字人视频接口未返回任务 ID')
    return {
      taskId,
      status: normalizeMaiziStatus(data?.status || 'pending'),
      resultUrls: extractResultUrls(data),
      error: data?.error_msg || data?.error || null,
    }
  }

  async function downloadBuffer(url, timeoutMs = 120_000) {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) })
    if (!response.ok) throw new Error(`下载上游媒体失败（HTTP ${response.status}）`)
    return Buffer.from(await response.arrayBuffer())
  }

  return {
    uploadAudioFile,
    cloneVoice,
    listVoices,
    pollTask,
    resolveClonedVoiceId,
    waitForVoiceClone,
    synthesizeSpeech,
    uploadPublicFile,
    createLipsyncVideo,
    downloadBuffer,
  }
}

export function parseMediaDataUrl(value) {
  if (typeof value !== 'string') return null
  const match = value.match(/^data:([a-z0-9.+-]+\/[a-z0-9.+-]+)(?:;[^,]*)*;base64,([\s\S]+)$/i)
  if (!match) return null
  return {
    mimeType: match[1].toLowerCase(),
    buffer: Buffer.from(match[2], 'base64'),
  }
}

function extensionForMediaMime(mimeType, fileName = '') {
  const mime = String(mimeType || '').toLowerCase()
  if (mime.includes('wav')) return 'wav'
  if (mime.includes('quicktime')) return 'mov'
  if (mime.includes('x-matroska') || mime.includes('mkv')) return 'mkv'
  if (mime.includes('x-msvideo') || mime.includes('avi')) return 'avi'
  if (mime.includes('video/mp4') || mime.includes('x-m4v')) return 'mp4'
  if (mime.includes('audio/mp4') || mime.includes('m4a') || mime.includes('aac')) return 'm4a'
  if (mime.includes('webm')) return 'webm'
  if (mime.includes('ogg')) return 'ogg'
  if (mime.includes('flac')) return 'flac'
  const extMatch = String(fileName || '').toLowerCase().match(/\.([a-z0-9]{2,5})$/)
  if (extMatch && ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'webm', 'mp4', 'mov', 'm4v', 'mkv', 'avi'].includes(extMatch[1])) {
    return extMatch[1]
  }
  return 'mp3'
}

async function probeHasAudioStream(filePath) {
  const { stdout } = await execFileAsync(
    'ffprobe',
    ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=codec_type', '-of', 'json', filePath],
    { timeout: 30_000 },
  )
  const parsed = JSON.parse(stdout || '{}')
  return Array.isArray(parsed?.streams) && parsed.streams.length > 0
}

export async function probeAudioDuration(filePath) {
  const { stdout } = await execFileAsync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'json', filePath],
    { timeout: 30_000 },
  )
  const parsed = JSON.parse(stdout || '{}')
  const duration = Number(parsed?.format?.duration)
  if (!Number.isFinite(duration) || duration <= 0) {
    throw Object.assign(new Error('无法识别音频时长，请确认上传的是有效音视频文件'), { status: 400 })
  }
  return duration
}

export async function extractAudioFromMediaFile(inputPath, { compactVoice = false } = {}) {
  const hasAudio = await probeHasAudioStream(inputPath)
  if (!hasAudio) {
    throw Object.assign(new Error('该视频中没有检测到音轨，请上传包含清晰人声的视频或音频'), { status: 400 })
  }
  const outputPath = `${inputPath}.extracted.mp3`
  try {
    await execFileAsync(
      'ffmpeg',
      ['-v', 'error', '-y', '-i', inputPath, '-vn', '-ac', '1', '-ar', compactVoice ? '24000' : '32000', '-b:a', compactVoice ? '48k' : '128k', '-f', 'mp3', outputPath],
      { timeout: 180_000 },
    )
    const durationSeconds = await probeAudioDuration(outputPath)
    const buffer = await fs.promises.readFile(outputPath)
    if (buffer.length > MAX_AUDIO_UPLOAD_BYTES) {
      throw Object.assign(new Error('提取后的音频超过 20MB 上限，请缩短音视频时长后重试'), { status: 400 })
    }
    return { buffer, durationSeconds, mimeType: 'audio/mpeg' }
  } catch (error) {
    if (error.status) throw error
    throw Object.assign(new Error('音视频解析或人声提取失败，请使用常见 MP4 / MOV / MP3 / WAV / M4A 格式'), { status: 400 })
  } finally {
    await fs.promises.unlink(outputPath).catch(() => {})
  }
}

export async function normalizeAudioToMp3(inputBuffer, mimeType = 'audio/mpeg', options = {}) {
  if (!Buffer.isBuffer(inputBuffer) || !inputBuffer.length) {
    throw Object.assign(new Error('音频文件内容为空'), { status: 400 })
  }
  if (inputBuffer.length > 35 * 1024 * 1024) {
    throw Object.assign(new Error('原始文件过大，请通过视频提音入口或压缩后上传'), { status: 400 })
  }
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'dgen-dh-audio-'))
  const inputPath = path.join(tmpDir, `input.${extensionForMediaMime(mimeType)}`)
  try {
    await fs.promises.writeFile(inputPath, inputBuffer)
    return await extractAudioFromMediaFile(inputPath, options)
  } finally {
    // Always remove temporary input (including any uploaded video) immediately.
    await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {})
  }
}

function streamRequestToFile(req, filePath, maxBytes) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0
    let settled = false
    const out = fs.createWriteStream(filePath)
    const fail = (err) => {
      if (settled) return
      settled = true
      out.destroy()
      reject(err)
    }
    req.on('data', (chunk) => {
      totalBytes += chunk.length
      if (totalBytes > maxBytes) {
        req.pause()
        fail(Object.assign(new Error('上传的音视频文件超过 200MB 上限，请裁剪后重试'), { status: 413 }))
        return
      }
      if (!out.write(chunk)) req.pause()
    })
    out.on('drain', () => {
      if (!settled) req.resume()
    })
    req.on('end', () => {
      if (settled) return
      out.end()
    })
    req.on('error', fail)
    req.on('aborted', () => fail(Object.assign(new Error('上传连接中断，请重试'), { status: 400 })))
    out.on('error', fail)
    out.on('finish', () => {
      if (settled) return
      settled = true
      if (!totalBytes) {
        reject(Object.assign(new Error('上传的文件内容为空'), { status: 400 }))
        return
      }
      resolve(totalBytes)
    })
  })
}

function readJsonFile(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch {
    return fallback
  }
}

function writeJsonAtomic(filePath, data) {
  const tempPath = `${filePath}.${randomUUID()}.tmp`
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2))
  fs.renameSync(tempPath, filePath)
}

function mapMaiziTaskStatus(status) {
  if (status === 'completed') return 'COMPLETED'
  if (status === 'failed' || status === 'violation') return 'FAILED'
  if (status === 'running') return 'RUNNING'
  return 'PENDING'
}

export function installDigitalHuman(app, {
  dataDir,
  requireAuth,
  spendCredits,
  refundCredits,
  publicBaseUrl = () => process.env.VIBBIT_PUBLIC_BASE_URL || '',
  createClient = () => createMaiziDigitalHumanClient(),
  normalizeAudio = normalizeAudioToMp3,
  extractAudioFromFile = extractAudioFromMediaFile,
  probeAudio = probeAudioDuration,
} = {}) {
  const rootDir = path.join(dataDir, 'digital-human')
  const assetsDir = path.join(rootDir, 'assets')
  const avatarsPath = path.join(rootDir, 'avatars.json')
  const tasksPath = path.join(rootDir, 'tasks.json')
  fs.mkdirSync(assetsDir, { recursive: true })

  let avatars = readJsonFile(avatarsPath, [])
  if (!Array.isArray(avatars)) avatars = []
  let tasks = readJsonFile(tasksPath, [])
  if (!Array.isArray(tasks)) tasks = []

  const previews = new Map()
  const assetUrl = (file) => (file ? `/api/digital-human/assets/${file}` : null)

  function saveAvatars() {
    writeJsonAtomic(avatarsPath, avatars)
  }

  function saveTasks() {
    writeJsonAtomic(tasksPath, tasks)
  }

  function publicAssetUrl(file) {
    const base = String(typeof publicBaseUrl === 'function' ? publicBaseUrl() : publicBaseUrl || '').trim().replace(/\/+$/, '')
    return base ? `${base}${assetUrl(file)}` : null
  }

  async function savePortraitImage(dataUrl) {
    const parsed = parseMediaDataUrl(dataUrl)
    if (!parsed || !parsed.mimeType.startsWith('image/')) {
      throw Object.assign(new Error('请上传 JPG、PNG 或 WebP 格式的人物正面照片'), { status: 400 })
    }
    if (parsed.buffer.length > 20 * 1024 * 1024) {
      throw Object.assign(new Error('人物照片超过 20MB，请压缩后重新上传'), { status: 400 })
    }
    const compressed = await compressReferenceImage(parsed.buffer, parsed.mimeType, {
      maxEdge: 2048,
      maxBytes: 1_500 * 1024,
      allowWebp: false,
      preserveAlpha: false,
    })
    const ext = compressed.mimeType === 'image/png' ? 'png' : 'jpg'
    const file = `${randomUUID()}.${ext}`
    await fs.promises.writeFile(path.join(assetsDir, file), compressed.buffer)
    return { file, buffer: compressed.buffer, mimeType: compressed.mimeType }
  }

  async function saveAssetBuffer(buffer, ext) {
    const file = `${randomUUID()}.${ext}`
    await fs.promises.writeFile(path.join(assetsDir, file), buffer)
    return file
  }

  function removeAssetIfUnused(file) {
    if (!file || !ASSET_FILENAME_RE.test(file)) return
    const usedByAvatar = avatars.some((a) => a.portraitFile === file || a.sampleAudioFile === file)
    const usedByTask = tasks.some((t) => t.portraitFile === file || t.audioFile === file || t.videoFile === file)
    if (usedByAvatar || usedByTask) return
    void fs.promises.unlink(path.join(assetsDir, file)).catch(() => {})
  }

  function canAccessAvatar(avatar, user) {
    if (!avatar || !user) return false
    return avatar.userId === user.id || avatar.visibility === 'team'
  }

  function canManageAvatar(avatar, user) {
    if (!avatar || !user) return false
    return avatar.userId === user.id || isSuperAdmin(user)
  }

  function ownerDisplayLabel(email) {
    const clean = String(email || '').trim()
    if (!clean) return '团队成员'
    return clean.includes('@') ? clean.split('@')[0] : clean
  }

  function serializeAvatar(avatar, user = null) {
    const isOwner = Boolean(user && avatar.userId === user.id)
    return {
      id: avatar.id,
      name: avatar.name,
      description: avatar.description || '',
      mode: avatar.mode,
      visibility: avatar.visibility === 'team' ? 'team' : 'private',
      ownerLabel: ownerDisplayLabel(avatar.ownerEmail),
      isOwner,
      canManage: Boolean(user && canManageAvatar(avatar, user)),
      portraitUrl: assetUrl(avatar.portraitFile),
      sampleAudioUrl: assetUrl(avatar.sampleAudioFile),
      sampleDurationSeconds: avatar.sampleDurationSeconds || null,
      voiceId: avatar.voiceId || null,
      voiceLabel: avatar.voiceLabel || null,
      voiceModel: avatar.voiceModel || DIGITAL_HUMAN_DEFAULT_VOICE_MODEL,
      status: avatar.status || 'ready',
      error: avatar.error || null,
      createdAt: avatar.createdAt,
      updatedAt: avatar.updatedAt,
    }
  }

  function serializeTask(task) {
    return {
      id: task.id,
      avatarId: task.avatarId || null,
      avatarName: task.avatarName || '自定义数字人',
      portraitUrl: assetUrl(task.portraitFile),
      audioSource: task.audioSource || 'tts',
      script: task.script || '',
      motionPrompt: task.motionPrompt || '',
      voiceId: task.voiceId || null,
      voiceModel: task.voiceModel || DIGITAL_HUMAN_DEFAULT_VOICE_MODEL,
      speed: task.speed || 1,
      audioUrl: assetUrl(task.audioFile),
      audioDurationSeconds: task.audioDurationSeconds || null,
      status: task.status,
      videoUrl: task.videoFile ? assetUrl(task.videoFile) : (task.remoteVideoUrl || null),
      error: task.error || null,
      chargedCredits: task.chargedCredits || 0,
      refunded: Boolean(task.refunded),
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    }
  }

  async function ensurePublicUrlForAsset(client, file, mimeType, uploadType) {
    const filePath = path.join(assetsDir, file)
    const buffer = await fs.promises.readFile(filePath)
    try {
      return await client.uploadPublicFile({ buffer, filename: file, mimeType, type: uploadType })
    } catch (uploadError) {
      const fallback = publicAssetUrl(file)
      if (fallback) return fallback
      throw uploadError
    }
  }

  async function refreshCreatingAvatar(avatar, client) {
    if (avatar.status !== 'creating' || !avatar.cloneTaskId) return null
    try {
      const task = await client.pollTask(avatar.cloneTaskId)
      if (task.status === 'failed' || task.status === 'violation') {
        avatar.status = 'failed'
        avatar.error = task.error || '音色克隆失败'
        avatar.updatedAt = Date.now()
        let updatedUser = null
        if (avatar.chargedCredits && !avatar.refunded) {
          try {
            updatedUser = refundCredits(avatar.userId, avatar.chargedCredits, avatar.creditReceipt)
            if (updatedUser) {
              avatar.refunded = true
              if (!task.error) avatar.error = '音色克隆失败，积分已退回'
            }
          } catch { /* retry next poll */ }
        }
        saveAvatars()
        return updatedUser
      }
      if (task.status === 'completed') {
        const voiceId = task.voiceId || avatar.voiceId || (await client.resolveClonedVoiceId(avatar.cloneTaskId, avatar.maiziVoiceName)).voiceId
        if (voiceId) {
          avatar.voiceId = voiceId
          avatar.status = 'ready'
          avatar.error = null
          avatar.updatedAt = Date.now()
          saveAvatars()
        }
      }
    } catch {
      // Keep current creating state on transient upstream errors.
    }
    return null
  }

  function rememberPreview(userId, preview) {
    const key = `${userId}:${preview.id}`
    previews.set(key, preview)
    if (previews.size > 120) {
      const oldestKey = previews.keys().next().value
      previews.delete(oldestKey)
    }
  }

  app.use('/api/digital-human', express.json({ limit: '45mb' }))

  app.post('/api/digital-human/extract-audio', requireAuth, async (req, res, next) => {
    const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'dgen-dh-extract-'))
    try {
      const purpose = req.query.purpose === 'lipsync' ? 'lipsync' : 'clone'
      const rawName = (() => {
        try { return decodeURIComponent(String(req.headers['x-file-name'] || '')) } catch { return '' }
      })()
      const ext = extensionForMediaMime(req.headers['content-type'], rawName)
      const tempVideoPath = path.join(tmpDir, `upload.${ext}`)
      await streamRequestToFile(req, tempVideoPath, MAX_VIDEO_EXTRACT_BYTES)
      const extracted = await extractAudioFromFile(tempVideoPath)
      if (purpose === 'clone' && extracted.durationSeconds < MIN_CLONE_AUDIO_SECONDS) {
        return res.status(400).json({
          error: `从视频中提取到约 ${Math.floor(extracted.durationSeconds)} 秒人声，音色克隆至少需要 ${MIN_CLONE_AUDIO_SECONDS} 秒`,
        })
      }
      const maxSeconds = purpose === 'clone' ? MAX_CLONE_AUDIO_SECONDS : MAX_LIPSYNC_AUDIO_SECONDS
      if (extracted.durationSeconds > maxSeconds) {
        return res.status(400).json({
          error: `提取到的音频时长约 ${Math.ceil(extracted.durationSeconds)} 秒，超出当前上限（${maxSeconds} 秒），请裁剪视频后重试`,
        })
      }
      const baseName = rawName.replace(/\.[^.]+$/, '').trim() || '提取人声'
      return res.json({
        audioDataUrl: `data:audio/mpeg;base64,${extracted.buffer.toString('base64')}`,
        durationSeconds: Number(extracted.durationSeconds.toFixed(1)),
        sizeBytes: extracted.buffer.length,
        fileName: `${baseName}_提取人声.mp3`,
        extractedFromVideo: true,
      })
    } catch (error) {
      next(error)
    } finally {
      // Strictly discard the uploaded video and all temporary files immediately.
      await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {})
    }
  })

  app.get('/api/digital-human/assets/:file', (req, res) => {
    const file = String(req.params.file || '')
    if (!ASSET_FILENAME_RE.test(file)) return res.status(404).end()
    const fullPath = path.join(assetsDir, file)
    if (!fs.existsSync(fullPath)) return res.status(404).end()
    res.set('Cache-Control', 'private, max-age=86400')
    return res.sendFile(fullPath)
  })

  app.get('/api/digital-human/avatars', requireAuth, async (req, res, next) => {
    try {
      const client = createClient()
      const visible = avatars.filter((item) => item.userId === req.user.id || (item.visibility === 'team' && item.status === 'ready'))
      let latestUser = null
      for (const avatar of visible) {
        if (avatar.userId === req.user.id && avatar.status === 'creating') {
          const maybeUser = await refreshCreatingAvatar(avatar, client)
          if (maybeUser) latestUser = maybeUser
        }
      }
      const sorted = [...visible]
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((avatar) => serializeAvatar(avatar, req.user))
      res.json({
        avatars: sorted,
        presetVoices: PRESET_DIGITAL_HUMAN_VOICES,
        pricing: {
          cloneCredits: DIGITAL_HUMAN_CLONE_CREDITS,
          speechCredits: DIGITAL_HUMAN_SPEECH_CREDITS,
          videoCreditsPerSecond: DIGITAL_HUMAN_VIDEO_CREDITS_PER_SECOND,
        },
        ...(latestUser ? { user: latestUser } : {}),
      })
    } catch (error) {
      next(error)
    }
  })

  app.post('/api/digital-human/avatars', requireAuth, async (req, res, next) => {
    let chargedCredits = 0
    const creditReceipt = {}
    let savedPortraitFile = null
    let savedAudioFile = null
    try {
      const {
        name,
        description = '',
        visibility = 'private',
        portrait,
        voiceMode = 'clone',
        sampleAudio,
        presetVoiceId,
        voiceModel = DIGITAL_HUMAN_DEFAULT_VOICE_MODEL,
      } = req.body || {}
      const beijing = new Date(Date.now() + 8 * 60 * 60 * 1000)
      const mm = String(beijing.getUTCMonth() + 1).padStart(2, '0')
      const dd = String(beijing.getUTCDate()).padStart(2, '0')
      const hh = String(beijing.getUTCHours()).padStart(2, '0')
      const mi = String(beijing.getUTCMinutes()).padStart(2, '0')
      const rawName = String(name || '').trim()
      const cleanName = rawName || `数字人 ${mm}-${dd} ${hh}:${mi}`
      const cleanDescription = String(description || '').trim().slice(0, 80)
      const normalizedVisibility = visibility === 'team' ? 'team' : 'private'
      if (cleanName.length > 40) {
        return res.status(400).json({ error: '数字人名称最多 40 字' })
      }
      if (!portrait) {
        return res.status(400).json({ error: '请上传一张清晰的人物正面照片' })
      }
      const selectedModel = DIGITAL_HUMAN_VOICE_MODELS.has(voiceModel) ? voiceModel : DIGITAL_HUMAN_DEFAULT_VOICE_MODEL

      if (voiceMode === 'preset') {
        const preset = PRESET_DIGITAL_HUMAN_VOICES.find((voice) => voice.id === presetVoiceId)
        if (!preset) return res.status(400).json({ error: '请选择有效的内置音色' })
        const portraitSaved = await savePortraitImage(portrait)
        savedPortraitFile = portraitSaved.file
        const now = Date.now()
        const avatar = {
          id: randomUUID(),
          userId: req.user.id,
          ownerEmail: req.user.email || '',
          name: cleanName,
          description: cleanDescription,
          visibility: normalizedVisibility,
          mode: 'preset',
          portraitFile: portraitSaved.file,
          sampleAudioFile: null,
          sampleDurationSeconds: null,
          voiceId: preset.id,
          voiceLabel: preset.label,
          voiceModel: selectedModel,
          status: 'ready',
          error: null,
          chargedCredits: 0,
          refunded: false,
          createdAt: now,
          updatedAt: now,
        }
        avatars.push(avatar)
        saveAvatars()
        return res.status(201).json({ avatar: serializeAvatar(avatar, req.user) })
      }

      if (!sampleAudio) {
        return res.status(400).json({ error: '请上传或录制 10 秒至 5 分钟的清晰人声音频' })
      }
      const parsedAudio = parseMediaDataUrl(sampleAudio)
      if (!parsedAudio || (!parsedAudio.mimeType.startsWith('audio/') && !parsedAudio.mimeType.startsWith('video/'))) {
        return res.status(400).json({ error: '请上传音频或视频文件（视频将自动提取人声且不保留原视频）' })
      }
      const normalized = await normalizeAudio(parsedAudio.buffer, parsedAudio.mimeType, { compactVoice: true })
      if (normalized.durationSeconds < MIN_CLONE_AUDIO_SECONDS) {
        return res.status(400).json({ error: `人声样本时长约 ${Math.floor(normalized.durationSeconds)} 秒，音色克隆至少需要 ${MIN_CLONE_AUDIO_SECONDS} 秒清晰语音` })
      }
      if (normalized.durationSeconds > MAX_CLONE_AUDIO_SECONDS) {
        return res.status(400).json({ error: '人声样本不能超过 5 分钟（300 秒），请裁剪后上传' })
      }

      const portraitSaved = await savePortraitImage(portrait)
      savedPortraitFile = portraitSaved.file
      savedAudioFile = await saveAssetBuffer(normalized.buffer, 'mp3')

      const chargedUser = spendCredits(req.user.id, DIGITAL_HUMAN_CLONE_CREDITS, creditReceipt)
      chargedCredits = DIGITAL_HUMAN_CLONE_CREDITS

      const client = createClient()
      const useDashScope = Boolean(process.env.DASHSCOPE_API_KEY)
      const asciiName = cleanName.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32)
      const maiziVoiceName = `${asciiName || 'voice'}-${randomUUID().slice(0, 8)}`
      let cloned
      let voiceProvider = 'maizi'
      if (useDashScope) {
        const publicBase = String(process.env.VIBBIT_PUBLIC_BASE_URL || process.env.PUBLIC_BASE_URL || 'https://17design.fun').replace(/\/+$/, '')
        const publicAudioUrl = `${publicBase}/api/digital-human/assets/${savedAudioFile}`
        voiceProvider = 'dashscope'
        try {
          const ds = createDashScopeVoiceClient()
          cloned = await ds.cloneVoice({
            audioUrl: publicAudioUrl,
            model: selectedModel,
          })
        } catch (cloneErr) {
          console.error('digital-human-dashscope-clone-failed', {
            status: cloneErr.status || null,
            message: cloneErr.message,
            audioUrl: publicAudioUrl,
            model: selectedModel,
          })
          throw cloneErr
        }
      } else {
        const safeFilename = `${asciiName || 'voice'}-${randomUUID().slice(0, 8)}.mp3`
        let uploaded
        try {
          uploaded = await client.uploadAudioFile({
            buffer: normalized.buffer,
            filename: safeFilename,
            mimeType: 'audio/mpeg',
            purpose: 'voice_clone',
            model: selectedModel,
          })
        } catch (uploadError) {
          console.error('digital-human-audio-upload-failed', {
            status: uploadError.status || null,
            message: uploadError.message,
            bytes: normalized.buffer.length,
            durationSeconds: Math.round(normalized.durationSeconds),
            model: selectedModel,
          })
          throw uploadError
        }
        try {
          cloned = await client.cloneVoice({
            name: maiziVoiceName,
            fileId: uploaded.fileId,
            model: selectedModel,
            needNoiseReduction: true,
            needVolumeNormalization: true,
          })
        } catch (cloneErr) {
          console.error('digital-human-voice-clone-failed', {
            status: cloneErr.status || null,
            message: cloneErr.message,
            fileId: uploaded.fileId,
            model: selectedModel,
          })
          throw cloneErr
        }
      }

      // Persist accepted jobs immediately. Library refresh handles completion and refunds.
      const voiceId = cloned.voiceId
      if (['failed', 'violation'].includes(cloned.status)) throw new Error('音色复刻未通过，请检查样本')
      const status = voiceId && (!cloned.taskId || cloned.status === 'completed') ? 'ready' : 'creating'

      const now = Date.now()
      const avatar = {
        id: randomUUID(),
        userId: req.user.id,
        ownerEmail: req.user.email || '',
        name: cleanName,
        description: cleanDescription,
        visibility: normalizedVisibility,
        mode: 'cloned',
        voiceProvider,
        portraitFile: savedPortraitFile,
        sampleAudioFile: savedAudioFile,
        sampleDurationSeconds: Number(normalized.durationSeconds.toFixed(1)),
        voiceId,
        voiceLabel: '专属克隆音色',
        voiceModel: selectedModel,
        maiziVoiceName,
        cloneTaskId: cloned.taskId,
        status,
        error: null,
        chargedCredits,
        creditReceipt,
        refunded: false,
        createdAt: now,
        updatedAt: now,
      }
      avatars.push(avatar)
      saveAvatars()
      chargedCredits = 0
      return res.status(201).json({ avatar: serializeAvatar(avatar, req.user), user: chargedUser })
    } catch (error) {
      if (chargedCredits) refundCredits(req.user.id, chargedCredits, creditReceipt)
      if (savedPortraitFile) removeAssetIfUnused(savedPortraitFile)
      if (savedAudioFile) removeAssetIfUnused(savedAudioFile)
      next(error)
    }
  })

  app.patch('/api/digital-human/avatars/:id', requireAuth, (req, res) => {
    const avatar = avatars.find((item) => item.id === req.params.id)
    if (!avatar || !canAccessAvatar(avatar, req.user)) {
      return res.status(404).json({ error: '数字人不存在' })
    }
    if (!canManageAvatar(avatar, req.user)) {
      return res.status(403).json({ error: '仅创建者或管理员可修改该数字人' })
    }
    const { name, description, visibility } = req.body || {}
    if (name !== undefined) {
      const cleanName = String(name || '').trim()
      if (!cleanName || cleanName.length > 40) {
        return res.status(400).json({ error: '数字人名称需为 1–40 字' })
      }
      avatar.name = cleanName
    }
    if (description !== undefined) {
      avatar.description = String(description || '').trim().slice(0, 80)
    }
    if (visibility !== undefined) {
      if (!['private', 'team'].includes(visibility)) {
        return res.status(400).json({ error: '可见范围仅支持 private 或 team' })
      }
      avatar.visibility = visibility
    }
    avatar.updatedAt = Date.now()
    saveAvatars()
    return res.json({ avatar: serializeAvatar(avatar, req.user) })
  })

  app.delete('/api/digital-human/avatars/:id', requireAuth, (req, res) => {
    const index = avatars.findIndex((item) => item.id === req.params.id)
    if (index === -1 || !canAccessAvatar(avatars[index], req.user)) {
      return res.status(404).json({ error: '数字人不存在' })
    }
    if (!canManageAvatar(avatars[index], req.user)) {
      return res.status(403).json({ error: '仅创建者或管理员可删除该数字人' })
    }
    const [removed] = avatars.splice(index, 1)
    saveAvatars()
    removeAssetIfUnused(removed.portraitFile)
    removeAssetIfUnused(removed.sampleAudioFile)
    return res.json({ deleted: true })
  })

  app.post('/api/digital-human/preview-speech', requireAuth, async (req, res, next) => {
    let chargedCredits = 0
    const creditReceipt = {}
    let savedAudioFile = null
    try {
      const { avatarId, voiceId: requestedVoiceId, voiceModel, script, speed = 1.0 } = req.body || {}
      const cleanScript = String(script || '').trim()
      if (!cleanScript) return res.status(400).json({ error: '请先输入口播文案' })
      if (cleanScript.length > MAX_SCRIPT_CHARS) {
        return res.status(400).json({ error: `单次口播文案最多 ${MAX_SCRIPT_CHARS} 字` })
      }
      const client = createClient()
      let avatar = null
      if (avatarId) {
        avatar = avatars.find((item) => item.id === avatarId && canAccessAvatar(item, req.user))
        if (!avatar) return res.status(404).json({ error: '所选数字人不存在' })
        if (avatar.status === 'creating') await refreshCreatingAvatar(avatar, client)
        if (avatar.status !== 'ready' || !avatar.voiceId) {
          return res.status(409).json({ error: avatar.status === 'failed' ? (avatar.error || '该数字人音色克隆失败，请重新创建') : '该数字人音色仍在训练中，请稍候片刻再试听' })
        }
      }
      const voiceId = avatar?.voiceId || (PRESET_VOICE_IDS.has(requestedVoiceId) ? requestedVoiceId : null)
      if (!voiceId) return res.status(400).json({ error: '请先选择数字人或有效音色' })
      const selectedModel = DIGITAL_HUMAN_VOICE_MODELS.has(voiceModel)
        ? voiceModel
        : (avatar?.voiceModel || DIGITAL_HUMAN_DEFAULT_VOICE_MODEL)
      const safeSpeed = Math.min(1.5, Math.max(0.7, Number(speed) || 1))

      const chargedUser = spendCredits(req.user.id, DIGITAL_HUMAN_SPEECH_CREDITS, creditReceipt)
      chargedCredits = DIGITAL_HUMAN_SPEECH_CREDITS

      const useDashScopeTts = Boolean(process.env.DASHSCOPE_API_KEY) && (!avatar || avatar.mode === 'preset' || avatar.voiceProvider === 'dashscope')
      const synthesized = useDashScopeTts
        ? await createDashScopeVoiceClient().synthesizeSpeech({
          text: cleanScript,
          voiceId,
          model: selectedModel,
          speed: safeSpeed,
        })
        : await client.synthesizeSpeech({
          text: cleanScript,
          voiceId,
          model: selectedModel,
          speed: safeSpeed,
          languageBoost: 'Chinese',
        })
      const rawBuffer = synthesized.buffer || await client.downloadBuffer(synthesized.audioUrl)
      savedAudioFile = await saveAssetBuffer(rawBuffer, 'mp3')
      const durationSeconds = await probeAudio(path.join(assetsDir, savedAudioFile))
      if (durationSeconds > MAX_LIPSYNC_AUDIO_SECONDS) {
        throw Object.assign(new Error(`合成语音时长 ${Math.ceil(durationSeconds)} 秒，单次口播视频最长支持 ${MAX_LIPSYNC_AUDIO_SECONDS} 秒，请精简文案`), { status: 400 })
      }

      const previewId = randomUUID()
      const signature = JSON.stringify({ voiceId, model: selectedModel, speed: safeSpeed, script: cleanScript })
      rememberPreview(req.user.id, {
        id: previewId,
        file: savedAudioFile,
        remoteUrl: synthesized.audioUrl,
        durationSeconds,
        signature,
        createdAt: Date.now(),
      })
      chargedCredits = 0
      return res.json({
        previewId,
        audioUrl: assetUrl(savedAudioFile),
        durationSeconds: Number(durationSeconds.toFixed(1)),
        estimatedVideoCredits: digitalHumanVideoCreditCost(durationSeconds),
        user: chargedUser,
      })
    } catch (error) {
      if (chargedCredits) refundCredits(req.user.id, chargedCredits, creditReceipt)
      if (savedAudioFile) removeAssetIfUnused(savedAudioFile)
      next(error)
    }
  })

  app.get('/api/digital-human/tasks', requireAuth, (req, res) => {
    const mine = tasks
      .filter((item) => item.userId === req.user.id)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 50)
      .map(serializeTask)
    return res.json({ tasks: mine })
  })

  app.post('/api/digital-human/tasks', requireAuth, async (req, res, next) => {
    let chargedCredits = 0
    const creditReceipt = {}
    let ephemeralPortraitFile = null
    let ephemeralAudioFile = null
    try {
      const {
        avatarId,
        portrait,
        audioSource = 'tts',
        script = '',
        previewId = null,
        directAudio = null,
        motionPrompt = '',
        voiceId: requestedVoiceId,
        voiceModel,
        speed = 1.0,
      } = req.body || {}

      const client = createClient()
      let avatar = null
      if (avatarId) {
        avatar = avatars.find((item) => item.id === avatarId && canAccessAvatar(item, req.user))
        if (!avatar) return res.status(404).json({ error: '所选数字人不存在' })
        if (avatar.status === 'creating') await refreshCreatingAvatar(avatar, client)
      }

      let portraitFile = avatar?.portraitFile || null
      if (!portraitFile) {
        if (!portrait) return res.status(400).json({ error: '请选择数字人形象或上传人物正面照片' })
        const saved = await savePortraitImage(portrait)
        portraitFile = saved.file
        ephemeralPortraitFile = saved.file
      }

      const safeSpeed = Math.min(1.5, Math.max(0.7, Number(speed) || 1))
      const selectedModel = DIGITAL_HUMAN_VOICE_MODELS.has(voiceModel)
        ? voiceModel
        : (avatar?.voiceModel || DIGITAL_HUMAN_DEFAULT_VOICE_MODEL)
      let audioFile = null
      let remoteAudioUrl = null
      let audioDurationSeconds = 0
      let usedVoiceId = avatar?.voiceId || null
      const cleanScript = String(script || '').trim()

      if (audioSource === 'upload') {
        if (!directAudio) return res.status(400).json({ error: '请上传或录制口播配音音频' })
        const parsed = parseMediaDataUrl(directAudio)
        if (!parsed || (!parsed.mimeType.startsWith('audio/') && !parsed.mimeType.startsWith('video/'))) {
          return res.status(400).json({ error: '请上传音频或视频文件（视频将自动提取人声且不保留原视频）' })
        }
        const normalized = await normalizeAudio(parsed.buffer, parsed.mimeType)
        if (normalized.durationSeconds > MAX_LIPSYNC_AUDIO_SECONDS) {
          return res.status(400).json({ error: `配音时长不能超过 ${MAX_LIPSYNC_AUDIO_SECONDS} 秒` })
        }
        audioFile = await saveAssetBuffer(normalized.buffer, 'mp3')
        ephemeralAudioFile = audioFile
        audioDurationSeconds = normalized.durationSeconds
      } else {
        if (!cleanScript) return res.status(400).json({ error: '请输入要口播的文案内容' })
        if (cleanScript.length > MAX_SCRIPT_CHARS) {
          return res.status(400).json({ error: `单次口播文案最多 ${MAX_SCRIPT_CHARS} 字` })
        }
        if (avatar && (avatar.status !== 'ready' || !avatar.voiceId)) {
          return res.status(409).json({ error: avatar.status === 'failed' ? (avatar.error || '该数字人音色克隆失败，请重新创建') : '该数字人音色仍在训练中，请稍候再试' })
        }
        usedVoiceId = avatar?.voiceId || (PRESET_VOICE_IDS.has(requestedVoiceId) ? requestedVoiceId : null)
        if (!usedVoiceId) return res.status(400).json({ error: '请先选择已克隆音色的数字人或内置音色' })

        const signature = JSON.stringify({ voiceId: usedVoiceId, model: selectedModel, speed: safeSpeed, script: cleanScript })
        const cached = previewId ? previews.get(`${req.user.id}:${previewId}`) : null
        if (cached && cached.signature === signature && fs.existsSync(path.join(assetsDir, cached.file))) {
          audioFile = cached.file
          remoteAudioUrl = cached.remoteUrl
          audioDurationSeconds = cached.durationSeconds
        } else {
          const useDashScopeTts = Boolean(process.env.DASHSCOPE_API_KEY) && (!avatar || avatar.mode === 'preset' || avatar.voiceProvider === 'dashscope')
          const synthesized = useDashScopeTts
            ? await createDashScopeVoiceClient().synthesizeSpeech({
              text: cleanScript,
              voiceId: usedVoiceId,
              model: selectedModel,
              speed: safeSpeed,
            })
            : await client.synthesizeSpeech({
              text: cleanScript,
              voiceId: usedVoiceId,
              model: selectedModel,
              speed: safeSpeed,
              languageBoost: 'Chinese',
            })
          const rawBuffer = synthesized.buffer || await client.downloadBuffer(synthesized.audioUrl)
          audioFile = await saveAssetBuffer(rawBuffer, 'mp3')
          ephemeralAudioFile = audioFile
          remoteAudioUrl = synthesized.audioUrl
          audioDurationSeconds = await probeAudio(path.join(assetsDir, audioFile))
        }
        if (audioDurationSeconds > MAX_LIPSYNC_AUDIO_SECONDS) {
          return res.status(400).json({ error: `配音时长约 ${Math.ceil(audioDurationSeconds)} 秒，单次口播视频最长支持 ${MAX_LIPSYNC_AUDIO_SECONDS} 秒` })
        }
      }

      const cost = digitalHumanVideoCreditCost(audioDurationSeconds)
      const chargedUser = spendCredits(req.user.id, cost, creditReceipt)
      chargedCredits = cost

      const portraitExt = path.extname(portraitFile).toLowerCase()
      const portraitMime = portraitExt === '.png' ? 'image/png' : 'image/jpeg'
      const publicPortraitUrl = await ensurePublicUrlForAsset(client, portraitFile, portraitMime, 'image')
      const publicAudioUrl = remoteAudioUrl || await ensurePublicUrlForAsset(client, audioFile, 'audio/mpeg', 'audio')
      const finalPrompt = String(motionPrompt || '').trim() || DEFAULT_MOTION_PROMPT

      const created = await client.createLipsyncVideo({
        imageUrl: publicPortraitUrl,
        audioUrl: publicAudioUrl,
        prompt: finalPrompt,
      })

      const now = Date.now()
      const taskStatus = mapMaiziTaskStatus(created.status)
      const task = {
        id: randomUUID(),
        userId: req.user.id,
        avatarId: avatar?.id || null,
        avatarName: avatar?.name || '自定义数字人',
        portraitFile,
        audioSource: audioSource === 'upload' ? 'upload' : 'tts',
        script: cleanScript,
        motionPrompt: finalPrompt,
        voiceId: usedVoiceId,
        voiceModel: selectedModel,
        speed: safeSpeed,
        audioFile,
        audioDurationSeconds: Number(audioDurationSeconds.toFixed(1)),
        maiziTaskId: created.taskId,
        status: taskStatus,
        videoFile: null,
        remoteVideoUrl: created.resultUrls?.[0] || null,
        error: taskStatus === 'FAILED' ? (created.error || '数字人视频生成失败') : null,
        chargedCredits,
        creditReceipt,
        refunded: false,
        createdAt: now,
        updatedAt: now,
      }
      if (taskStatus === 'FAILED') {
        try {
          const refundedUser = refundCredits(req.user.id, chargedCredits, creditReceipt)
          if (refundedUser) task.refunded = true
        } catch { /* keep refunded=false */ }
      }
      tasks.push(task)
      saveTasks()
      chargedCredits = 0
      ephemeralPortraitFile = null
      ephemeralAudioFile = null
      const latestUser = taskStatus === 'FAILED' ? (refundCredits(req.user.id, 0) || chargedUser) : chargedUser
      return res.status(taskStatus === 'COMPLETED' ? 200 : 202).json({ task: serializeTask(task), user: latestUser })
    } catch (error) {
      if (chargedCredits) refundCredits(req.user.id, chargedCredits, creditReceipt)
      next(error)
    } finally {
      if (ephemeralPortraitFile) removeAssetIfUnused(ephemeralPortraitFile)
      if (ephemeralAudioFile) removeAssetIfUnused(ephemeralAudioFile)
    }
  })

  app.get('/api/digital-human/tasks/:id', requireAuth, async (req, res, next) => {
    try {
      const task = tasks.find((item) => item.id === req.params.id && item.userId === req.user.id)
      if (!task) return res.status(404).json({ error: '数字人任务不存在' })
      if (!['PENDING', 'RUNNING'].includes(task.status) || !task.maiziTaskId) {
        return res.json({ task: serializeTask(task) })
      }
      const client = createClient()
      const polled = await client.pollTask(task.maiziTaskId)
      if (!tasks.includes(task)) return res.status(404).json({ error: '数字人任务不存在' })
      const mapped = mapMaiziTaskStatus(polled.status)
      let latestUser = null
      if (mapped !== task.status || polled.resultUrls?.length || polled.error) {
        task.status = mapped
        task.updatedAt = Date.now()
        if (mapped === 'COMPLETED' && polled.resultUrls?.length) {
          task.remoteVideoUrl = polled.resultUrls[0]
          try {
            const videoBuffer = await client.downloadBuffer(task.remoteVideoUrl, 180_000)
            if (tasks.includes(task)) {
              task.videoFile = await saveAssetBuffer(videoBuffer, 'mp4')
            }
          } catch {
            // Keep remoteVideoUrl playable even if local cache download fails.
          }
        }
        if (mapped === 'FAILED') {
          task.error = polled.error || '数字人视频生成失败'
          if (task.chargedCredits && !task.refunded) {
            try {
              latestUser = refundCredits(req.user.id, task.chargedCredits, task.creditReceipt)
              if (latestUser) {
                task.refunded = true
                if (!polled.error) task.error = '数字人视频生成失败，积分已自动退回'
              }
            } catch { /* retry next poll */ }
          }
        }
        if (tasks.includes(task)) saveTasks()
      }
      return res.json({ task: serializeTask(task), ...(latestUser ? { user: latestUser } : {}) })
    } catch (error) {
      next(error)
    }
  })

  app.delete('/api/digital-human/tasks/:id', requireAuth, (req, res) => {
    const index = tasks.findIndex((item) => item.id === req.params.id && item.userId === req.user.id)
    if (index === -1) return res.status(404).json({ error: '数字人任务不存在' })
    const target = tasks[index]
    if (['PENDING', 'RUNNING'].includes(target.status)) {
      return res.status(409).json({ error: '任务仍在生成中，请等待完成或失败后再删除' })
    }
    const [removed] = tasks.splice(index, 1)
    saveTasks()
    removeAssetIfUnused(removed.portraitFile)
    removeAssetIfUnused(removed.audioFile)
    removeAssetIfUnused(removed.videoFile)
    return res.json({ deleted: true })
  })
}
