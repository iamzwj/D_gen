import { localizeErrors } from './userErrors.js'
import { getKnowledgeSelection } from './knowledgeApi.js'
const configuredApiBase = import.meta.env.VITE_API_BASE_URL || ''

const apiBase = String(configuredApiBase).trim().replace(/\/$/, '')
const AUTH_TOKEN_KEY = 'diefa-auth-token-v1'
const AUTH_REMEMBER_KEY = 'diefa-auth-remember-v1'

export async function fetchTextModels(signal) {
  const response = await fetch(apiUrl('/api/text/models'), {
    signal,
    cache: 'no-store',
    headers: { Authorization: `Bearer ${getAuthToken()}` },
  })
  if (!response.ok) throw new Error('无法读取可用模型')
  return response.json()
}

export function getAuthToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY) || sessionStorage.getItem(AUTH_TOKEN_KEY) || ''
}

export function saveAuthToken(token, remember) {
  clearAuthToken()
  const storage = remember ? localStorage : sessionStorage
  storage.setItem(AUTH_TOKEN_KEY, token)
  storage.setItem(AUTH_REMEMBER_KEY, remember ? '1' : '0')
  window.dispatchEvent(new Event('dgen-auth-changed'))
}

export function clearAuthToken() {
  localStorage.removeItem(AUTH_TOKEN_KEY)
  localStorage.removeItem(AUTH_REMEMBER_KEY)
  sessionStorage.removeItem(AUTH_TOKEN_KEY)
  sessionStorage.removeItem(AUTH_REMEMBER_KEY)
  window.dispatchEvent(new Event('dgen-auth-changed'))
}

function apiUrl(path) {
  return apiBase ? `${apiBase}${path}` : path
}

export async function conversationHistoryRequest(id, { method = 'GET', body, signal, token = getAuthToken() } = {}) {
  const url = apiUrl('/api/conversation-history' + (id ? '/' + encodeURIComponent(id) : ''))
  const response = await fetch(url, { method, signal, cache: 'no-store',
    headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) },
    ...(body && { body: JSON.stringify(body) }),
  })
  if (!response.ok) throw Object.assign(new Error('对话同步失败'), { status: response.status })
  return response.json()
}

function assetUrl(url) {
  if (!url || !apiBase || !url.startsWith('/')) return url
  return `${apiBase}${url}`
}

export function waterfallReferenceForRequest(url) {
  if (!url || !apiBase) return url
  try {
    const source = new URL(url)
    const api = new URL(apiBase)
    if (source.origin === api.origin && source.pathname.startsWith('/api/')) return `${source.pathname}${source.search}`
  } catch { /* Keep data URLs and external image URLs unchanged. */ }
  return url
}

function hydrateWaterfallTask(task) {
  if (!task) return task
  return {
    ...task,
    referenceImages: (task.referenceImages || []).map(assetUrl),
    slots: (task.slots || []).map((slot) => ({ ...slot, url: assetUrl(slot.url) })),
  }
}

async function post(path, body, signal) {
  if (['/api/image', '/api/waterfall/tasks', '/api/video/tasks'].includes(path) && String(body.skillId || '').startsWith('external-')) {
    const token = getAuthToken()
    const { externalSkillPayload } = await import('./externalSkillClient.js')
    body = { ...body, localSkill: await externalSkillPayload(body.skillId, token) }
    if (getAuthToken() !== token) throw new Error('账号已切换，请重新选择 Skill')
  }
  if (['/api/image', '/api/waterfall/tasks', '/api/text', '/api/compliance/review'].includes(path) && !Object.hasOwn(body, 'knowledge')) body = { ...body, knowledge: getKnowledgeSelection() }
  let response
  try {
    response = await fetch(apiUrl(path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {}) },
      body: JSON.stringify(body),
      signal,
    })
  } catch {
    const error = new Error(signal?.aborted ? '回复等待超时，请稍后重试' : '网络连接暂时不可用，请稍后重试')
    error.status = 0
    throw error
  }
  const raw = await response.json().catch(() => {
    throw new Error(signal?.aborted ? '回复等待超时，请稍后重试' : '服务器返回内容不完整，请重试')
  })
  const rawError = typeof raw?.error === 'string' ? raw.error : ''
  const data = localizeErrors(raw)
  if (!response.ok) {
    const error = new Error(data.error || `请求失败 (${response.status})`)
    error.status = response.status
    error.rawError = rawError
    throw error
  }
  return data
}

export const requestLoginCode = (email) => post('/api/auth/login/code', { email })
export const loginAccount = (payload) => post('/api/auth/login', payload)
export const logoutAccount = () => post('/api/auth/logout', {})
export const recordPleaseDayAvatarDownload = () => post('/api/please-day/avatar-downloads', {})

export async function getPleaseDayAvatarDownloadCount() {
  const response = await fetch(apiUrl('/api/please-day/avatar-downloads'))
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `加载次数失败 (${response.status})`)
  return data
}

export async function getCurrentAccount() {
  const response = await fetch(apiUrl('/api/auth/me'), {
    headers: getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {},
  })
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(data.error || `登录状态无效 (${response.status})`), { status: response.status })
  return data
}

export const getAdminOverview = () => getAdminData('/api/admin/overview')
export const getModelMarket = (signal) => getAdminData('/api/admin/model-market', signal)
export const getServerStatus = (signal) => getAdminData('/api/admin/server-status', signal)
export const refreshServerStatus = () => post('/api/admin/server-status/refresh', {})

async function getAdminData(path, signal) {
  const response = await fetch(apiUrl(path), {
    signal,
    cache: 'no-store',
    headers: getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {},
  })
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `加载后台数据失败 (${response.status})`)
  return data
}

export const generateImage = (payload) => post('/api/image', payload)
export const uploadComplianceImage = (payload) => post('/api/compliance/uploads', payload)
export const uploadChatImage = (payload) => post('/api/chat-images', payload)
export const generateComplianceReview = (payload) => post('/api/compliance/review', payload)
export async function generateText(payload) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 120_000)
  try { return await post('/api/text', payload, controller.signal) }
  finally { clearTimeout(timer) }
}
export const uploadGoogleDriveImage = (payload) => post('/api/google-drive/uploads', payload)
export async function reconnectGoogleDrive() {
  const { url } = await post('/api/google-drive/reconnect', {})
  if (!url) throw new Error('无法打开 Google Drive 授权页面')
  window.location.assign(url)
}
export const uploadVideoReference = (payload) => post('/api/video/references', payload)
export const createVideoTask = (payload) => post('/api/video/tasks', payload)
export async function listVideoTasks(before) {
  const query = before ? '?' + new URLSearchParams({ before }) : ''
  let response
  try {
    response = await fetch(apiUrl('/api/video/tasks' + query), { cache: 'no-store', headers: getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {} })
  } catch {
    throw Object.assign(new Error('网络连接暂时不可用，请稍后重试'), { status: 0 })
  }
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(data.error || `加载视频任务失败 (${response.status})`), { status: response.status })
  return data
}
export async function getVideoTask(id) {
  let response
  try {
    response = await fetch(apiUrl(`/api/video/tasks/${encodeURIComponent(id)}`), { cache: 'no-store', headers: getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {} })
  } catch {
    throw Object.assign(new Error('网络连接暂时不可用，请稍后重试'), { status: 0 })
  }
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(data.error || `加载视频任务失败 (${response.status})`), { status: response.status })
  return data
}

function hydrateDigitalHumanAvatar(avatar) {
  if (!avatar) return avatar
  return {
    ...avatar,
    portraitUrl: assetUrl(avatar.portraitUrl),
    sampleAudioUrl: assetUrl(avatar.sampleAudioUrl),
  }
}

function hydrateDigitalHumanTask(task) {
  if (!task) return task
  return {
    ...task,
    portraitUrl: assetUrl(task.portraitUrl),
    audioUrl: assetUrl(task.audioUrl),
    videoUrl: assetUrl(task.videoUrl),
  }
}

export async function listDigitalHumanAvatars() {
  let response
  try {
    response = await fetch(apiUrl('/api/digital-human/avatars'), {
      cache: 'no-store',
      headers: getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {},
    })
  } catch {
    throw Object.assign(new Error('网络连接暂时不可用，请稍后重试'), { status: 0 })
  }
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(data.error || `加载数字人失败 (${response.status})`), { status: response.status })
  return { ...data, avatars: (data.avatars || []).map(hydrateDigitalHumanAvatar) }
}

export async function createDigitalHumanAvatar(payload) {
  const data = await post('/api/digital-human/avatars', payload)
  return { ...data, avatar: hydrateDigitalHumanAvatar(data.avatar) }
}

export async function updateDigitalHumanAvatar(id, payload) {
  const response = await fetch(apiUrl(`/api/digital-human/avatars/${encodeURIComponent(id)}`), {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {}),
    },
    body: JSON.stringify(payload),
  })
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(data.error || `更新数字人失败 (${response.status})`), { status: response.status })
  return { ...data, avatar: hydrateDigitalHumanAvatar(data.avatar) }
}

export async function deleteDigitalHumanAvatar(id) {
  const response = await fetch(apiUrl(`/api/digital-human/avatars/${encodeURIComponent(id)}`), {
    method: 'DELETE',
    headers: getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {},
  })
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(data.error || `删除数字人失败 (${response.status})`), { status: response.status })
  return data
}

export async function extractDigitalHumanAudio(file, purpose = 'clone') {
  let response
  try {
    response = await fetch(apiUrl(`/api/digital-human/extract-audio?purpose=${encodeURIComponent(purpose)}`), {
      method: 'POST',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'X-File-Name': encodeURIComponent(file.name || 'video.mp4'),
        ...(getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {}),
      },
      body: file,
    })
  } catch {
    throw Object.assign(new Error('网络连接暂时不可用，请稍后重试'), { status: 0 })
  }
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(data.error || `视频人声提取失败 (${response.status})`), { status: response.status })
  return data
}

export async function previewDigitalHumanSpeech(payload) {
  const data = await post('/api/digital-human/preview-speech', payload)
  return { ...data, audioUrl: assetUrl(data.audioUrl) }
}

export async function listDigitalHumanTasks() {
  let response
  try {
    response = await fetch(apiUrl('/api/digital-human/tasks'), {
      cache: 'no-store',
      headers: getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {},
    })
  } catch {
    throw Object.assign(new Error('网络连接暂时不可用，请稍后重试'), { status: 0 })
  }
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(data.error || `加载口播任务失败 (${response.status})`), { status: response.status })
  return { ...data, tasks: (data.tasks || []).map(hydrateDigitalHumanTask) }
}

export async function createDigitalHumanTask(payload) {
  const data = await post('/api/digital-human/tasks', payload)
  return { ...data, task: hydrateDigitalHumanTask(data.task) }
}

export async function getDigitalHumanTask(id) {
  let response
  try {
    response = await fetch(apiUrl(`/api/digital-human/tasks/${encodeURIComponent(id)}`), {
      cache: 'no-store',
      headers: getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {},
    })
  } catch {
    throw Object.assign(new Error('网络连接暂时不可用，请稍后重试'), { status: 0 })
  }
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(data.error || `查询口播任务失败 (${response.status})`), { status: response.status })
  return { ...data, task: hydrateDigitalHumanTask(data.task) }
}

export async function deleteDigitalHumanTask(id) {
  const response = await fetch(apiUrl(`/api/digital-human/tasks/${encodeURIComponent(id)}`), {
    method: 'DELETE',
    headers: getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {},
  })
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(data.error || `删除口播任务失败 (${response.status})`), { status: response.status })
  return data
}
export const createWaterfallTask = async (payload) => {
  const data = await post('/api/waterfall/tasks', payload)
  return { ...data, task: hydrateWaterfallTask(data.task) }
}

export async function getReportCandidates(template,count) {
  const response=await fetch(apiUrl('/api/pulin/report-candidates?'+new URLSearchParams({template,count})),{
    cache:'no-store',headers:{Authorization:'Bearer '+getAuthToken()}
  })
  if(!response.ok) throw new Error('暂时无法读取上次合照')
  const {items}=await response.json()
  return items.map(item=>({...item,references:item.references.map(assetUrl)}))
}

export async function getWaterfallTask(id) {
  const response = await fetch(apiUrl(`/api/waterfall/tasks/${encodeURIComponent(id)}`), { cache: 'no-store', headers: getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {} })
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.error || `加载任务失败 (${response.status})`)
    error.status = response.status
    throw error
  }
  return { ...data, task: hydrateWaterfallTask(data.task) }
}

export async function createConversationImageTask(payload) {
  const result = await createWaterfallTask({ ...payload, count: 1, surface: 'conversation' })
  if (result.user) window.dispatchEvent(new Event('dgen-image-credits-updated'))
  return result
}

const conversationImageWaits = new Map()

export function waitForConversationImageTask(id) {
  if (conversationImageWaits.has(id)) return conversationImageWaits.get(id)
  const promise = (async () => {
    const deadline = Date.now() + 11 * 60 * 1000
    let lastNetworkError = null
    while (Date.now() < deadline) {
      try {
        const result = await getWaterfallTask(id)
        lastNetworkError = null
        if (result.task.status !== 'running' && result.user) window.dispatchEvent(new Event('dgen-image-credits-updated'))
        if (result.task.status === 'running') {
          await new Promise((resolve) => setTimeout(resolve, 3_000))
          continue
        }
        const urls = (result.task.slots || []).filter((slot) => slot.status === 'succeeded' && slot.url).map((slot) => slot.url)
        if (urls.length) return { ...result, urls }
        const message = result.task.slots?.find((slot) => slot.error)?.error || result.task.error || '图片生成失败，请稍后重试'
        throw Object.assign(new Error(message), { terminal: true })
      } catch (error) {
        if (error.terminal || error.status === 401 || error.status === 404) throw error
        lastNetworkError = error
        await new Promise((resolve) => setTimeout(resolve, 3_000))
      }
    }
    throw lastNetworkError || new Error('图片生成等待超时，请稍后查看任务结果')
  })().finally(() => conversationImageWaits.delete(id))
  conversationImageWaits.set(id, promise)
  return promise
}

export async function listWaterfallTasks(offset = 0, limit = 8) {
  const response = await fetch(apiUrl(`/api/waterfall/tasks?offset=${offset}&limit=${limit}`), { cache: 'no-store', headers: getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {} })
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `加载任务失败 (${response.status})`)
  return { ...data, tasks: (data.tasks || []).map(hydrateWaterfallTask) }
}

export async function deleteBatchTask(id) {
  const response = await fetch(apiUrl(`/api/waterfall/tasks/${encodeURIComponent(id)}/permanent`), {
    method: 'DELETE', headers: { Authorization: `Bearer ${getAuthToken()}` },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.deleted) throw new Error(data.error || '任务删除失败，请刷新后重试')
}

export async function cancelWaterfallTask(id) {
  let response
  try {
    response = await fetch(apiUrl(`/api/waterfall/tasks/${encodeURIComponent(id)}`), { method: 'DELETE', headers: getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {} })
  } catch {
    throw Object.assign(new Error('网络连接暂时不可用，请稍后重试'), { status: 0 })
  }
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(data.error || `停止任务失败 (${response.status})`), { status: response.status })
  return { ...data, task: hydrateWaterfallTask(data.task) }
}

export async function fetchBatchImage(sourceUrl, { signal } = {}) {
  const path = `/api/batch-image?url=${encodeURIComponent(sourceUrl)}`
  const response = await fetch(apiUrl(path), {
    headers: getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {},
    signal,
  })
  if (!response.ok) {
    const data = await response.json().then(localizeErrors).catch(() => ({}))
    throw new Error(data.error || `图片下载失败 (${response.status})`)
  }
  return response.blob()
}

export async function fetchBatchSpreadsheet(sourceUrl, { signal } = {}) {
  const path = `/api/batch-spreadsheet?url=${encodeURIComponent(sourceUrl)}`
  const response = await fetch(apiUrl(path), {
    headers: getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {},
    signal,
  })
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `在线表格读取失败 (${response.status})`)
  return data
}

function imageExtension(contentType) {
  if (contentType.includes('jpeg')) return 'jpg'
  if (contentType.includes('webp')) return 'webp'
  if (contentType.includes('gif')) return 'gif'
  if (contentType.includes('svg')) return 'svg'
  return 'png'
}

function isTrustedApiOrigin(resolvedUrl) {
  try {
    const targetOrigin = new URL(resolvedUrl, window.location.origin).origin
    const trustedOrigin = new URL(apiBase || window.location.origin, window.location.origin).origin
    return targetOrigin === trustedOrigin
  } catch {
    return false
  }
}

function downloadImageBlob(sourceUrl) {
  const value = String(sourceUrl || '')
  const resolvedUrl = value.startsWith('/') ? apiUrl(value) : value
  const headers = isTrustedApiOrigin(resolvedUrl) && getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {}
  return fetch(resolvedUrl, { headers }).then(async (response) => {
    if (!response.ok) throw new Error(`图片下载失败（HTTP ${response.status}）`)
    if (!String(response.headers.get('content-type') || '').toLowerCase().startsWith('image/')) throw new Error('链接返回的不是图片')
    return response.blob()
  }).catch(async (directError) => {
    try { return await fetchBatchImage(resolvedUrl) } catch { throw directError }
  })
}

function triggerImageDownload(blob, baseName) {
  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = `${baseName}.${imageExtension(blob.type || '')}`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000)
}

async function actualImageResolution(blob) {
  const objectUrl = URL.createObjectURL(blob)
  try {
    const image = new Image()
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = objectUrl })
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('无法读取图片尺寸')
    return `${image.naturalWidth}x${image.naturalHeight}`
  } finally { URL.revokeObjectURL(objectUrl) }
}

function promptFilePrefix(prompt) {
  const text = Array.from(String(prompt || '').replace(/\s+/g, '').trim()).slice(0, 5).join('')
  return (text || '蝶发生成图片').replace(/[\\/:*?"<>|]/g, '_')
}

export async function downloadImageFile(sourceUrl, baseName = '蝶发生成图片') {
  triggerImageDownload(await downloadImageBlob(sourceUrl), baseName)
}

export async function downloadGeneratedImage(sourceUrl, prompt) {
  const blob = await downloadImageBlob(sourceUrl)
  let resolution = '未知尺寸'
  try { resolution = await actualImageResolution(blob) } catch { /* Keep the download available even if its metadata cannot be decoded. */ }
  triggerImageDownload(blob, `${promptFilePrefix(prompt)}_${resolution}`)
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('图片读取失败'))
    reader.readAsDataURL(file)
  })
}

export async function readWeeklyReports(signal) {
  const response = await fetch(apiUrl('/api/admin/weekly-reports'), {
    cache: 'no-store',
    headers: { Authorization: `Bearer ${getAuthToken()}` },
    signal,
  })
  const data = await response.json().then(localizeErrors).catch(() => ({}))
  if (!response.ok) throw new Error(data.error || '无法读取版本迭代报告')
  return data.reports
}

export const createWeeklyReport = () => post('/api/admin/weekly-reports', {})

export const previewCloudCard = (code) => post('/api/auth/cloud-cards/preview', { code })
export const redeemCloudCard = (code, expectedCredits) => post('/api/auth/cloud-cards/redeem', { code, expectedCredits })
export const getCloudCards = () => post('/api/admin/cloud-cards', {})
export const importCloudCards = (payload) => post('/api/admin/cloud-cards/import', payload)

export const getCloudCardCode = (id) => post('/api/admin/cloud-cards/copy', { id })

export const exportCloudCards = () => post('/api/admin/cloud-cards/export', {})

export const getFeatureClicks = signal => getAdminData('/api/admin/feature-clicks', signal)
export function countGeneration(feature) {
  const token = getAuthToken()
  if (!token) return
  void fetch(apiUrl('/api/feature-clicks'), {
    method: 'POST', keepalive: true,
    headers: {Authorization: 'Bearer ' + token, 'Content-Type':'application/json'},
    body: JSON.stringify({feature})
  }).catch(() => {})
}
