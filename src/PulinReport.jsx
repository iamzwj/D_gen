import { countGeneration } from './api.js'
import {reportAspect,cleanAreaFloor,teamDirection, checkContour, samePanel} from './pulinTeam.js'
import {snapshot as captureReport, previousReport, editReport} from './pulinHistory.js'
import { templates, templateKey, reportFields, reportValues, validateReport, drawReport } from './pulinTemplates.js'
import { imageCreditCost, UNIFORM_IMAGE_MODEL } from '../shared/modelCredits.js'
import { stampCollarEmblems } from './pulinCollarEmblem.js'
import { compressImageForUpload, isSupportedImageFile } from './imageUpload.js'
import { userError } from './userErrors.js'
import ComposerSelect from './ComposerSelect.jsx'
import WorkspaceLoading from './WorkspaceLoading.jsx'
import {
  DEFAULT_UNIFORM_POSE,
  availableUniformPoses,
  maleUniformAccessory,
  resolveUniformPose,
  uniformPoseDirection,
  uniformPoseLabel,
} from './pulinUniformRules.js';
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

function useTitleActionsTarget() {
  const [target, setTarget] = useState(null)
  useLayoutEffect(() => {
    setTarget(document.getElementById('workspace-title-actions'))
  }, [])
  return target
}
import { getReportCandidates, createConversationImageTask, downloadGeneratedImage, fileToDataUrl, waitForConversationImageTask } from './api.js'
import { imageDropProps } from './imageDropUpload.js'
import ImagePreview from './ImagePreview.jsx'
import './pulinReport.css'

const seasons = [
  { id: 'summer', name: '夏季', clothes: '白色短袖衬衫，深色西裤，黑色皮鞋' },
  { id: 'spring', name: '春秋', clothes: '白色长袖衬衫，深色西裤，黑色皮鞋，深色合身西装外套' },
  { id: 'winter', name: '冬季', clothes: '白色长袖衬衫，深色西装和西裤，黑色皮鞋，外穿深色长款大衣' },
]
const pulinStyles = [
  { ...seasons[0], name: '款式1' },
  { id: 'pulin-long', name: '款式2', clothes: '白色长袖衬衫，深色西裤，黑色皮鞋，单穿衬衫，不搭配外套' },
  { ...seasons[1], name: '款式3' },
  { ...seasons[2], name: '款式4' },
]
const pulinHalfStyles = pulinStyles.map(style => ({ ...style, id: `${style.id}-half`, half: true }))
const genericStyles = [
  { ...seasons[0], name: '款式1' },
  { id: 'generic-long', name: '款式2', clothes: '白色长袖衬衫，深色西裤，黑色皮鞋' },
  { ...seasons[1], name: '款式3' },
  { ...seasons[2], name: '款式4' },
]
const genericHalfStyles = genericStyles.map(style => ({ ...style, id: `${style.id}-half`, half: true }))
function vankeExampleUrl(id, gender) {
  const file = gender === 'male' ? id.replace('vanke-', 'vanke-male-') : id
  const ext = gender === 'male' ? 'webp' : 'jpg'
  return `/uniform-examples/${file}.${ext}?v=badge-8`
}
const vankeNameplate = 'vanke-nameplate.png'
const yanxuanFullBadge = { file: 'yanxuan-logo.png', x: 0.585, y: 0.292, width: 0.085 }

const poloUniforms = [
  { business: '研选家POLO衫', brand: '研选家', prefix: 'yanxuan', logo: 'yanxuan-logo.png' },
  { business: '万物云POLO衫', brand: '万物云', prefix: 'onewo', logo: 'onewo-logo.png' },
  { business: '万科物业小黄衫', brand: '万科物业', prefix: 'vanke', logo: vankeNameplate },
]
const poloStyles = [
  { id: 'short', name: '短袖' },
  { id: 'long', name: '长袖' },
]
function poloSeasons(uniform, half) {
  return poloStyles.map(({ id, name }) => ({
    id: `${uniform.prefix}-${id}${half ? '-half' : ''}`,
    name,
    half,
    clothes: uniform.prefix === 'vanke'
      ? `浅暖黄色${name}翻领小黄衫，同色小纽扣，下摆自然垂在裤腰外并完整盖住裤腰，禁止将任何一侧衣摆扎进裤子；搭配黑色直筒长裤、黑色皮鞋`
      : `深海军蓝${name} POLO 衫，下摆自然垂在裤腰外并完整盖住裤腰，禁止将任何一侧衣摆扎进裤子；搭配黑色直筒长裤、纯白运动鞋`,
  }))
}
const allSeasons = [...pulinStyles, ...pulinHalfStyles, genericStyles[1], genericHalfStyles[1], ...poloUniforms.flatMap(uniform => [...poloSeasons(uniform, false), ...poloSeasons(uniform, true)])]
const initial = { portrait: '', uniformBusiness: '', uniformColor: '', gender: '', framing: 'full', cards: {}, wardrobeHistory: [], selectedWardrobe: [], mode: 'single', people: [], personGenders: {}, selected: '', title: '业绩战报', subtitle: '', data: '', report: '', region: '', performance: '', team: '', perPerson: '', inventory: '', rentals: '', newHomes: '' }
function wardrobePhotos(draft) {
  const photos = [...(draft.wardrobeHistory || [])];
  for (const [seasonId, card] of Object.entries(draft.cards || {})) {
    if (card.url && !photos.some(photo => photo.url === card.url)) photos.push({id:card.url,url:card.url,seasonId});
  }
  return photos;
}
function uniformStyleName(season) {
  if (season.name.startsWith('款式')) return season.name
  const sleeve = poloStyles.findIndex(style => style.name === season.name)
  return `款式${sleeve >= 0 ? sleeve + 1 : seasons.findIndex(style => style.name === season.name) + 1}`
}
function wardrobeName(photo) {
  const season=allSeasons.find(item=>item.id===photo.seasonId);
  return season ? `${uniformStyleName(season)}${season.half ? '半身' : '全身'}` : '人物着装照';
}
const listeners = new Set()
let state = initial
let loadedKey = ''
let loadPromise
const taskStates = new Map()
const active = new Set()
const submittingUniformCards = new Set()
const uniformCardKey = (owner, season) => `${owner}:${season}`
function key(taskId) { return 'pulin-report:' + taskId }
function database() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('dgen-pulin-report', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('drafts')
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
  })
}
async function readDraft(id) {
  const db = await database()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('drafts', 'readonly')
    const req = tx.objectStore('drafts').get(id)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
    tx.oncomplete = () => db.close()
  })
}
let writes = Promise.resolve()
function archivePrefix(account) {
  return 'pulin-history:' + encodeURIComponent(account) + ':'
}

async function getHistory(account, threads) {
  await writes
  const db = await database()
  try {
    const store = db.transaction('drafts','readonly').objectStore('drafts')
    const read = request => new Promise((resolve,reject)=>{
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const prefix = archivePrefix(account)
    const [items,...legacy] = await Promise.all([
      read(store.getAll(IDBKeyRange.bound(prefix,prefix+'\uffff'))),
      ...threads.map(async ({id,updatedAt})=>previousReport(await read(store.get(key(id))),id,updatedAt,account))
    ])
    return [...items,...legacy.filter(Boolean)].sort((a,b)=>b.time.localeCompare(a.time))
  } finally { db.close() }
}

function update(change, id = loadedKey, archive = []) {
  const current = taskStates.get(id) || (id === loadedKey ? state : initial)
  const next = typeof change === 'function' ? change(current) : { ...current, ...change }
  taskStates.set(id, next)
  const wasRunning = (current.reportStatus === 'running' || Object.values(current.cards || {}).some(card => card.status === 'running'))
  const isRunning = (next.reportStatus === 'running' || Object.values(next.cards || {}).some(card => card.status === 'running'))
  if (wasRunning !== isRunning) window.dispatchEvent(new CustomEvent('pulin-report-status', { detail: { id: id.slice('pulin-report:'.length), status: isRunning ? 'running' : 'idle' } }))
  if (id === loadedKey) state = next
  const snapshot = structuredClone(next)
  writes = writes.catch(() => {}).then(async () => {
    const db = await database()
    return new Promise((resolve, reject) => {
      const tx = db.transaction('drafts', 'readwrite')
      const store = tx.objectStore('drafts')
      store.put(snapshot, id)
      for (const item of archive) {
        store.put(item, archivePrefix(item.account)+item.id)
      }
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onerror = () => { db.close(); reject(tx.error) }
    })
  }).catch(() => { state = { ...state, storageError: '本地保存失败，刷新后草稿可能丢失。' }; listeners.forEach(fn => fn(state)) })
  if (id === loadedKey) listeners.forEach(fn => fn(state))
}
async function initialize(taskId) {
  const id = key(taskId)
  if (loadedKey === id) return
  if (loadPromise) await loadPromise
  loadPromise = (async () => {
    const draft = taskStates.get(id) || await readDraft(id).catch(() => null)
    state = draft && draft !== initial ? { ...initial, ...draft } : initial
    if (state.uniformBusiness === 'generic' && state.uniformColor === 'white') {
      state = { ...state, uniformColor: 'black', wardrobeHistory: wardrobePhotos(state), wardrobeBatchId: crypto.randomUUID(), cards: {}, selected: '' }
    }
    taskStates.set(id, state)
    loadedKey = id
    listeners.forEach(fn => fn(state))
    if (state.reportStatus === 'running') {
      if (state.reportTaskId) void finishTeamReport(state.reportTaskId, id)
      else if (state.teamPipeline) update({ reportStatus: 'error', reportError: '旧版合影任务已停用，请重新点击生成战报。', teamPipeline: null }, id)
      else update({ reportStatus: 'error', reportError: '提交状态未确认，请先检查生成记录再重试。' }, id)
    }
    for (const [season, card] of Object.entries(state.cards)) {
      if (card.status === 'running' && card.taskId) void finish(season, card.taskId, id)
      else if (card.status === 'running' && !submittingUniformCards.has(uniformCardKey(id, season))) update(current => ({ ...current, cards: { ...current.cards, [season]: { status: 'error', error: '任务提交状态未确认，请检查生成记录后重试。' } } }), id)
    }
  })()
  await loadPromise
  loadPromise = null
}
export async function resumePulinReportTasks(taskId) {
  const owner = key(taskId)
  const draft = taskStates.get(owner) || await readDraft(owner).catch(() => null)
  if (!draft) return
  taskStates.set(owner, draft)
  if (draft.reportStatus === 'running' && draft.reportTaskId) void finishTeamReport(draft.reportTaskId, owner)
  else if (draft.reportStatus === 'running' && draft.teamPipeline) update({ reportStatus: 'error', reportError: '旧版合影任务已停用，请重新点击生成战报。', teamPipeline: null }, owner)
  const cards = Object.entries(draft.cards || {})
  for (const [season, card] of cards) {
    if (card.status === 'running' && card.taskId) void finish(season, card.taskId, owner)
    else if (card.status === 'running' && !submittingUniformCards.has(uniformCardKey(owner, season))) update(current => ({ ...current, cards: { ...current.cards, [season]: { status: 'error', error: '任务提交状态未确认，请检查生成记录后重试。' } } }), owner)
  }
  const current = taskStates.get(owner)
  window.dispatchEvent(new CustomEvent('pulin-report-status', { detail: { id: taskId, status: (current.reportStatus === 'running' || Object.values(current.cards || {}).some(card => card.status === 'running')) ? 'running' : 'idle' } }))
}
const uniformVersion = (id, pulin, generic) => generic && /^(summer|generic-long|spring)(-half)?$/.test(id) ? 5 : pulin && id.startsWith('summer') ? 6 : id.startsWith('vanke-') ? 6 : id.startsWith('yanxuan-') ? 4 : 3

async function finish(id, taskId, owner) {
  if (active.has(taskId)) return
  active.add(taskId)
  try {
    const result = await waitForConversationImageTask(taskId)
    const card = taskStates.get(owner)?.cards[id]
    const url = card?.cropToFraming
      ? await cropPortraitPhoto(result.urls[0], id.endsWith('-half'), card.poloLogo || (card.applyYanxuanLogo ? poloUniforms[0].logo : undefined))
      : result.urls[0]
    update(current => ({ ...current, wardrobeHistory: [...wardrobePhotos(current), {id:url,url,seasonId:id,batchId:current.wardrobeBatchId || 'legacy'}], cards: { ...current.cards, [id]: { status: 'done', url, uniformVersion: uniformVersion(id, card?.pulin, card?.generic), gender: current.cards[id]?.gender || current.gender } } }), owner)
  } catch (error) {
    update(current => ({ ...current, cards: { ...current.cards, [id]: { ...current.cards[id], status: 'error', error: error.message } } }), owner)
  } finally { active.delete(taskId) }
}
const uniformColors = [
  { value: 'black', label: '黑' },
  { value: 'gray', label: '灰' },
]
const resolveUniformColor = value => uniformColors.find(option => option.value === value) ?? uniformColors[0]

async function buildUniformPromptPayload({ portrait, uniformBusiness, uniformColor, gender, pose, season }) {
  const generic = uniformBusiness === 'generic'
  const polo = poloUniforms.find(uniform => uniform.business === uniformBusiness)
  const { value: colorId } = resolveUniformColor(uniformColor)
  const resolvedPose = resolveUniformPose(pose, { uniformBusiness, gender })
  const images = [await compressReference(portrait)]
  const female = !generic && !polo && gender === 'female'
  if (female) {
    const collarReferences = await Promise.all([
      `/uniform-examples/pulin-female-${season.id}.webp`,
      '/pulin-collar-emblem-reference.png',
    ].map(async path => {
      const response = await fetch(path)
      if (!response.ok) throw new Error('着装参考图加载失败，请重试')
      return fileToDataUrl(await response.blob())
    }))
    images.push(...collarReferences)
  }
  const isVanke = polo?.prefix === 'vanke'
  if (isVanke) {
    const response = await fetch(vankeExampleUrl(season.id, gender))
    if (!response.ok) throw new Error('着装示意图加载失败，请重试')
    images.push(await fileToDataUrl(await response.blob()))
  }
  const vankePoseClause = resolvedPose === DEFAULT_UNIFORM_POSE
    ? '第二张参考图是本次着装、发型、正面姿势和取景的模板。'
    : '第二张参考图仅作为本次着装版型、发型头饰、背景和胸标位置的模板；人物身体与手部动作必须按后文指定的站姿动作执行，不要沿用第二张图的垂手站姿。'
  const accessory = isVanke
    ? `${vankePoseClause}只使用第一张图还原人物身份，不继承第一张图的转头、拍摄角度、服装或背景。严格复现第二张图的平视正脸，鼻梁居中，双眼直视镜头，双肩水平并正对镜头；禁止侧脸、三分之二侧面、歪头或转肩。${gender === 'male' ? '发型以本人照片为准，禁止丸子发髻、黑色发网和头花。' : '两款女装都必须将全部长发收起梳成丸子发髻，严格复现第二张参考图头顶的黑色网状发网及紧贴发髻两侧的黄绿色黑边缎带发饰（发饰样式必须与第二张图完全一致，禁止画成大蝴蝶结或带花瓣的植物花朵），正面清晰可见。禁止披发、散发、低马尾以及肩部垂发，不沿用原照发型。'}保留浅灰背景。衣服为图中的浅暖黄色针织 ${season.name} POLO 衫，套头结构，同色三扣短门襟止于上胸；第三颗扣子下方直到裤腰必须是连续无缝的整片针织面料，没有纽扣、开口、门襟缝线或纵向压线；袖口使用针织收口。上衣下摆必须自然垂在裤腰外并完整盖住裤腰，禁止将任何一侧衣摆扎进裤子。匹配模板的头肩大小和胸口高度；两枚胸标由系统合成，对应位置保留平整纯色布面，不画标识、胸牌或文字。严格匹配模板领尖、腋下及胸部在画面中的位置，确保徽章落在胸前而非袖笼附近。`
    : polo
    ? `使用深海军蓝翻领 POLO 衫，正面白色小纽扣。整件衣服保持纯色，禁止任何标志、刺绣、文字、胸牌、领花或领带。人物正面居中、双肩水平，头发、手臂不得遮挡左胸。给后期胸标预留平整布面，佩戴者左胸中心约在画面横向 ${season.half ? '67%、纵向 61%' : '58.5%、纵向 29%'}（从左上角算起）。`
    : generic ? `佩戴暗蓝色领带。服装不带品牌标识或工牌。` : female
    ? '第二张参考图是本次女款着装与领花的唯一标准示范（只使用第一张图还原人物五官、发型与身份，不继承第二张图的人脸，也不继承第一张图的服装）。领口必须佩戴与第二张参考图完全一致的柔和浅蜜桃橙色（浅橙粉色）素面双尖领花：纯色细密织纹、无任何杂色条纹或斑驳纹理，禁止卡其褐色、土黄色或粗麻质感；版型、宽度、长度及在衬衫领口下的垂坠位置完全复现第二张图（穿西装外套时领花位于西装领口内侧，两侧边缘被西装翻领自然遮住一部分，禁止压在西装翻领外面）。第三张图是同一枚领花圆徽的近照，仅作为圆徽的轮廓、底色与图案依据：徽面为哑光浅米色，中央为深灰色向右飞鸟剪影，保留鸟喙、展开双翼和尖尾，不改画为圆点、眼形、空心圆或其他图案，圆徽保持小巧、不放大，位置固定于双尖领花的顶部中央。禁止长领带和横向蝴蝶结。'
    : maleUniformAccessory(season.id)
  const femaleSpring = female && (season.id === 'spring' || season.id === 'spring-half')
  const clothingColor = colorId === 'gray' ? '中灰' : '黑'
  const shortShirtOnly = season.id.startsWith('summer')
  const longShirtOnly = season.id.startsWith('generic-long')
  const genericJacket = shortShirtOnly
    ? '款式1，上身最外层只能是短袖衬衫。衬衫袖口、肩部和胸前完整可见。禁止穿西装外套、马甲、开衫、大衣或其他外搭。'
    : longShirtOnly
      ? '款式2，上身最外层只能是长袖衬衫，单穿长袖衬衫，不搭配外套。衬衫长袖、袖口、肩部和胸前完整可见。禁止穿西装外套、马甲、开衫、大衣或其他外搭。'
      : `款式3，必须在长袖衬衫外穿${clothingColor}色西装外套，清楚显示西装翻领、外套肩线及袖子。`
  const clothes = generic
    ? `${genericJacket}${colorId === 'black' ? '白色' : '浅蓝色'}衬衫，${clothingColor}色西裤，黑色皮鞋`
    : femaleSpring ? '黑色合身西装外套，内搭白色长袖衬衫，黑色西裤和黑色皮鞋。' : season.clothes
  const vankeFullFraming = '保持人物真实自然的约7头身比例和自然腿长，禁止头小腿长或拉长躯干腿部，镜头比示意图稍拉远。完整保留头顶到鞋底，人物高度约占画面高度的 86%，头顶及鞋底各留约 7% 的背景，人物居中。'
  const framing = season.half
    ? '5:7 竖版半身职业照。镜头拉远，完整拍到头顶、发髻、双肩、胸部和腹部，画面下缘落在腹部，不出现裤腿。以最终裁切后为准，最高发丝或发饰与画面上缘之间留出约 8% 画高的背景，两侧肩部也留出裁切余量。禁止头贴边、裁掉头发或拍成大头特写，领口配饰完整可见。参考图的取景和人物大小如与此规则冲突，以此规则为准。'
    : isVanke
      ? vankeFullFraming
      : '9:16 竖版全身构图，完整头部到鞋子，左右各留边，四肢和衣物远离画面边缘。'
  const badgeClearance = polo
    ? `${isVanke && gender !== 'male' ? '' : '保留原有发型，长发自然拨到肩后。'}预留的${isVanke ? '左右两处胸标布面' : '左胸胸标布面'}必须完整露出，头发、手臂和配饰不得遮挡。`
    : ''
  const poseDirection = uniformPoseDirection(resolvedPose, { isPolo: Boolean(polo), isVanke })
  const prompt = `第一张参考图仅用于还原人物。生成同一个人的真人写实职业肖像，保持五官、年龄、肤色和身份特征，不换脸，不卡通。${generic ? '必须严格按以下服装换装，不继承人物参考图里的衣服：' : `${season.name}着装：`}${clothes}。${accessory}${badgeClearance}${generic || polo ? '' : '西装和大衣的翻领及胸前保持纯色面料，不添加胸徽、胸牌、别针或胸针。'}${poseDirection}浅灰背景。均匀柔光，眼睛和领口清晰对焦，保留自然肤质，避免脸部色带和过度磨皮。${framing}不加文字。`
  return { images, prompt, pulin: !generic && !polo, generic }
}

async function generate(season, owner = loadedKey) {
  const draft = taskStates.get(owner) || state
  const reference = draft.portrait
  const generic = draft.uniformBusiness === 'generic'
  const polo = poloUniforms.find(uniform => uniform.business === draft.uniformBusiness)
  if (!reference || (!generic && !polo && !['female', 'male'].includes(draft.gender)) || draft.cards[season.id]?.status === 'running') return
  const submissionKey = uniformCardKey(owner, season.id)
  submittingUniformCards.add(submissionKey)
  update(current => ({ ...current, cards: { ...current.cards, [season.id]: { status: 'running', cropToFraming: true, ...(polo && { poloLogo: polo.logo }), gender: draft.gender } } }), owner)
  try {
    const { images, prompt, pulin } = await buildUniformPromptPayload({
      portrait: reference,
      uniformBusiness: draft.uniformBusiness,
      uniformColor: draft.uniformColor,
      gender: draft.gender,
      season,
    })
    const result = await createConversationImageTask({
      prompt, images, model: UNIFORM_IMAGE_MODEL, resolution: '1k', quality: 'high', aspectRatio: season.half ? '3:4' : '9:16', knowledge: {},
    })
    const taskId = result.task.id
    update(current => ({ ...current, cards: { ...current.cards, [season.id]: { ...current.cards[season.id], status: 'running', taskId, pulin, generic } } }), owner)
    submittingUniformCards.delete(submissionKey)
    await finish(season.id, taskId, owner)
  } catch (error) {
    update(current => ({ ...current, cards: { ...current.cards, [season.id]: { ...current.cards[season.id], status: 'error', error: error.message } } }), owner)
  } finally { submittingUniformCards.delete(submissionKey) }
}
function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('图片读取失败，请重新选择'))
    image.src = source
  })
}
async function compressReference(source, maxEdge = 1600) {
  const image = await loadImage(source)
  const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) throw new Error('无法处理人物参考图，请重新选择照片')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  try {
    return canvas.toDataURL('image/jpeg', 0.86)
  } catch {
    throw new Error('无法处理人物参考图，请重新选择照片')
  }
}
async function teamIdentityReference(source, index, locate) {
  const image = await loadImage(source)
  const canvas = document.createElement('canvas')
  canvas.width = locate ? 1800 : 1400; canvas.height = 1600
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, 1600)
  const scale = Math.min(850 / image.width, 1450 / image.height)
  ctx.drawImage(image, (850-image.width*scale)/2, 110, image.width*scale, image.height*scale)
  // Teams use the detected face. Preserve the existing crop for solo reports.
  if (locate) {
    const {detection:{box}} = await locate(image,index)
    const side = Math.min(image.width,image.height, Math.max(box.width,box.height)*1.75)
    const left = Math.max(0, Math.min(image.width-side,box.x+(box.width-side)/2))
    const top = Math.max(0, Math.min(image.height-side,box.y+(box.height-side)/2))
    ctx.drawImage(image,left,top,side,side,870,110,910,910)
  } else {
    const cropWidth = Math.min(image.width, image.height * .65)
    const cropHeight = Math.min(image.height, cropWidth * 1.3)
    ctx.drawImage(image, (image.width-cropWidth)/2, 0, cropWidth, cropHeight, 870, 110, 510, 663)
  }
  ctx.fillStyle = '#111'; ctx.font = 'bold 38px sans-serif'
  ctx.fillText(`人物 ${index + 1} / 同一人的原图与${locate?"":"上半身"}细节`, 35, 65)
  return canvas.toDataURL('image/jpeg', .95)
}
function isShirtFabricPixel(red, green, blue, alpha, yellowShirt) {
  if (alpha !== 255) return false
  return yellowShirt
    ? red >= 165 && green >= 145 && red >= green && red - green <= 38 && green - blue >= 28
    : blue >= red + 7 && blue >= green + 4 && blue <= 150
}

function isUniformBadgeFabric(data, yellowShirt) {
  for (let pixel = 0; pixel < data.length; pixel += 4) {
    const red = data[pixel]
    const green = data[pixel + 1]
    const blue = data[pixel + 2]
    const matchesFabric = yellowShirt
      ? red >= 165 && green >= 145 && red >= green && red - green <= 48 && green >= blue + 8
      : blue >= red + 7 && blue >= green + 4 && blue <= 150
    if (!matchesFabric || data[pixel + 3] !== 255) return false
  }
  return true
}

function detectShirtChest(context, width, height, yellowShirt) {
  const yStart = Math.floor(height * 0.14)
  const yEnd = Math.floor(height * 0.62)
  const xBandStart = Math.floor(width * 0.42)
  const xBandEnd = Math.ceil(width * 0.58)
  const bandData = context.getImageData(xBandStart, yStart, xBandEnd - xBandStart, yEnd - yStart).data
  const bandWidth = xBandEnd - xBandStart
  const rowHasShirt = []
  for (let row = 0; row < yEnd - yStart; row++) {
    let hits = 0
    for (let col = 0; col < bandWidth; col++) {
      const idx = (row * bandWidth + col) * 4
      if (isShirtFabricPixel(bandData[idx], bandData[idx + 1], bandData[idx + 2], bandData[idx + 3], yellowShirt)) hits++
    }
    rowHasShirt.push(hits >= bandWidth * 0.45)
  }
  let bestTop = -1, bestBot = -1, curTop = -1, gap = 0
  for (let row = 0; row < rowHasShirt.length; row++) {
    if (rowHasShirt[row]) {
      if (curTop === -1) curTop = row
      gap = 0
      if (row - curTop > bestBot - bestTop) { bestTop = curTop; bestBot = row }
    } else if (curTop !== -1) {
      gap++
      if (gap > 4) { curTop = -1; gap = 0 }
    }
  }
  if (bestTop < 0 || (bestBot - bestTop) < height * 0.16) return null
  const shirtH = bestBot - bestTop
  const chestY = yStart + bestTop + Math.round(shirtH * (yellowShirt ? 0.24 : 0.225))
  const xScanStart = Math.floor(width * 0.20)
  const xScanEnd = Math.ceil(width * 0.80)
  const rowData = context.getImageData(xScanStart, chestY, xScanEnd - xScanStart, 1).data
  let spanLeft = -1, spanRight = -1, curLeft = -1, xGap = 0
  for (let col = 0; col < xScanEnd - xScanStart; col++) {
    const idx = col * 4
    const hit = isShirtFabricPixel(rowData[idx], rowData[idx + 1], rowData[idx + 2], rowData[idx + 3], yellowShirt)
    if (hit) {
      if (curLeft === -1) curLeft = col
      xGap = 0
      if (col - curLeft > spanRight - spanLeft) { spanLeft = curLeft; spanRight = col }
    } else if (curLeft !== -1) {
      xGap++
      if (xGap > Math.max(6, Math.round(width * 0.015))) { curLeft = -1; xGap = 0 }
    }
  }
  if (spanLeft < 0 || (spanRight - spanLeft) < width * 0.25) return null
  const xLeft = (xScanStart + spanLeft) / width
  const xRight = (xScanStart + spanRight) / width
  const upperChestY = yStart + bestTop + Math.round(shirtH * 0.205)
  let minTorsoSpan = Infinity, torsoCenter = (xLeft + xRight) / 2
  for (const frac of [0.50, 0.54, 0.58, 0.62]) {
    const wy = Math.min(height - 1, yStart + bestTop + Math.round(shirtH * frac))
    const wData = context.getImageData(xScanStart, wy, xScanEnd - xScanStart, 1).data
    let wLeft = -1, wRight = -1, wCur = -1, wGap = 0
    for (let col = 0; col < xScanEnd - xScanStart; col++) {
      const idx = col * 4
      if (isShirtFabricPixel(wData[idx], wData[idx + 1], wData[idx + 2], wData[idx + 3], yellowShirt)) {
        if (wCur === -1) wCur = col
        wGap = 0
        if (col - wCur > wRight - wLeft) { wLeft = wCur; wRight = col }
      } else if (wCur !== -1) {
        wGap++
        if (wGap > 4) { wCur = -1; wGap = 0 }
      }
    }
    if (wLeft >= 0 && (wRight - wLeft) >= width * 0.18) {
      const spanRatio = (wRight - wLeft) / width
      if (spanRatio < minTorsoSpan) {
        minTorsoSpan = spanRatio
        torsoCenter = ((xScanStart + wLeft) / width + (xScanStart + wRight) / width) / 2
      }
    }
  }
  const chestSpan = xRight - xLeft
  const torsoSpan = minTorsoSpan < 0.36 ? minTorsoSpan : (Number.isFinite(minTorsoSpan) ? minTorsoSpan : chestSpan) * 0.64
  return { center: (xLeft + xRight) / 2, span: chestSpan, chestY: chestY / height, upperChestY: upperChestY / height, torsoCenter, torsoSpan }
}

async function cropPortraitPhoto(url, half, poloLogo) {
  const image = await loadImage(url)
  const { naturalWidth, naturalHeight } = image
  const ratio = half ? 5 / 7 : 9 / 16
  const width = Math.min(naturalWidth, naturalHeight * ratio)
  const height = width / ratio
  if (!poloLogo && Math.abs(naturalWidth - width) < 1 && Math.abs(naturalHeight - height) < 1) return url

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const x = (naturalWidth - width) / 2
  const y = half ? 0 : (naturalHeight - height) / 2
  const context = canvas.getContext('2d')
  context.drawImage(image, x, y, width, height, 0, 0, canvas.width, canvas.height)
  if (poloLogo) {
    const isYellow = poloLogo === vankeNameplate
    const chest = !half ? detectShirtChest(context, canvas.width, canvas.height, isYellow) : null
    const badges = isYellow
      ? [
          {
            file: 'vanke-shield.png',
            x: half ? 0.36 : chest ? chest.center - 0.185 * chest.span : 0.432,
            y: half ? 0.65 : chest ? chest.chestY : 0.285,
            width: half ? 0.093 : chest ? Math.min(0.062, Math.max(0.048, chest.span * 0.132)) : 0.055,
          },
          {
            file: poloLogo,
            x: half ? 0.64 : chest ? chest.center + 0.16 * chest.span : 0.562,
            y: half ? 0.63 : chest ? chest.chestY - 0.004 : 0.281,
            width: half ? 0.12 : chest ? Math.min(0.08, Math.max(0.062, chest.span * 0.17)) : 0.072,
          },
        ]
      : !half && poloLogo === yanxuanFullBadge.file
        ? [{
            ...yanxuanFullBadge,
            x: chest ? chest.torsoCenter + 0.28 * chest.torsoSpan : yanxuanFullBadge.x,
            y: chest ? chest.upperChestY : yanxuanFullBadge.y,
            width: chest ? Math.min(0.082, Math.max(0.060, chest.torsoSpan * 0.27)) : yanxuanFullBadge.width,
          }]
        : [{
            file: poloLogo,
            x: half ? 0.67 : chest ? chest.center + 0.19 * chest.span : 0.585,
            y: half ? 0.61 : chest ? chest.chestY : 0.292,
            width: half ? 0.135 : chest ? Math.min(0.092, Math.max(0.072, chest.span * 0.19)) : 0.085,
          }]
    const logos = await Promise.all(badges.map(({ file }) => loadImage(`/uniform-examples/${file}${file === vankeNameplate ? '?v=5' : ''}`)))
    context.imageSmoothingQuality = 'high'
    const placements = badges.map((badge, i) => {
      const logo = logos[i]
      const logoWidth = canvas.width * badge.width
      const logoHeight = logoWidth * logo.naturalHeight / logo.naturalWidth
      const left = canvas.width * badge.x - logoWidth / 2
      const top = canvas.height * badge.y - logoHeight / 2
      const sampleX = Math.floor(left)
      const sampleY = Math.floor(top)
      const { data } = context.getImageData(sampleX, sampleY, Math.ceil(left + logoWidth) - sampleX, Math.ceil(top + logoHeight) - sampleY)
      if (!isUniformBadgeFabric(data, poloLogo === vankeNameplate)) {
        throw new Error('胸标区域未完整露出，请重试生成。')
      }
      return [logo, left, top, logoWidth, logoHeight]
    })
    for (const placement of placements) context.drawImage(...placement)
  }
  return canvas.toDataURL('image/png')
}
async function runTeamPipeline(owner) {
  const runtime = 'team-pipeline:' + owner
  if (active.has(runtime)) return
  active.add(runtime)
  try {
    let job = taskStates.get(owner).teamPipeline
    const outcomes = await Promise.allSettled(job.sources.map(async (_, index) => {
      if (job.people[index]?.url) return
      let taskId=job.people[index]?.taskId
      if (!taskId) {
        const result=await createConversationImageTask({prompt:'严格以参考图还原这一个人，不换脸、不美化、不调整五官，保留独有脸型、眼睛、鼻子、嘴、年龄、肤色和发型。仅更换为春秋着装：深色合身西装、白衬衫、黑皮鞋。默认佩戴橙色行政长领带，领带必须有清晰细长的垂直形状，禁止领花、蝴蝶结和短飘带；只有长发且女性特征明显时才佩戴橙色领花，无法确定时一律使用橙色领带。完整头到鞋，浅灰背景，不加文字。',images:[await compressReference(job.sources[index])],model:UNIFORM_IMAGE_MODEL,resolution:'1k',quality:'high',aspectRatio:'9:16',knowledge:{}})
        taskId=result.task.id
        job.people[index]={taskId}
        update({teamPipeline:structuredClone(job)},owner)
      }
      const result=await waitForConversationImageTask(taskId)
      if (!result.urls?.[0]) throw new Error(`第${index+1}个人物形象没有返回图片`)
      job.people[index]={taskId,url:result.urls[0]}
      update(current=>({...current,teamPipeline:structuredClone(job),wardrobeHistory:[...wardrobePhotos(current),{id:result.urls[0],url:result.urls[0],seasonId:'spring'}]}),owner)
    }))
    const failed = outcomes.find(result => result.status === 'rejected')
    if (failed) throw failed.reason

    if (!job.groupTaskId) {
      const images=await Promise.all(job.people.map((person,index)=>teamIdentityReference(job.sources[index],index)))
      const result=await createConversationImageTask({prompt:`每张参考板是对应人物的原始照片与面部细节，逐一严格对照原图保留不同人物的真实身份，不得混合、平均或复制五官。为各人生成春秋着装后组合为合照，恰好${images.length}人，不新增、不重复，逐一保持编号对应的真实面貌、年龄、肤色与发型；深色西装白衬衫，默认每人佩戴清晰细长的橙色行政领带，只有长发且女性特征明显的人使用橙色领花，不确定一律领带。禁止把领带画成领花或蝴蝶结。部分站立部分坐在黑色椅子，头到鞋完整。纯#00ff00背景，无阴影无文字。`,images,model:UNIFORM_IMAGE_MODEL,resolution:'2k',quality:'high',aspectRatio:'1:1',knowledge:{},removeBackground:true,backgroundColor:'#00ff00'})
      job.groupTaskId=result.task.id
      update({teamPipeline:structuredClone(job),reportTaskId:result.task.id},owner)
    }
    await finishTeamReport(job.groupTaskId,owner)
  } catch(error) {update({reportStatus:'error',reportError:error.message},owner)}
  finally {active.delete(runtime)}
}
async function collarBoard(team) {
  const [collar, shirt, tie] = await Promise.all([
    loadImage('/pulin-collar-reference.png'),
    loadImage('/uniform-examples/pulin-female-pulin-long-half.webp'),
    team ? loadImage('/pulin-tie-reference.png') : Promise.resolve(null),
  ])
  const board = document.createElement('canvas')
  board.width = team ? 1740 : 1280
  board.height = 900
  const ctx = board.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, board.width, board.height)
  ctx.fillStyle = '#111'
  ctx.font = 'bold 34px sans-serif'
  ctx.textAlign = 'center'
  // Crop out the neck strap & plastic clasp in the upper half of pulin-collar-reference.png.
  const sx = collar.width * 0.22
  const sy = collar.height * 0.43
  const sw = collar.width * 0.56
  const sh = collar.height * 0.51
  const drawH = 700
  const drawW = drawH * sw / sh
  ctx.fillText('女款领花本体', 310, 60)
  ctx.drawImage(collar, sx, sy, sw, sh, (620 - drawW) / 2, 110, drawW, drawH)
  ctx.fillText('白衬衫佩戴效果', 955, 60)
  ctx.drawImage(shirt, shirt.width * .29, shirt.height * .43, shirt.width * .44, shirt.height * .32, 655, 130, 600, 610)
  if (team && tie) {
    const tieH = 720
    const tieW = Math.min(360, tieH * tie.width / tie.height)
    ctx.fillText('男款长领带', 1510, 60)
    ctx.drawImage(tie, 1510 - tieW / 2, 110, tieW, tieH)
  }
  return board.toDataURL('image/jpeg', .96)
}

// Compare the original-photo panel only. The portrait detail on the right
// was generated by a detector and can vary across devices.
function referenceThumbnail(image,board) {
  const canvas=document.createElement('canvas')
  canvas.width=36
  canvas.height=64
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='white'
  ctx.fillRect(0,0,36,64)
  ctx.imageSmoothingQuality='high'
  if(board) ctx.drawImage(image,0,image.height*110/1600,image.width*850/(image.width>image.height?1800:1400),image.height*1450/1600,0,0,36,64)
  else {
    const scale=Math.min(850/image.width,1450/image.height)
    ctx.drawImage(image,(850-image.width*scale)*18/850,0,image.width*scale*36/850,image.height*scale*64/1450)
  }
  return ctx.getImageData(0,0,36,64).data
}

async function recoverReport(owner,account) {
  const current=taskStates.get(owner)
  const draft=current?.reportDraft
  const capture=draft?.capture
  if(current?.reportStatus!=='error' || current.recoveryChecked || capture?.account!==account ||
    !capture?.people?.length || draft.template!==templateKey(current) ||
    !/合照中有人脸重复|合照检测到|合照轮廓存在裁切/.test(current.reportError)) return
  const token='recover:'+owner
  if(active.has(token)) return
  active.add(token)
  try {
    const candidates=await getReportCandidates(draft.template,capture.people.length)
    const refs=await Promise.all(capture.people.map(async src=>referenceThumbnail(await loadImage(src),false)))
    for(const candidate of candidates) {
      if(candidate.references.length!==refs.length) continue
      let match=true
      for(const [i,url] of candidate.references.entries()) {
        const image=await loadImage(url).catch(()=>null)
        if(!image || !samePanel(refs[i],referenceThumbnail(image,true))) {match=false;break}
      }
      if(!match) continue
      if(taskStates.get(owner)!==current) return
      update({reportStatus:'running',reportTaskId:candidate.id,reportError:'',recoveryChecked:true,report:'',resultInfo:null},owner)
      await finishTeamReport(candidate.id,owner)
      return
    }
    if(taskStates.get(owner)===current) update({recoveryChecked:true,reportError:'未找到与这批照片匹配的历史合照，已保留原始输入。'},owner)
  } catch {
    if(taskStates.get(owner)===current) update({reportError:'暂时无法读取上次合照，请稍后重试。'},owner)
  } finally {active.delete(token)}
}

async function makeReport(account) {
  const owner = loadedKey
  const draft = state
  if (draft.reportStatus === 'running') return
  const wardrobe = wardrobePhotos(draft)
  const chosen = wardrobe.filter(photo => (draft.selectedWardrobe || []).includes(photo.id)).map(photo=>photo.url)
  const sources = draft.mode === 'single' ? (chosen.length ? chosen.slice(0,1) : draft.people.slice(0,1)) : [...chosen, ...draft.people].slice(0,10)
  const genders = sources.map(src => draft.personGenders?.[src] || wardrobe.find(p => p.url === src)?.gender || '')
  if (!sources.length) throw new Error('请先选择人物形象照')
  if (draft.mode === 'multiple' && sources.length > 8) throw new Error('团队战报最多支持 8 张人物参考照，请减少形象照后重试')
  const template = templateKey(draft)
  const values = reportValues(draft)
  validateReport(template, values)
  const reportDraft = { capture:captureReport(draft,sources,account), template, mode:draft.mode, entries:{[template]:values}, genders, teamCutout:true }
  const legacy = previousReport(draft, owner.slice('pulin-report:'.length), new Date().toISOString(), account)
  update({ reportStatus:'running', reportError:'', reportTaskId:null, teamPipeline:null, reportDraft,
    report:'',resultInfo:null,recoveryChecked:true,review:null }, owner, legacy ? [legacy] : [])
  try {
    const team = template !== 'single'
    const locate = team && (await import('./pulinFaces.js')).referenceLocator()
    const images = []
    for (const [i,src] of sources.entries()) images.push(await teamIdentityReference(src,i,locate))
    images.push(await collarBoard(team,template==='area'))
    const {task} = await createConversationImageTask({
      prompt: team ? teamDirection(template, sources.length, genders) : `前${sources.length}张参考板每张对应一个人，板内不同尺寸为同一个人。严格还原每人的五官、年龄、发型与肤色，不重复、不混合。只拍摄这${sources.length}人，${templates[template].pose}。最后一张是女款领花本体与白衬衫佩戴效果，不是人物。${genders[0] === 'female' ? '该人物为女性，必须佩戴朴邻领花。' : genders[0] === 'male' ? '该人物为男性，必须佩戴浅暖麦橙色行政长领带，禁止领花。' : '男士仅佩戴浅暖麦橙色行政长领带，女士佩戴朴邻领花。'}女款领花严格参照末图，衬衫领尖之间佩戴浅暖麦橙色（偏暖黄浅橙，带少量斜向深橙细短纹）粗织纹双尖短领花，两片扁平短带交叠向下垂落，末端尖角，绝不画颈带、白色卡扣、横向蝴蝶结、环形大耳、长飘带和鲜红色。领花顶部交叠处保持平整纯橙色织纹，严禁画大圆徽、飞鸟、徽章或大纽扣（圆徽由系统后期自动合成）。中景拉远正面棚拍，人物居中且宽度不超过画面宽度的72%，左右与头顶留出充足纯绿安全边距，双肩、大臂与双肘完整不被左右裁切。纯#00ff00背景，无文字无阴影无绿色反光。`,
      images, model:UNIFORM_IMAGE_MODEL, resolution:'2k', quality:'high',
      aspectRatio: reportAspect(template, sources.length),
      knowledge:{}, removeBackground:true, backgroundColor:'#00ff00'
    })
    update({ reportTaskId:task.id },owner)
    await finishTeamReport(task.id,owner)
  } catch(error) {
    update({reportStatus:'error',reportError:error.message,reportTaskId:null},owner)
  }
}

async function renderSingleReport(source, draft, owner) {
  const sources = [source]
  const lines = draft.data.split('\n').filter(line => line.trim())
  if (!draft.title.trim() || !lines.length) throw new Error('请填写战报标题和数据')
  if (lines.length > 6 || lines.some(line => line.length > 28)) throw new Error('战报数据最多 6 行，每行最多 28 个字')
  const images = await Promise.all(['/pulin-report-background.png', ...sources].map(loadImage))
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1440
  const ctx = canvas.getContext('2d')
  ctx.drawImage(images[0], 0, 0, 1080, 1440)
  ctx.fillStyle = '#bd4a17'
  ctx.font = 'bold 76px sans-serif'
  ctx.fillText(draft.title.slice(0, 12), 76, 140, 920)
  ctx.font = 'bold 28px sans-serif'
  ctx.fillText('朴邻', 930, 140)
  ctx.fillStyle = '#593e33'
  ctx.font = '30px sans-serif'
  ctx.fillText(draft.subtitle.slice(0, 24), 80, 200)
  const portraits = images.slice(1)
  const columns = Math.min(portraits.length, portraits.length > 6 ? 4 : 3)
  const rows = Math.ceil(portraits.length / columns)
  const width = Math.min(430, 900 / columns)
  const height = rows === 1 ? Math.min(620, width * 1.4) : Math.min(315, (700 - (rows - 1) * 12) / rows)
  const start = (1080 - width * columns) / 2
  portraits.forEach((image, i) => {
    const x = start + (i % columns) * width
    const y = 250 + Math.floor(i / columns) * (height + 12)
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x + 8, y, width - 16, height, 24)
    ctx.clip()
    const scale = Math.max((width - 16) / image.width, height / image.height)
    ctx.drawImage(image, x + 8 + (width - 16 - image.width * scale) / 2, y + (height - image.height * scale) / 2, image.width * scale, image.height * scale)
    ctx.restore()
  })
  ctx.fillStyle = '#4e3027'
  ctx.font = 'bold 40px sans-serif'
  lines.forEach((line, i) => ctx.fillText(line, 100, 1000 + i * 58, 880))
  update(current => ({ ...current, report: canvas.toDataURL('image/png'), reportStatus: 'done', reportTaskId: null }), owner)
}
async function finishTeamReport(taskId, owner) {
  const runtimeKey = `report:${taskId}`
  if (active.has(runtimeKey)) return
  active.add(runtimeKey)
  try {
    const output = await waitForConversationImageTask(taskId)
    const draft = taskStates.get(owner)?.reportDraft
    if (!draft) throw new Error('无法恢复战报数据，请重新生成')
    if (!draft.template && draft.mode === 'single') await renderSingleReport(output.urls[0], draft, owner)
    else await renderTeamReport(output.urls[0], draft, owner)

  } catch (error) { update({ reportStatus: 'error', reportError: error.message, reportTaskId: null }, owner) }
  finally { active.delete(runtimeKey) }
}
async function renderTeamReport(url, draft, owner) {
  const [image, background] = await Promise.all([loadImage(url), loadImage(draft.template === 'area' ? '/pulin/area-stage.png' : draft.template ? `/pulin/${draft.template}-bg.webp` : '/pulin-team-background.jpg')])
  const canvas = document.createElement('canvas')
  canvas.width = 826; canvas.height = 1903
  const ctx = canvas.getContext('2d')
  ctx.drawImage(background, 0, 0, canvas.width, canvas.height)
  if (draft.teamCutout) {
    const scratch = document.createElement('canvas')
    scratch.width = image.naturalWidth
    scratch.height = image.naturalHeight
    const scan = scratch.getContext('2d', { willReadFrequently: true })
    scan.drawImage(image, 0, 0)
    const frame = scan.getImageData(0, 0, scratch.width, scratch.height)
    const pixels = frame.data
    if(draft.template==='area'){
      cleanAreaFloor(pixels,scratch.width,scratch.height)
      scan.putImageData(frame,0,0)
    }
    let left = scratch.width, right = -1, top = scratch.height, bottom = -1
    for (let y = 0; y < scratch.height; y++) {
      for (let x = 0; x < scratch.width; x++) {
        if (pixels[(y * scratch.width + x) * 4 + 3] < 32) continue
        left = Math.min(left, x); right = Math.max(right, x)
        top = Math.min(top, y); bottom = Math.max(bottom, y)
      }
    }
    if (right < left || left === 0 && top === 0 && right === scratch.width - 1 && bottom === scratch.height - 1) {
      throw new Error('人物背景未能去除，请重新生成')
    }
    const sourceWidth = right - left + 1
    const sourceHeight = bottom - top + 1
    if (draft.template) {
      let review=null
      let detectedFaceBoxes=[]
      if (draft.template !== 'single') {
        try {
          checkContour(pixels,scratch.width,[left,top,sourceWidth,sourceHeight],draft.template==='area')
        } catch(error) {review={message:error.message,blocked:true}}
        if (draft.capture?.people?.length) {
          const {verifyTeam, detectReportFaces}=await import('./pulinFaces.js')
          try {
            detectedFaceBoxes = await verifyTeam(image,draft.capture.people,loadImage,draft.template==='area')
          } catch(error) {
            if(!review) review={message:error.message,positions:error.positions,blocked:!error.positions}
            try { detectedFaceBoxes = await detectReportFaces(image, draft.capture.people.length, draft.template==='area') } catch {}
          }
        }
      } else {
        try {
          const {detectReportFaces}=await import('./pulinFaces.js')
          detectedFaceBoxes = await detectReportFaces(image, 1, false)
        } catch {}
      }
      try {
        if (detectedFaceBoxes.length) {
          const emblemImage = await loadImage('/pulin-collar-emblem-reference.png')
          stampCollarEmblems(scan, scratch.width, scratch.height, detectedFaceBoxes, emblemImage, draft.genders || [])
        }
      } catch {}
      if (draft.template==='store') {
        scan.save()
        const fade=scan.createLinearGradient(0,top+sourceHeight*.76,0,bottom)
        fade.addColorStop(0,'#000')
        fade.addColorStop(.5,'rgba(0,0,0,.55)')
        fade.addColorStop(1,'transparent')
        scan.globalCompositeOperation='destination-in'
        scan.fillStyle=fade
        scan.fillRect(0,0,scratch.width,scratch.height)
        scan.restore()
      }
      canvas.width = 1278
      canvas.height = 2769
      ctx.scale(1.5,1.5)
      const sample = draft.template === 'area' ? null : await loadImage(`/pulin/${draft.template}.webp`)
      drawReport(ctx,draft,background,sample,scratch,[left,top,sourceWidth,sourceHeight])
      const report = canvas.toDataURL('image/png')
      const resultInfo = draft.capture && { ...draft.capture, id:taskStates.get(owner).reportTaskId || crypto.randomUUID(), time:new Date().toISOString() }
      if(review?.blocked) {
        update({reportStatus:'review',review:{...review,report,resultInfo},reportTaskId:null,reportError:''},owner)
        return
      }
      update({report,resultInfo,resultTemplate:draft.template,reportStatus:'done',reportTaskId:null,review:review ? {...review,resultInfo} : null,reportError:''},
        owner, resultInfo ? [{...resultInfo,report}] : [])
      return
    }
    const scale = Math.min(760 / sourceWidth, 610 / sourceHeight)
    const width = sourceWidth * scale, height = sourceHeight * scale
    ctx.drawImage(image, left, top, sourceWidth, sourceHeight, (826 - width) / 2, 960 - height, width, height)
  } else {
    // Existing in-flight tasks use the previous full-poster generation format.
    const scale = Math.max(canvas.width / image.width, canvas.height / image.height)
    const width = image.width * scale, height = image.height * scale
    ctx.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height)
    const headerHeight = 335, boundary = 985
    ctx.drawImage(background, 0, 0, background.width, background.height * headerHeight / canvas.height, 0, 0, canvas.width, headerHeight)
    const sourceY = background.height * boundary / canvas.height
    ctx.drawImage(background, 0, sourceY, background.width, background.height - sourceY, 0, boundary, canvas.width, canvas.height - boundary)
  }
  ctx.textAlign = 'center'
  ctx.fillStyle = '#f2c893'
  ctx.font = 'bold 42px sans-serif'
  ctx.fillText(draft.region, 413, 1050, 650)
  ctx.strokeStyle = '#d6a76f'
  ctx.beginPath()
  ctx.moveTo(28, 1031); ctx.lineTo(100, 1031)
  ctx.moveTo(726, 1031); ctx.lineTo(798, 1031)
  ctx.stroke()
  ctx.fillStyle = '#fff'
  ctx.font = '36px sans-serif'
  ctx.fillText('全年累计业绩突破', 413, 1157, 740)
  const rawPerformance = String(draft.performance || '').trim()
  const compact = rawPerformance.replace(/,/g, '')
  const performance = /^\d+(?:\.\d+)?$/.test(compact)
    ? compact.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    : rawPerformance
  const headlineGold = ctx.createLinearGradient(0, 1200, 0, 1325)
  headlineGold.addColorStop(0, '#fff2d4')
  headlineGold.addColorStop(0.55, '#e9b778')
  headlineGold.addColorStop(1, '#fff1d2')
  ctx.fillStyle = headlineGold
  ctx.font = 'bold 106px sans-serif'
  ctx.fillText(performance + ' 元', 413, 1315, 700)
  ctx.fillStyle = '#f5d0a2'
  ctx.font = '30px sans-serif'
  ctx.fillText('团队效率成绩单', 413, 1415, 700)
  ctx.strokeStyle = '#9d764c'
  ctx.beginPath()
  ctx.moveTo(90, 1404); ctx.lineTo(260, 1404)
  ctx.moveTo(566, 1404); ctx.lineTo(736, 1404)
  ctx.stroke()
  ctx.font = 'bold 30px sans-serif'
  ctx.fillText(draft.team || '', 413, 1475, 740)
  const items = [['人均业绩', draft.perPerson], ['累计存量单量', draft.inventory], ['累计租赁单量', draft.rentals], ['累计新房单量', draft.newHomes]]
  items.forEach(([label, value], i) => {
    const x = 27 + i * 198
    ctx.strokeStyle = '#d6a76f'
    ctx.strokeRect(x, 1525, 180, 150)
    ctx.fillStyle = '#f5d0a2'
    ctx.font = '21px sans-serif'
    ctx.fillText(label, x + 90, 1570, 168)
    ctx.font = 'bold 31px sans-serif'
    ctx.fillText(value || '—', x + 90, 1644, 168)
  })
  update({report: canvas.toDataURL('image/png'), reportStatus:'done', reportTaskId:null, reportReview:''}, owner)
}
const uniformOptions = [
  { value: 'generic', label: '通用职业装' },
  { value: 'pulin', label: '朴邻职业装' },
  ...poloUniforms.map(({ business }) => ({ value: business, label: business })),
]

const uniformCropOptions = [
  { label: '胸像', height: 0.35 },
  { label: '齐腰半身', height: 0.51 },
]

function useUniformCrops(photo) {
  const [result, setResult] = useState(null)
  useEffect(() => {
    let current = true
    loadImage(photo).then(image => {
      const crops = uniformCropOptions.map(({ label, height }) => {
        const cropHeight = Math.round(image.naturalHeight * height)
        const cropWidth = Math.min(image.naturalWidth, Math.round(cropHeight * 5 / 7))
        const canvas = document.createElement('canvas')
        canvas.width = cropWidth
        canvas.height = cropHeight
        canvas.getContext('2d').drawImage(image, Math.round((image.naturalWidth - cropWidth) / 2), 0, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight)
        return { label, url: canvas.toDataURL('image/png') }
      })
      if (current) setResult({ photo, crops })
    }).catch(() => {
      if (current) setResult({ photo, error: true })
    })
    return () => { current = false }
  }, [photo])

  return result?.photo === photo ? result : null
}

function UniformCrops({ photo, title, onPreview }) {
  const result = useUniformCrops(photo)
  if (!result) return null
  if (result.error) return <p role="status">半身裁切未完成，可下载全身照。</p>
  return <div className="pr-uniform-crops">
    {result.crops.map(({ label, url }) => {
      const name = `${title} · ${label}`
      return <div key={label}>
        <button type="button" className="pr-photo-preview" aria-label={`预览${name}`} onClick={() => onPreview({ url, title: name })}>
          <img src={url} alt={name}/>
        </button>
        <button type="button" onClick={() => void downloadGeneratedImage(url, name)}>下载{label}</button>
      </div>
    })}
  </div>
}

function UniformHistoryCrops({ photo, onPreview }) {
  const result = useUniformCrops(photo.url)
  if (!result) return <small role="status">正在裁切…</small>
  if (result.error) return <small role="status">无法读取原图进行裁切</small>
  return result.crops.map(({ label, url }) => {
    const title = wardrobeName(photo).replace(/全身$/, '') + ' · ' + label
    return <button type="button" key={label} onClick={() => onPreview({ url, title })}>
      <img src={url} alt={title}/><span>{title}</span>
    </button>
  })
}

const uniformInitial = {
  composer: { portrait: '', uniformBusiness: '', uniformColor: 'black', gender: '', pose: DEFAULT_UNIFORM_POSE },
  tasks: [],
}
const uniformListeners = new Set()
let uniformState = uniformInitial
let uniformLoadedKey = ''
let uniformLoadPromise
const uniformStates = new Map()
const uniformActive = new Set()
let uniformWrites = Promise.resolve()

function uniformKey(user) {
  return 'uniform-waterfall:' + (user?.email || user?.id || 'default')
}

function updateUniform(change, id = uniformLoadedKey) {
  const current = uniformStates.get(id) || (id === uniformLoadedKey ? uniformState : uniformInitial)
  const next = typeof change === 'function' ? change(current) : { ...current, ...change }
  uniformStates.set(id, next)
  if (id === uniformLoadedKey) uniformState = next
  const snapshot = structuredClone(next)
  uniformWrites = uniformWrites.catch(() => {}).then(async () => {
    const db = await database()
    return new Promise((resolve, reject) => {
      const tx = db.transaction('drafts', 'readwrite')
      tx.objectStore('drafts').put(snapshot, id)
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onerror = () => { db.close(); reject(tx.error) }
    })
  }).catch(() => {
    if (id === uniformLoadedKey) {
      uniformState = { ...uniformState, storageError: '本地保存失败，刷新后记录可能丢失。' }
      uniformListeners.forEach(fn => fn(uniformState))
    }
  })
  if (id === uniformLoadedKey) uniformListeners.forEach(fn => fn(uniformState))
}

function patchUniformTaskCard(taskId, seasonId, updater, owner = uniformLoadedKey) {
  updateUniform(current => ({
    ...current,
    tasks: (current.tasks || []).map(task => {
      if (task.id !== taskId) return task
      const prevCard = task.cards?.[seasonId] || {}
      const nextCard = typeof updater === 'function' ? updater(prevCard, task) : { ...prevCard, ...updater }
      return { ...task, cards: { ...task.cards, [seasonId]: nextCard } }
    }),
  }), owner)
}

async function finishUniformSlot(taskId, seasonId, imageTaskId, owner) {
  const runtimeKey = `${taskId}:${seasonId}:${imageTaskId}`
  if (uniformActive.has(runtimeKey)) return
  uniformActive.add(runtimeKey)
  try {
    const result = await waitForConversationImageTask(imageTaskId)
    const task = (uniformStates.get(owner)?.tasks || []).find(item => item.id === taskId)
    const card = task?.cards?.[seasonId]
    if (!task || !card) return
    const url = card.cropToFraming
      ? await cropPortraitPhoto(result.urls[0], seasonId.endsWith('-half'), card.poloLogo || (card.applyYanxuanLogo ? poloUniforms[0].logo : undefined))
      : result.urls[0]
    patchUniformTaskCard(taskId, seasonId, prev => ({
      status: 'done',
      url,
      uniformVersion: uniformVersion(seasonId, card.pulin, card.generic),
      gender: prev.gender || task.gender,
    }), owner)
  } catch (error) {
    patchUniformTaskCard(taskId, seasonId, prev => ({
      ...prev,
      status: 'error',
      error: error.message,
    }), owner)
  } finally {
    uniformActive.delete(runtimeKey)
  }
}

async function generateUniformSlot(taskId, season, owner = uniformLoadedKey) {
  const task = (uniformStates.get(owner)?.tasks || []).find(item => item.id === taskId)
  if (!task) return
  const existing = task.cards?.[season.id]
  if (existing?.status === 'running' && existing?.taskId) return
  const polo = poloUniforms.find(uniform => uniform.business === task.uniformBusiness)
  const submissionKey = uniformCardKey(`${owner}:${taskId}`, season.id)
  submittingUniformCards.add(submissionKey)
  patchUniformTaskCard(taskId, season.id, {
    status: 'running',
    cropToFraming: true,
    ...(polo && { poloLogo: polo.logo }),
    gender: task.gender,
    error: '',
  }, owner)
  try {
    const { images, prompt, pulin, generic } = await buildUniformPromptPayload({
      portrait: task.portrait,
      uniformBusiness: task.uniformBusiness,
      uniformColor: task.uniformColor,
      gender: task.gender,
      pose: task.pose,
      season,
    })
    const result = await createConversationImageTask({
      prompt, images, model: UNIFORM_IMAGE_MODEL, resolution: '1k', quality: 'high', aspectRatio: season.half ? '3:4' : '9:16', knowledge: {},
    })
    const imageTaskId = result.task.id
    patchUniformTaskCard(taskId, season.id, {
      status: 'running',
      taskId: imageTaskId,
      pulin,
      generic,
    }, owner)
    submittingUniformCards.delete(submissionKey)
    await finishUniformSlot(taskId, season.id, imageTaskId, owner)
  } catch (error) {
    patchUniformTaskCard(taskId, season.id, prev => ({
      ...prev,
      status: 'error',
      error: error.message,
    }), owner)
  } finally {
    submittingUniformCards.delete(submissionKey)
  }
}

async function initializeUniform(user) {
  const id = uniformKey(user)
  if (uniformLoadedKey === id) return
  if (uniformLoadPromise) await uniformLoadPromise
  uniformLoadPromise = (async () => {
    const draft = uniformStates.get(id) || await readDraft(id).catch(() => null)
    const composer = { ...uniformInitial.composer, ...(draft?.composer || {}) }
    if (composer.uniformBusiness === 'generic' && composer.uniformColor === 'white') {
      composer.uniformColor = 'black'
    }
    const tasks = Array.isArray(draft?.tasks) ? draft.tasks : []
    uniformState = { composer, tasks }
    uniformStates.set(id, uniformState)
    uniformLoadedKey = id
    uniformListeners.forEach(fn => fn(uniformState))
    for (const task of tasks) {
      for (const [seasonId, card] of Object.entries(task.cards || {})) {
        if (card.status === 'running' && card.taskId) {
          void finishUniformSlot(task.id, seasonId, card.taskId, id)
        } else if (card.status === 'running' && !submittingUniformCards.has(uniformCardKey(`${id}:${task.id}`, seasonId))) {
          patchUniformTaskCard(task.id, seasonId, {
            status: 'error',
            error: '任务提交状态未确认，请检查生成记录后重试。',
          }, id)
        }
      }
    }
  })()
  await uniformLoadPromise
  uniformLoadPromise = null
}

function formatTaskTime(timestamp) {
  const d = new Date(timestamp || Date.now())
  const pad = n => String(n).padStart(2, '0')
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function UniformWaterfallWorkspace({ user, onLogin }) {
  const [view, setView] = useState(uniformState)
  const [ready, setReady] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyFilter, setHistoryFilter] = useState('all')
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const titleActionsTarget = useTitleActionsTarget()

  useEffect(() => {
    uniformListeners.add(setView)
    let mounted = true
    setReady(false)
    if (user) {
      const owner = uniformKey(user)
      setView(uniformLoadedKey === owner ? uniformState : uniformInitial)
      void initializeUniform(user).then(() => {
        if (!mounted || uniformLoadedKey !== owner) return
        setView(uniformState)
        setReady(true)
      })
    }
    return () => { mounted = false; uniformListeners.delete(setView) }
  }, [user])

  async function uploadPortrait(event) {
    const owner = uniformLoadedKey
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    if (files.some(file => !isSupportedImageFile(file))) { setError('请选择图片文件'); return }
    try {
      const url = await fileToDataUrl(await compressImageForUpload(files[0]))
      updateUniform(current => ({ ...current, composer: { ...current.composer, portrait: url } }), owner)
      setError('')
    } catch (uploadError) {
      setError(uploadError?.message || '图片读取失败，请重试')
    }
  }

  if (!user) return <section className="pulin-report"><h1>商务/工装照制作</h1><p>登录后即可制作商务/工装照。</p><button onClick={onLogin}>登录</button></section>
  if (!ready) return <WorkspaceLoading>正在读取工装照记录…</WorkspaceLoading>

  const composer = view.composer || uniformInitial.composer
  const selectedPolo = poloUniforms.find(uniform => uniform.business === composer.uniformBusiness)
  const availableSeasons = selectedPolo
    ? poloSeasons(selectedPolo, false)
    : composer.uniformBusiness === 'generic' ? genericStyles : pulinStyles
  const visibleSeasons = availableSeasons.filter(({ id }) => id !== 'winter' && id !== 'winter-half')
  const showGender = composer.uniformBusiness === 'pulin' || selectedPolo?.prefix === 'vanke'
  const showColor = composer.uniformBusiness === 'generic'
  const uniformColor = resolveUniformColor(composer.uniformColor).value
  const hasBusiness = uniformOptions.some(option => option.value === composer.uniformBusiness && !option.disabled)
  const poseOptions = availableUniformPoses({ uniformBusiness: composer.uniformBusiness, gender: showGender ? composer.gender : '' })
  const resolvedPose = resolveUniformPose(composer.pose, { uniformBusiness: composer.uniformBusiness, gender: showGender ? composer.gender : '' })
  const activePoseOption = poseOptions.find(option => option.value === resolvedPose) || poseOptions[0]
  const exampleVariant = showColor
    ? `generic-${uniformColor}`
    : composer.gender === 'female' && showGender ? 'pulin-female' : 'pulin-male'
  const maleVanke = selectedPolo?.prefix === 'vanke' && composer.gender === 'male'
  const showExample = hasBusiness && (!showGender || Boolean(composer.gender)) && !maleVanke
  const canGenerate = Boolean(composer.portrait && (!showGender || composer.gender) && hasBusiness)
  const wardrobeCredits = imageCreditCost(UNIFORM_IMAGE_MODEL, visibleSeasons.length)
  const photoCredits = imageCreditCost(UNIFORM_IMAGE_MODEL)

  function spawnTask() {
    if (!hasBusiness) { setError('请选择业务后生成'); return }
    if (!composer.portrait) { setError('请先上传人物形象照'); return }
    if (showGender && !composer.gender) { setError('请选择男款或女款着装后生成'); return }
    if (user.credits < wardrobeCredits) { setError(`积分不足，本次需要 ${wardrobeCredits} 分`); return }
    setError('')
    const owner = uniformLoadedKey
    const taskId = crypto.randomUUID()
    const genderSnapshot = showGender ? composer.gender : ''
    const initialCards = Object.fromEntries(visibleSeasons.map(season => [
      season.id,
      { status: 'running', cropToFraming: true, ...(selectedPolo && { poloLogo: selectedPolo.logo }), gender: genderSnapshot },
    ]))
    const newTask = {
      id: taskId,
      createdAt: Date.now(),
      portrait: composer.portrait,
      uniformBusiness: composer.uniformBusiness,
      uniformColor,
      gender: genderSnapshot,
      pose: resolvedPose,
      seasons: visibleSeasons,
      cards: initialCards,
    }
    updateUniform(current => ({
      ...current,
      tasks: [newTask, ...(current.tasks || [])],
    }), owner)
    visibleSeasons.forEach(season => { void generateUniformSlot(taskId, season, owner) })
  }

  const tasks = view.tasks || []
  const allPhotos = tasks.flatMap(task =>
    task.seasons.map(season => {
      const card = task.cards?.[season.id]
      return card?.url ? { id: `${task.id}:${season.id}`, url: card.url, seasonId: season.id } : null
    }).filter(Boolean)
  )
  const history = allPhotos.filter(photo => historyFilter === 'all' || (photo.seasonId?.endsWith('-half') ? 'half' : 'full') === historyFilter || (historyFilter === 'half' && photo.seasonId && !photo.seasonId.endsWith('-half')))

  const historyButton = <button type="button" className="pr-history-trigger" onClick={() => setHistoryOpen(true)}>历史记录</button>

  return <section className="pulin-report pr-uniform-workspace">
    {titleActionsTarget
      ? createPortal(historyButton, titleActionsTarget)
      : <header className="pr-intro">
        <h1>商务/工装照制作</h1>
        {historyButton}
      </header>}
    <div className="pr-scroll-content">
      {(error || view.storageError) && <p role="alert" className="pr-error">{error || view.storageError}</p>}
      <div className="pr-section">
        <div {...imageDropProps} className={`pr-composer-card${hasBusiness ? ' pr-composer-card-has-demo' : ''}`}>
          <div className="pr-composer-main">
            <div className="pr-composer-group">
              {composer.portrait
                ? <div className="pr-portrait-pill">
                  <input type="file" accept="image/*" hidden onChange={uploadPortrait}/>
                  <button type="button" className="pr-upload pr-portrait-upload" aria-label="预览已上传的形象照" onClick={() => setPreview({ url: composer.portrait, title: '人物形象照' })}><img src={composer.portrait} alt="已上传的形象照"/></button>
                  <div className="pr-portrait-meta">
                    <strong>已上传正面形象照</strong>
                    <small>点击预览 · 支持拖拽更换</small>
                  </div>
                  <button type="button" className="pr-portrait-remove" aria-label="移除形象照" title="移除形象照" onClick={() => {
                    updateUniform(current => ({ ...current, composer: { ...current.composer, portrait: '' } }))
                    setError('')
                  }}>×</button>
                </div>
                : <label {...imageDropProps} className="pr-portrait-dropzone">
                  <span className="pr-upload pr-portrait-upload" aria-hidden="true">＋</span>
                  <span className="pr-portrait-meta">
                    <strong>上传人物形象照</strong>
                    <small>点击选择或拖拽正面照</small>
                  </span>
                  <input type="file" accept="image/*" aria-label="上传人物形象照" onChange={uploadPortrait}/>
                </label>}
            </div>

            <div className="pr-composer-group">
              <span className="pr-composer-label">选择业务与着装</span>
              <div className="pr-portrait-business">
                <ComposerSelect label="选择业务（必选）" placeholder="请选择业务" value={composer.uniformBusiness || ''} options={uniformOptions} onChange={value => {
                  if (value === composer.uniformBusiness || !uniformOptions.some(option => option.value === value && !option.disabled)) return
                  const nextGender = value === 'pulin' || value === '万科物业小黄衫' ? 'female' : ''
                  updateUniform(current => ({
                    ...current,
                    composer: {
                      ...current.composer,
                      uniformBusiness: value,
                      gender: nextGender,
                      uniformColor: 'black',
                      pose: resolveUniformPose(current.composer.pose, { uniformBusiness: value, gender: nextGender }),
                    },
                  }))
                  setError('')
                }} portal/>
              </div>
              {showColor ? <fieldset className="pr-segments pr-segments-full" aria-label="职业装颜色">
                {uniformColors.map(({ value, label }) => <label key={value}><input type="radio" name="uniform-photo-color" checked={uniformColor === value} onChange={() => {
                  updateUniform(current => ({ ...current, composer: { ...current.composer, uniformColor: value } }))
                  setError('')
                }}/>{label}</label>)}
              </fieldset> : showGender && <fieldset className="pr-segments pr-segments-full" aria-label="款式">
                <label><input type="radio" name="pulin-uniform-gender" checked={composer.gender === 'male'} onChange={() => {
                  setError('')
                  updateUniform(current => ({
                    ...current,
                    composer: {
                      ...current.composer,
                      gender: 'male',
                      pose: resolveUniformPose(current.composer.pose, { uniformBusiness: current.composer.uniformBusiness, gender: 'male' }),
                    },
                  }))
                }}/>男款</label>
                <label><input type="radio" name="pulin-uniform-gender" checked={composer.gender === 'female'} onChange={() => {
                  setError('')
                  updateUniform(current => ({
                    ...current,
                    composer: {
                      ...current.composer,
                      gender: 'female',
                      pose: resolveUniformPose(current.composer.pose, { uniformBusiness: current.composer.uniformBusiness, gender: 'female' }),
                    },
                  }))
                }}/>女款</label>
              </fieldset>}
            </div>

            {hasBusiness && (
              <div className="pr-composer-group">
                <span className="pr-composer-label">站姿动作</span>
                <fieldset className="pr-pose-grid" aria-label="站姿动作">
                  {poseOptions.map(option => (
                    <label key={option.value}>
                      <input
                        type="radio"
                        name="uniform-photo-pose"
                        checked={resolvedPose === option.value}
                        onChange={() => {
                          setError('')
                          updateUniform(current => ({
                            ...current,
                            composer: { ...current.composer, pose: option.value },
                          }))
                        }}
                      />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </fieldset>
                {activePoseOption?.hint && <small className="pr-pose-hint">{activePoseOption.hint}</small>}
              </div>
            )}

            <div className="pr-composer-footer">
              {hasBusiness ? <>
                <p className="pr-composer-summary" id="uniform-credit-cost">将生成 <b>{visibleSeasons.length}</b> 款全身照 · 消耗 <b>{wardrobeCredits}</b> 分</p>
                <button type="button" className="pr-generate-all" aria-describedby="uniform-credit-cost" disabled={!canGenerate} onClickCapture={() => countGeneration('uniform')} onClick={spawnTask}>生成</button>
              </> : <p className="pr-composer-summary" role="status">请选择业务及相应信息。</p>}
            </div>
          </div>

          {hasBusiness && (
            <div className="pr-example-tray-wrap">
              <div className="pr-example-tray-head">
                <span>着装示例</span>
              </div>
              <div className={`pr-example-strip-list${visibleSeasons.length === 2 ? ' pr-example-strip-two' : ''}`}>
                {(() => {
                  const exampleItems = visibleSeasons.map(season => {
                    const maleExample = maleVanke ? vankeExampleUrl(season.id, 'male') : null
                    const styleName = uniformStyleName(season)
                    const title = (selectedPolo ? selectedPolo.brand : composer.uniformBusiness === 'generic' ? '通用' : '朴邻') + styleName + (season.half ? '半身' : '全身') + '着装'
                    const exampleSrc = maleExample
                      ? maleExample
                      : showExample
                        ? (selectedPolo
                          ? (selectedPolo.prefix === 'vanke' ? vankeExampleUrl(season.id, composer.gender) : `/uniform-examples/${season.id}.webp?v=untucked-3`)
                          : `/uniform-examples/${exampleVariant}-${season.id}.webp?v=10`)
                        : ''
                    return { season, maleExample, styleName, title, exampleSrc }
                  })
                  const exampleUrls = exampleItems.map(item => item.exampleSrc).filter(Boolean)
                  return exampleItems.map(({ season, maleExample, styleName, title, exampleSrc }) => (
                    <div className="pr-example-card" key={season.id}>
                      <div className="pr-image">
                        {exampleSrc && (
                          <button
                            type="button"
                            className="pr-photo-preview"
                            aria-label={`预览${title}示意图`}
                            onClick={() => setPreview({ url: exampleSrc, urls: exampleUrls, title: `${title}（示意图）` })}
                          >
                            <img src={exampleSrc} alt={maleExample ? `${title}男款示意图` : `${title}示意图`}/>
                          </button>
                        )}
                      </div>
                      <span>{styleName}</span>
                    </div>
                  ))
                })()}
              </div>
            </div>
          )}
        </div>

        {tasks.length > 0 && (
          <div className="pr-uniform-waterfall">
            {tasks.map(task => {
              const taskPolo = poloUniforms.find(uniform => uniform.business === task.uniformBusiness)
              const businessLabel = uniformOptions.find(option => option.value === task.uniformBusiness)?.label || task.uniformBusiness
              const taskShowColor = task.uniformBusiness === 'generic'
              const taskColorLabel = resolveUniformColor(task.uniformColor).label
              const idleSeasons = task.seasons.filter(season => task.cards?.[season.id]?.status !== 'running')
              const taskRunning = idleSeasons.length === 0
              return <section key={task.id} className="pr-task-card" aria-label={`${businessLabel}任务卡`}>
                <header className="pr-task-header">
                  <div className="pr-task-identity">
                    <button type="button" className="pr-task-portrait" aria-label="预览原图" onClick={() => setPreview({ url: task.portrait, title: '原始形象照' })}>
                      <img src={task.portrait} alt="原始形象照"/>
                    </button>
                    <div className="pr-task-meta">
                      <strong>{businessLabel}</strong>
                      <div className="pr-task-tags">
                        {taskShowColor && <span>{taskColorLabel}色</span>}
                        {task.gender && <span>{task.gender === 'female' ? '女款' : '男款'}</span>}
                        <span>{uniformPoseLabel(task.pose)}</span>
                        <span>{formatTaskTime(task.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="pr-task-actions">
                    <button type="button" onClickCapture={() => countGeneration('uniform')} disabled={taskRunning} onClick={() => {
                      const batchCost = imageCreditCost(UNIFORM_IMAGE_MODEL, idleSeasons.length)
                      if (user.credits < batchCost) { setError(`积分不足，本次需要 ${batchCost} 分`); return }
                      setError('')
                      idleSeasons.forEach(season => { void generateUniformSlot(task.id, season, uniformLoadedKey) })
                    }}>整组重新生成</button>
                    <button type="button" onClick={() => {
                      updateUniform(current => ({ ...current, tasks: (current.tasks || []).filter(item => item.id !== task.id) }))
                    }}>删除</button>
                  </div>
                </header>
                <div className={`pr-cards pr-uniform-results${task.seasons.length === 2 ? ' pr-yanxuan-results' : ''}`}>
                  {task.seasons.map(season => {
                    const styleName = uniformStyleName(season)
                    const card = task.cards?.[season.id]
                    const slotRunning = card?.status === 'running'
                    const photo = !slotRunning && card?.uniformVersion === uniformVersion(season.id, !taskPolo && task.uniformBusiness !== 'generic', task.uniformBusiness === 'generic') ? card.url : ''
                    const title = (taskPolo ? taskPolo.brand : task.uniformBusiness === 'generic' ? '通用' : '朴邻') + styleName + (season.half ? '半身' : '全身') + '着装'
                    return <div className="pr-uniform-result" key={season.id}>
                      <article>
                        <h3>{styleName}</h3>
                        <div className="pr-image">
                          {photo
                            ? <button type="button" className="pr-photo-preview" aria-label={'预览' + title} onClick={() => setPreview({ url: photo, title })}><img src={photo} alt={styleName + '真人着装'}/></button>
                            : slotRunning ? <span>正在生成…</span>
                            : <span>等待生成</span>}
                        </div>
                        {card?.url && !photo && <p>着装规范已更新，请重新生成</p>}
                        {card?.error && <p role="alert">{card.error}</p>}
                        <div className="pr-card-actions">
                          {photo && <button type="button" onClick={() => void downloadGeneratedImage(photo, title)}>下载</button>}
                          {!slotRunning && (photo || card?.error || card?.url) && <button type="button" onClickCapture={() => countGeneration('uniform')} onClick={() => {
                            if (user.credits < photoCredits) { setError(`积分不足，本次需要 ${photoCredits} 分`); return }
                            setError('')
                            void generateUniformSlot(task.id, season, uniformLoadedKey)
                          }}>{photo ? '重新生成' : '重试'} · {photoCredits} 分</button>}
                        </div>
                      </article>
                      {photo && <UniformCrops photo={photo} title={styleName} onPreview={setPreview}/>}
                    </div>
                  })}
                </div>
              </section>
            })}
          </div>
        )}
      </div>
    </div>
    {historyOpen && <div className="pr-overlay" onClick={() => setHistoryOpen(false)}><div className="pr-modal pr-history-modal" role="dialog" aria-modal="true" aria-label="着装照历史记录" onClick={e => e.stopPropagation()}><header><h2>着装照历史记录</h2><button type="button" onClick={() => setHistoryOpen(false)}>关闭</button></header><div className="pr-history-filters" aria-label="筛选构图">{[['all','全部'],['half','半身'],['full','全身']].map(([value,label]) => <button key={value} type="button" aria-pressed={historyFilter === value} onClick={() => setHistoryFilter(value)}>{label}</button>)}</div><div className="pr-history-grid">{history.map(photo => {
      const derivesCrops = photo.seasonId && !photo.seasonId.endsWith('-half')
      return <Fragment key={photo.id}>
        {(!derivesCrops || historyFilter !== 'half') && <button type="button" onClick={() => setPreview({ url: photo.url, title: wardrobeName(photo) })}><img src={photo.url} alt={wardrobeName(photo)}/><span>{wardrobeName(photo)}</span></button>}
        {derivesCrops && historyFilter !== 'full' && <UniformHistoryCrops photo={photo} onPreview={setPreview}/>}
      </Fragment>
    })}</div>{!history.length && <p>{allPhotos.length ? '当前筛选没有照片，请切换“全部”查看' : '尚无已保存的工装照，生成完成后会自动出现在这里'}</p>}</div></div>}
    {preview && createPortal(<ImagePreview url={preview.url} urls={preview.urls} prompt={preview.title} onClose={() => setPreview(null)}/>, document.body)}
  </section>
}

export default function PulinReport({ reportThreads, user, onLogin, taskId, onSave, portraitOnly = false }) {
  if (portraitOnly) return <UniformWaterfallWorkspace user={user} onLogin={onLogin}/>
  return <PulinReportWorkspace reportThreads={reportThreads} user={user} onLogin={onLogin} taskId={taskId} onSave={onSave}/>
}

function PulinReportWorkspace({ reportThreads = [], user, onLogin, taskId, onSave }) {
  const title = '朴邻战报制作'
  const toolType = 'pulin-report'
  const [view, setView] = useState(state)
  const [ready, setReady] = useState(false)
  const account = String(user?.id || user?.email || '')
  const [history,setHistory] = useState(null)
  const reportFileRef = useRef(null)
  const titleActionsTarget = useTitleActionsTarget()
  async function openHistory() {
    setHistory({loading:true})
    try {
      const threads = reportThreads.some(t=>t.id===taskId) ? reportThreads : [...reportThreads,{id:taskId}]
      const items = await getHistory(account,threads)
      setHistory(current=>current && {items})
    } catch {
      setHistory(current=>current && {error:'历史记录读取失败，请重试'})
    }
  }
  function restore(item) {
    if (view.reportStatus === 'running') return
    const legacy = previousReport(view,taskId,new Date().toISOString(),account)
    update(editReport(item),loadedKey,legacy ? [legacy] : [])
    setHistory(null)
    setReportError('')
    setError('')
    registerDraft()
    reportFileRef.current?.closest('.pl-body')?.scrollTo({top:0})
  }
  // Previous versions kept completed photos awaiting a manual save.
  useEffect(() => {
    const old = view.review
    if (!ready || view.reportStatus !== 'review' || old?.blocked || !old?.report ||
        !old.resultInfo || old.resultInfo.account !== account || taskStates.get(key(taskId)) !== view) return
    const {report,resultInfo,...notice} = old
    update({report,resultInfo,resultTemplate:resultInfo.template,review:{...notice,resultInfo},
      reportStatus:'done',reportError:''},key(taskId),[{...resultInfo,report}])
  }, [ready,view,taskId,account])
  const previewRef = useRef(null)
  useEffect(() => {
    if (!ready || !['done','review','error'].includes(view.reportStatus)) return
    if(view.reportStatus==='review') {
      previewRef.current?.previousElementSibling?.querySelector('.pl-review')?.scrollIntoView({block:'nearest'})
      return
    }
    if (window.matchMedia('(max-width:900px)').matches) {
      previewRef.current?.scrollIntoView({ block:'nearest' })
    }
  }, [ready, view.report, view.reportStatus])
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [reportError, setReportError] = useState('')
  useEffect(() => {
    listeners.add(setView)
    let mounted = true
    setReady(false)
    if (user) {
      const owner = key(taskId)
      setView(loadedKey === owner ? state : initial)
      void initialize(taskId).then(() => {
        if (!mounted || loadedKey !== owner) return
        setView(state)
        setReady(true)
        if (state !== initial && state.reportStatus !== 'running' && !Object.values(state.cards).some(card => card.status === 'running')) {
          window.dispatchEvent(new CustomEvent('pulin-report-status', { detail: { id: taskId, status: 'idle' } }))
        }
      })
    }
    return () => { mounted = false; listeners.delete(setView) }
  }, [user, taskId,account])
  useEffect(()=>{
    if(ready && view.reportStatus==='error') void recoverReport(key(taskId),account)
  },[ready,taskId,account,view.reportStatus,view.template])
  async function upload(event) {
    const owner = loadedKey
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    if (files.length + sources.length > (view.mode === 'single' ? 1 : 8)) { setError('一次最多上传 8 张人物照片'); return }
    if (files.some(file => !isSupportedImageFile(file))) { setError('请选择图片文件'); return }
    try {
      const urls = await Promise.all(files.map(async file => fileToDataUrl(await compressImageForUpload(file))))
      if (owner !== loadedKey || templateKey(state) !== template || state.reportStatus === 'running') return
      if ((state.people.length + (state.selectedWardrobe?.length || 0) + urls.length) > (template === 'single' ? 1 : 8)) { setError('已达到照片数量上限'); return }
      update({ people:[...state.people,...urls] }, owner)
      setError('')
      registerDraft()
    } catch (uploadError) { setError(userError(uploadError.message) || '图片读取失败，请重试') }
  }
  function registerDraft() { onSave({ id: taskId, type: toolType, title, messages: [], activate: true }) }
  if (!user) return <section className="pulin-report"><h1>{title}</h1><p>登录后即可制作战报。</p><button onClick={onLogin}>登录</button></section>
  if (!ready) return <WorkspaceLoading>正在读取战报草稿…</WorkspaceLoading>
  const selectedPhotos = wardrobePhotos(view).filter(photo => photo.url && (view.selectedWardrobe || []).includes(photo.id))
  const reportCredits = imageCreditCost(UNIFORM_IMAGE_MODEL, 1)
  const template = templateKey(view)
  const values = reportValues(view)
  const busy = view.reportStatus === 'running'
  const sources=[...selectedPhotos.map(p=>p.url),...view.people]
  const matches=info=>info && info.account===account && info.template===template &&
    info.people.length===sources.length && info.people.every((src,i)=>src===sources[i]) &&
    reportFields(template).every(([id])=>info.values[id]===values[id])
  const review=['review','done'].includes(view.reportStatus) && matches(view.review?.resultInfo) ? view.review : null
  const failed=view.reportStatus==='error' && matches(view.reportDraft?.capture) && view.reportError
  const hasResult = view.report && !failed && !review?.blocked && (!view.resultTemplate || view.resultTemplate === template)
    && (!view.resultInfo?.people || matches(view.resultInfo))
  function switchTemplate(next) {
    if (next === template || busy) return
    setReportError('')
    setError('')
    reportFileRef.current?.closest('.pl-body')?.scrollTo({top:0})
    update({ template:next, mode:next === 'single' ? 'single':'multiple',
      ...(next === 'single' ? { selectedWardrobe:(view.selectedWardrobe || []).slice(0,1), people:selectedPhotos.length ? [] : view.people.slice(0,1) } : {}) })
  }
  const historyButton = <button className="pr-history-trigger" type="button" onClick={openHistory}>历史记录</button>
  return <section className="pulin-report pl-workspace">
    {titleActionsTarget
      ? createPortal(historyButton, titleActionsTarget)
      : <header className="pr-intro pl-top"><h1>{title}</h1>
        {historyButton}
      </header>}
    <div className="pr-scroll-content">
    {(error || view.storageError) && <p role="alert" className="pr-error">{error || view.storageError}</p>}
    <div className="pr-section pr-report-section"><div className="pr-report-layout"><div className="pr-report-form"><fieldset className="pl-editor" disabled={busy}>
      <div className="pl-templates" role="group" aria-label="战报模板">
        {Object.entries(templates).map(([key,item]) => <button key={key} type="button" aria-pressed={template===key} onClick={()=>switchTemplate(key)}>
          <strong>{item.name}</strong>
        </button>)}
      </div>
      <div className="pl-body" key={template}>
      <div className="pl-photo-count"><strong>人物形象照</strong><span>{sources.length} / {template==='single'?1:8}</span></div>
      <input ref={reportFileRef} type="file" accept="image/*" multiple={view.mode === 'multiple'} hidden onChange={e => upload(e)}/>
      <div className="pr-people">{selectedPhotos.map(photo => {
        const g = view.personGenders?.[photo.url] || photo.gender || ''
        const nextG = g === '' ? 'female' : g === 'female' ? 'male' : ''
        const label = g === 'female' ? '女·领花' : g === 'male' ? '男·领带' : '自动'
        return <div className="pr-selected-person" key={photo.id}><img src={photo.url} alt={wardrobeName(photo)}/><button type="button" className="pr-person-remove" aria-label={`移除${wardrobeName(photo)}`} onClick={() => update(current => ({...current, selectedWardrobe: (current.selectedWardrobe || []).filter(id => id !== photo.id)}))}>×</button><button type="button" className="pr-person-gender" data-gender={g || 'auto'} title="点击切换该人物性别与领饰" onClick={() => update(current => ({...current, personGenders: {...(current.personGenders || {}), [photo.url]: nextG}}))}>{label}</button></div>
      })}{view.people.map((src, i) => {
        const g = view.personGenders?.[src] || ''
        const nextG = g === '' ? 'female' : g === 'female' ? 'male' : ''
        const label = g === 'female' ? '女·领花' : g === 'male' ? '男·领带' : '自动'
        return <div className="pr-selected-person" key={`${i}-${src.slice(-24)}`}>{review?.positions?.includes(i+1+selectedPhotos.length) && <small className="pl-check-index">{i+1+selectedPhotos.length}</small>}<img src={src} alt={`本地照片${i + 1}`}/><button type="button" className="pr-person-remove" aria-label={`移除本地照片${i + 1}`} onClick={() => update(current => ({...current, people: current.people.filter((_, index) => index !== i)}))}>×</button><button type="button" className="pr-person-gender" data-gender={g || 'auto'} title="点击切换该人物性别与领饰" onClick={() => update(current => ({...current, personGenders: {...(current.personGenders || {}), [src]: nextG}}))}>{label}</button></div>
      })}{sources.length < (template==='single'?1:8) && <button type="button" className="pl-add" aria-label="上传人物形象照" onClick={()=>reportFileRef.current?.click()}>＋</button>}</div>
      <div className="pr-team-fields pl-fields">
        {reportFields(template).map(([id,label,unit]) => <label key={template+id}>
          {label}{unit && '（'+unit+'）'}
          <input value={values[id] || ''} inputMode={unit || id==='amount' ? 'decimal':'text'}
            maxLength={id==='team'?36:unit?9:16}
            placeholder={id==='team'?'如 22名资产管家 + 5名社区经理':'请输入'+label.split('（')[0]}
            onChange={e=>{
              setReportError('')
              update({entries:{...view.entries,[template]:{...values,[id]:e.target.value}}})
              registerDraft()
            }}/>
        </label>)}
      </div>
      </div>
      </fieldset>
      {review && <div className="pl-review" role="status"><strong>{review.blocked?'合照未通过检查':'合照待核对'}</strong>
        <p>{review.message}</p>
      </div>}
      <div className="pr-report-submit">
        <button disabled={busy} onClickCapture={() => countGeneration(template)} onClick={() => { setReportError(''); makeReport(account).catch(e => setReportError(e.message)) }}>
          {busy ? '生成中…' : (hasResult || review || failed ? '重新生成' : '生成战报') + ' · ' + reportCredits + ' 分'}
        </button>
        {hasResult && !busy && <a className="pl-download" href={view.report} download="朴邻战报.png">下载战报</a>}
        {reportError && <p role="alert" className="pr-error">{reportError}</p>}
      </div>
      </div><aside ref={previewRef} className="pr-report-preview">{view.reportStatus === 'running' ? <div className="pr-result-pending pl-running" role="status"><img src={`/pulin/${template}.webp`} alt=""/><span>正在生成战报…</span></div> : review?.blocked ?
        <button type="button" className="pr-report-image pl-example" onClick={()=>setPreview({url:review.report,title:'本次战报预览'})}>
          <img src={review.report} alt="本次战报预览"/><small>{review.blocked?'未通过检查':'待核对'}</small>
        </button> : failed ?
        <div className="pr-result-pending pl-failed" role="alert"><div><strong>战报未完成</strong><p>{failed}</p></div></div>
        : !hasResult ? <button type="button" className="pr-report-image pl-example"  onClick={()=>setPreview({url:`/pulin/${template}.webp`,title:templates[template].heading})}><img src={`/pulin/${template}.webp`} alt={templates[template].name+'战报示意图'}/></button> : <div className="pr-result"><button type="button" className="pr-report-image" aria-label="预览生成的战报" onClick={() => setPreview({url:view.report,title:'朴邻战报'})}><img src={view.report} alt="生成的朴邻战报"/></button></div>}</aside></div>
    </div>
    </div>
    {history && <div className="pr-overlay" onClick={()=>setHistory(null)}>
      <div role="dialog" aria-modal="true" aria-label="战报历史记录" className="pr-modal pl-archive" onClick={e=>e.stopPropagation()}>
        <header><h2>历史记录</h2><button type="button" onClick={()=>setHistory(null)}>关闭</button></header>
        {history.loading && <p>正在读取…</p>}
        {history.error && <p role="alert">{history.error}</p>}
        {history.items?.length===0 && <p>暂无战报</p>}
        <div className="pl-archive-grid">{history.items?.map(item=>{
          const name = templates[item.template].name+'战报'
          return <article key={item.id}>
            <button type="button" className="pr-report-image" onClick={()=>setPreview({url:item.report,title:name})}>
              <img loading="lazy" src={item.report} alt={name}/>
            </button>
            <small>{name} {item.time && formatTaskTime(new Date(item.time).getTime())}</small>
            <div><button disabled={busy} onClick={()=>restore(item)}>编辑</button>
              <a href={item.report} download={name+'.png'}>下载</a></div>
          </article>
        })}</div>
      </div>
    </div>}
    {preview && createPortal(<ImagePreview url={preview.url} urls={preview.urls} prompt={preview.title} onClose={() => setPreview(null)}/>, document.body)}
  </section>
}
