import { useEffect, useRef, useState } from 'react'
import { imageCreditCost } from '../shared/modelCredits.js'
import { createConversationImageTask, fileToDataUrl, waitForConversationImageTask } from './api.js'
import { DEFAULT_IMAGE_MODEL, DEFAULT_IMAGE_QUALITY, DEFAULT_IMAGE_RESOLUTION } from './imageModels.js'
import { compressImageForUpload } from './imageUpload.js'
import { Icon } from './icons.jsx'
import { userError } from './userErrors.js'
import { readWorkspaceStorage, writeWorkspaceStorage } from './workspaceStorage.js'
import {
  buildMemoryHeaderPrompt,
  DEFAULT_MEMORY_DATA,
  exportAnnualMemoryPng,
} from './pulinAnnualMemoryCanvas.js'
import './pulinAnnualMemory.css'

const STORAGE_KEY = 'dgen-pulin-annual-memory-v3'
const LEGACY_STORAGE_KEYS = ['dgen-pulin-annual-memory-v2', 'dgen-pulin-annual-memory-v1']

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
}

// 04运营原图误用了无衬线体，保留原版金色图标，下方文字统一改为与上方一致的斜体金书法风格
const ITEM_ICON_ONLY_IMAGES = {
  'op-1': '/pulin/memory-icon-op-1.png',
  'op-2': '/pulin/memory-icon-op-2.png',
  'op-3': '/pulin/memory-icon-op-3.png',
}

function GoldIcon({ name }) {
  const gradId = `pam-gold-${name}`
  return (
    <svg className="pam-poster-item-svg" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff2c8" />
          <stop offset="55%" stopColor="#efc26f" />
          <stop offset="100%" stopColor="#c78d35" />
        </linearGradient>
      </defs>
      {name === 'crown' && (
        <path d="M5 25L7 11l7 6 4-8 4 8 7-6 2 14H5Zm2 4h22v2H7v-2Z" fill={`url(#${gradId})`} />
      )}
      {name === 'users' && (
        <g fill={`url(#${gradId})`}>
          <circle cx="18" cy="11" r="4.5" />
          <circle cx="9.5" cy="14" r="3.4" />
          <circle cx="26.5" cy="14" r="3.4" />
          <path d="M10.5 28c0-4.4 3.4-7.5 7.5-7.5s7.5 3.1 7.5 7.5h-15ZM3.5 27c0-3.1 2.2-5.4 5.2-5.4.8 0 1.5.2 2.1.5-1.4 1.3-2.3 3-2.3 4.9H3.5Zm24 0c0-1.9-.9-3.6-2.3-4.9.6-.3 1.3-.5 2.1-.5 3 0 5.2 2.3 5.2 5.4h-5Z" />
        </g>
      )}
      {name === 'store' && (
        <path d="M6 15l2.5-7h19L30 15c0 2.1-1.5 3.8-3.5 4v9h-17v-9C7.5 18.8 6 17.1 6 15Zm7 6v5h5v-5h-5Z" fill={`url(#${gradId})`} />
      )}
      {name === 'trophy' && (
        <path d="M11 6h14v3h4v4c0 3.2-2.2 5.8-5.2 6.4-.8 2.1-2.5 3.7-4.8 4.2V27h5v3H12v-3h5v-3.4c-2.3-.5-4-2.1-4.8-4.2C9.2 18.8 7 16.2 7 13V9h4V6Zm0 5H9v2c0 1.8 1 3.3 2.6 4-.4-1.3-.6-2.6-.6-4v-2Zm14 0v2c0 1.4-.2 2.7-.6 4 1.6-.7 2.6-2.2 2.6-4v-2h-2Z" fill={`url(#${gradId})`} />
      )}
      {name === 'trend' && (
        <path d="M6 26l8-8 5 5 9-9-3-3h8v8l-3-3-11 11-5-5-6 6-2-2Z" fill={`url(#${gradId})`} />
      )}
      {name === 'star' && (
        <path d="M18 4l4.1 8.4 9.2 1.3-6.7 6.5 1.6 9.2-8.2-4.3-8.2 4.3 1.6-9.2-6.7-6.5 9.2-1.3L18 4Z" fill={`url(#${gradId})`} />
      )}
      {name === 'shield' && (
        <path d="M18 4l11 4.5v8.2c0 6.8-4.7 12.6-11 15.3-6.3-2.7-11-8.5-11-15.3V8.5L18 4Zm-1.4 17.6l6.7-6.7-1.9-1.9-4.8 4.8-2.4-2.4-1.9 1.9 4.3 4.3Z" fill={`url(#${gradId})`} />
      )}
      {name === 'flag' && (
        <path d="M9 5h2.5v2.2L27 12l-15.5 5.2V31H9V5Z" fill={`url(#${gradId})`} />
      )}
      {name === 'chart' && (
        <path d="M6 29h24v2H6v-2Zm2-3v-8h5v8H8Zm7.5 0V13h5v13h-5Zm7.5 0V7h5v19h-5Z" fill={`url(#${gradId})`} />
      )}
      {name === 'doc' && (
        <path d="M9 4h18a2 2 0 0 1 2 2v24a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 8v2.5h12V12H12Zm0 5.5V20h12v-2.5H12Zm0 5.5v2.5h8V23h-8Z" fill={`url(#${gradId})`} />
      )}
      {name === 'pie' && (
        <path d="M19 5v12h12c0 6.6-5.4 12-12 12S7 23.6 7 17c0-6.2 4.7-11.3 10.8-11.9L19 5Zm2 0c5.2.6 9.4 4.8 10 10H21V5Z" fill={`url(#${gradId})`} />
      )}
      {name === 'building' && (
        <path d="M8 5h20v26H8V5Zm4 4v4h4V9h-4Zm8 0v4h4V9h-4Zm-8 7v4h4v-4h-4Zm8 0v4h4v-4h-4Zm-5 8v7h6v-7h-6Z" fill={`url(#${gradId})`} />
      )}
      {name === 'handshake' && (
        <path d="M18 6a12 12 0 1 1 0 24 12 12 0 0 1 0-24Zm0 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm0 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z" fill={`url(#${gradId})`} />
      )}
    </svg>
  )
}

function WaveDivider({ variant = 'runner' }) {
  const src = variant === 'wave' ? '/pulin/memory-divider-wave.png' : '/pulin/memory-divider-runner.png'
  return (
    <div className="pam-poster-divider" aria-hidden="true">
      <img src={src} alt="" draggable="false" />
    </div>
  )
}

const ITEM_NAME_ALIASES = {
  创历史新高: '创势新高',
  业绩销冠: '先锋销冠',
}

function blankTemplateVars(text) {
  return String(text || '')
    .replace(/【[^】]*】/g, '【 】')
    .replace(/\bX+(\.X+)?\b/g, '【 】')
    .replace(/\d+(\.\d+)?%/g, '【 】%')
    .replace(/\b\d+\b/g, (num) => (num === '2026' ? '2026' : '【 】'))
}

async function downloadMemoryExcelTemplate() {
  const XLSX = await import('xlsx')
  const templateRows = [
    ['板块编号', '板块名称', '指标名称', '固定小标题', '数据内容（请填写）', '填写说明 / 变量模板（参考）'],
    ['头图', '头图设置', '城市名称', '固定格式：{城市}朴邻 2026年度记忆', '', '仅填写城市名，如：武汉、上海、成都'],
  ]
  const exampleRows = [
    ['板块编号', '板块名称', '指标名称', '固定小标题', '示例文案（仅供长度与语气参考）'],
    ['头图', '头图设置', '城市名称', '固定格式：{城市}朴邻 2026年度记忆', DEFAULT_MEMORY_DATA.city],
  ]
  for (const section of DEFAULT_MEMORY_DATA.sections) {
    for (const item of section.items) {
      templateRows.push([
        section.num,
        section.title,
        item.name,
        item.headline || '（无小标题）',
        '',
        blankTemplateVars(item.detail),
      ])
      exampleRows.push([
        section.num,
        section.title,
        item.name,
        item.headline || '（无小标题）',
        item.detail,
      ])
    }
  }
  templateRows.push([
    '底部',
    '底部信息',
    '口径备注',
    '固定金句：周期藏轮回，更迭见新生',
    '',
    '选填，显示在 04运营 卡片右下角，如：注：数据统计截至2026年12月',
  ])
  exampleRows.push([
    '底部',
    '底部信息',
    '口径备注',
    '固定金句：周期藏轮回，更迭见新生',
    DEFAULT_MEMORY_DATA.footnote,
  ])

  const wb = XLSX.utils.book_new()
  const wsTemplate = XLSX.utils.aoa_to_sheet(templateRows)
  wsTemplate['!cols'] = [{ wch: 10 }, { wch: 12 }, { wch: 14 }, { wch: 30 }, { wch: 46 }, { wch: 52 }]
  wsTemplate['!rows'] = templateRows.map((_, i) => ({ hpt: i === 0 ? 28 : 42 }))
  XLSX.utils.book_append_sheet(wb, wsTemplate, '数据填报模板')

  const wsExample = XLSX.utils.aoa_to_sheet(exampleRows)
  wsExample['!cols'] = [{ wch: 10 }, { wch: 12 }, { wch: 14 }, { wch: 30 }, { wch: 62 }]
  wsExample['!rows'] = exampleRows.map((_, i) => ({ hpt: i === 0 ? 28 : 42 }))
  XLSX.utils.book_append_sheet(wb, wsExample, '填写参考示例')

  XLSX.writeFile(wb, '朴邻年终回顾数据填报模板.xlsx')
}

async function parseMemoryExcelFile(file) {
  const XLSX = await import('xlsx')
  const buffer = await file.arrayBuffer()
  const wb = XLSX.read(buffer, { type: 'array' })
  const sheetName = wb.SheetNames.find((n) => n.includes('数据填报') || n.includes('模板')) || wb.SheetNames[0]
  if (!sheetName) throw new Error('Excel 文件中没有可读取的工作表')
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' })
  if (!rows.length) throw new Error('Excel 工作表为空')

  const headerRow = (rows[0] || []).map((cell) => String(cell ?? '').trim())
  const findCol = (keywords, fallback) => {
    const idx = headerRow.findIndex((h) => keywords.some((kw) => h.includes(kw)))
    return idx >= 0 ? idx : fallback
  }
  const colSection = findCol(['板块编号', '板块'], 0)
  const colName = findCol(['指标名称', '指标', '项目', '名称'], 2)
  const colValue = findCol(['数据内容', '内容', '数据', '填写'], 4)

  const nameToId = new Map()
  for (const s of DEFAULT_MEMORY_DATA.sections) {
    for (const item of s.items) {
      nameToId.set(item.name.replace(/\s+/g, ''), item.id)
    }
  }

  let city = ''
  let footnote = ''
  const itemUpdates = new Map()

  for (let r = 1; r < rows.length; r += 1) {
    const row = rows[r] || []
    const sectionTag = String(row[colSection] ?? '').trim()
    const rawName = String(row[colName] ?? '').trim().replace(/\s+/g, '')
    const canonicalName = ITEM_NAME_ALIASES[rawName] || rawName
    const value = String(row[colValue] ?? '').trim()
    if (!value) continue

    if (sectionTag.includes('头图') || canonicalName === '城市名称' || canonicalName === '城市') {
      city = value
      continue
    }
    if (sectionTag.includes('底部') || canonicalName === '口径备注' || canonicalName === '备注') {
      footnote = value
      continue
    }
    const itemId = nameToId.get(canonicalName)
    if (itemId) {
      itemUpdates.set(itemId, value)
    }
  }

  return { city, footnote, itemUpdates, sheetName }
}

function loadDraft() {
  try {
    const saved = JSON.parse(readWorkspaceStorage(STORAGE_KEY) || 'null')
    if (saved && Array.isArray(saved.sections)) {
      const savedMap = new Map()
      saved.sections.forEach((s) => (s.items || []).forEach((it) => savedMap.set(it.id, it.detail)))
      return {
        ...DEFAULT_MEMORY_DATA,
        city: saved.city || DEFAULT_MEMORY_DATA.city,
        footnote: saved.footnote ?? DEFAULT_MEMORY_DATA.footnote,
        headerUrl: saved.headerUrl || '',
        customHeader: Boolean(saved.customHeader),
        headerTaskId: saved.headerTaskId || '',
        sections: DEFAULT_MEMORY_DATA.sections.map((section) => ({
          ...section,
          items: section.items.map((item) => ({
            ...item,
            detail: savedMap.has(item.id) ? savedMap.get(item.id) : item.detail,
          })),
        })),
      }
    }
    for (const key of LEGACY_STORAGE_KEYS) {
      const legacy = JSON.parse(readWorkspaceStorage(key) || 'null')
      if (legacy?.headerUrl) {
        return {
          ...DEFAULT_MEMORY_DATA,
          city: legacy.city || DEFAULT_MEMORY_DATA.city,
          headerUrl: legacy.headerUrl,
          customHeader: key.endsWith('-v1') ? true : Boolean(legacy.customHeader),
        }
      }
    }
  } catch { /* fall back to default template */ }
  return DEFAULT_MEMORY_DATA
}

export default function PulinAnnualMemory({ user, onLogin, onUserUpdate }) {
  const [data, setData] = useState(loadDraft)
  const [openSection, setOpenSection] = useState('glory')
  const [generating, setGenerating] = useState(() => Boolean(data.headerTaskId))
  const [exporting, setExporting] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [excelDragging, setExcelDragging] = useState(false)
  const [excelImporting, setExcelImporting] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const fileRef = useRef(null)
  const excelRef = useRef(null)
  const resumedRef = useRef(false)

  useEffect(() => {
    try {
      const toStore = { ...data }
      if (toStore.headerUrl?.startsWith('data:') && toStore.headerUrl.length > 1_500_000) {
        toStore.headerUrl = ''
      }
      writeWorkspaceStorage(STORAGE_KEY, JSON.stringify(toStore))
    } catch { /* ignore storage quota errors */ }
  }, [data])

  useEffect(() => {
    if (resumedRef.current || !data.headerTaskId) return
    resumedRef.current = true
    const taskId = data.headerTaskId
    setGenerating(true)
    setStatus('正在恢复城市地标头图生成…')
    waitForConversationImageTask(taskId)
      .then((result) => {
        const url = result.urls?.[0]
        if (!url) throw new Error('未返回有效头图')
        setData((prev) => ({ ...prev, headerUrl: url, customHeader: false, headerTaskId: '' }))
        setStatus('城市地标头图已生成，右侧长图已自动拼接。')
      })
      .catch((err) => {
        setData((prev) => ({ ...prev, headerTaskId: '' }))
        setError(userError(err.message) || '头图生成失败，请重试')
      })
      .finally(() => setGenerating(false))
  }, [data.headerTaskId])

  function updateField(key, value) {
    setData((prev) => ({ ...prev, [key]: value }))
  }

  function updateItem(sectionId, itemId, patch) {
    setData((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (
        s.id === sectionId
          ? { ...s, items: s.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)) }
          : s
      )),
    }))
  }

  async function generateHeader() {
    if (!user) {
      onLogin?.()
      return
    }
    const city = String(data.city || '').trim()
    if (!city) {
      setError('请先填写城市名称')
      return
    }
    setError('')
    setStatus(`正在生成「${city}」城市地标头图…`)
    setGenerating(true)
    try {
      const prompt = buildMemoryHeaderPrompt(city)
      const created = await createConversationImageTask({
        prompt,
        clientRequestId: crypto.randomUUID(),
        images: [],
        aspectRatio: '3:2',
        model: DEFAULT_IMAGE_MODEL,
        resolution: DEFAULT_IMAGE_RESOLUTION,
        quality: DEFAULT_IMAGE_QUALITY,
      })
      if (created.user) onUserUpdate?.(created.user)
      const taskId = created.task.id
      setData((prev) => ({ ...prev, headerTaskId: taskId }))
      const result = await waitForConversationImageTask(taskId)
      const url = result.urls?.[0]
      if (!url) throw new Error('未返回有效头图')
      setData((prev) => ({ ...prev, headerUrl: url, customHeader: false, headerTaskId: '' }))
      setStatus(`「${city}」地标头图已生成，下方数据可直接编辑并实时同步到右侧长图。`)
    } catch (err) {
      setData((prev) => ({ ...prev, headerTaskId: '' }))
      setError(userError(err.message) || '头图生成失败，请重试')
    } finally {
      setGenerating(false)
    }
  }

  async function handleUploadHeaderFile(file) {
    if (!file) return
    if (!file.type?.startsWith('image/')) {
      setError('请上传 PNG / JPG / WebP 图片文件')
      return
    }
    try {
      const prepared = await compressImageForUpload(file)
      const dataUrl = await fileToDataUrl(prepared)
      setData((prev) => ({ ...prev, headerUrl: dataUrl, customHeader: true }))
      setError('')
      setStatus('已替换为自定义头图背景。')
    } catch (err) {
      setError(userError(err.message) || '图片读取失败')
    }
  }

  async function handleImportExcelFile(file) {
    if (!file) return
    const lower = String(file.name || '').toLowerCase()
    if (!lower.endsWith('.xlsx') && !lower.endsWith('.xls') && !lower.endsWith('.csv')) {
      setError('请上传 .xlsx / .xls / .csv 格式的 Excel 模板文件')
      return
    }
    setError('')
    setExcelImporting(true)
    try {
      const { city, footnote, itemUpdates } = await parseMemoryExcelFile(file)
      const totalUpdates = (city ? 1 : 0) + (footnote ? 1 : 0) + itemUpdates.size
      if (!totalUpdates) {
        setError('未在 Excel 中识别到有效填写内容，请确认「数据内容（请填写）」列已填写数据')
        return
      }
      setData((prev) => ({
        ...prev,
        city: city || prev.city,
        footnote: footnote || prev.footnote,
        sections: prev.sections.map((section) => ({
          ...section,
          items: section.items.map((item) => (
            itemUpdates.has(item.id)
              ? { ...item, detail: itemUpdates.get(item.id) }
              : item
          )),
        })),
      }))
      const parts = []
      if (city) parts.push(`城市「${city}」`)
      if (itemUpdates.size) parts.push(`${itemUpdates.size} 项指标数据`)
      if (footnote) parts.push('底部备注')
      setStatus(`已从 Excel 自动识别并回填：${parts.join('、')}。`)
    } catch (err) {
      setError(userError(err.message) || 'Excel 解析失败，请检查文件格式')
    } finally {
      setExcelImporting(false)
    }
  }

  async function handleDownloadTemplate() {
    setError('')
    try {
      await downloadMemoryExcelTemplate()
      setStatus('已下载「朴邻年终回顾数据填报模板.xlsx」。')
    } catch (err) {
      setError(userError(err.message) || '模板下载失败，请重试')
    }
  }

  async function handleExport() {
    setError('')
    setExporting(true)
    try {
      await exportAnnualMemoryPng(data)
      setStatus('高清年终回顾长图已导出（1080px 宽 PNG）。')
    } catch (err) {
      setError(userError(err.message) || '长图导出失败，请重试')
    } finally {
      setExporting(false)
    }
  }

  function handleReset() {
    setData(DEFAULT_MEMORY_DATA)
    setError('')
    setStatus('已恢复默认示例模板。')
  }

  return (
    <section className="pam-workspace">
      <header className="pam-header">
        <div>
          <div className="eyebrow">PULIN YEAR-END REVIEW</div>
          <h1>朴邻年终回顾</h1>
        </div>
        <div className="pam-header-actions">
          <button type="button" className="pam-btn-secondary" onClick={handleReset} disabled={generating || exporting}>
            恢复示例
          </button>
          <button type="button" className="pam-btn-primary" onClick={handleExport} disabled={exporting}>
            <Icon name="download" size={16} />
            {exporting ? '正在合成长图…' : '导出完整长图 PNG'}
          </button>
        </div>
      </header>

      <div className="pam-grid">
        {/* Left: Independent Scrollable Editor */}
        <div className="pam-editor">
          <div className="pam-card">
            <h2 className="pam-card-title">
              <span>头图设置（城市名与地标背景）</span>
              <span className="pam-status-info">消耗 {imageCreditCost(DEFAULT_IMAGE_MODEL)} 分</span>
            </h2>
            <div className="pam-field">
              <label htmlFor="pam-city">城市名称（唯一变量，标题固定为「{data.city || '武汉'}朴邻 2026年度记忆」）</label>
              <input
                id="pam-city"
                value={data.city}
                placeholder="如：武汉、上海、成都"
                onChange={(e) => updateField('city', e.target.value)}
              />
            </div>
            <button type="button" className="pam-btn-primary" onClick={generateHeader} disabled={generating}>
              <Icon name="spark" size={16} />
              {generating ? `正在生成「${data.city || '城市'}」地标头图…` : `生成「${data.city || '城市'}」地标头图`}
            </button>
            <div
              className={`pam-upload-zone ${dragging ? 'is-dragging' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => fileRef.current?.click()}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') fileRef.current?.click() }}
              onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragging(false)
                void handleUploadHeaderFile(e.dataTransfer?.files?.[0])
              }}
            >
              <span>也可点击或拖入自定义头图背景</span>
              <Icon name="upload" size={15} />
              <input
                ref={fileRef}
                type="file"
                hidden
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  void handleUploadHeaderFile(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </div>
            {error && <div className="pam-status-error">{error}</div>}
            {status && !error && <div className="pam-status-info">{status}</div>}
          </div>

          <div className="pam-card">
            <h2 className="pam-card-title">
              <span>Excel 数据批量导入</span>
              <button
                type="button"
                className="pam-link-btn"
                onClick={handleDownloadTemplate}
              >
                下载空白模板
              </button>
            </h2>
            <div
              className={`pam-upload-zone ${excelDragging ? 'is-dragging' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => excelRef.current?.click()}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') excelRef.current?.click() }}
              onDragOver={(e) => { e.preventDefault(); setExcelDragging(true) }}
              onDragLeave={() => setExcelDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setExcelDragging(false)
                void handleImportExcelFile(e.dataTransfer?.files?.[0])
              }}
            >
              <span>{excelImporting ? '正在识别 Excel 内容…' : '点击或拖入填好的 Excel（.xlsx / .xls）自动回填'}</span>
              <Icon name="upload" size={15} />
              <input
                ref={excelRef}
                type="file"
                hidden
                accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                onChange={(e) => {
                  void handleImportExcelFile(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </div>
          </div>

          {data.sections.map((section) => {
            const isOpen = openSection === section.id
            return (
              <div className="pam-section-box" key={section.id}>
                <button
                  type="button"
                  className="pam-section-toggle"
                  aria-expanded={isOpen}
                  onClick={() => setOpenSection(isOpen ? '' : section.id)}
                >
                  <span>
                    <span className="pam-section-num">{section.num}</span>
                    <span>{section.title}</span>
                  </span>
                  <span className="pam-status-info">{section.items.length} 项 {isOpen ? '▾' : '▸'}</span>
                </button>
                {isOpen && (
                  <div className="pam-section-body">
                    {section.items.map((item) => (
                      <div className="pam-item-editor" key={item.id}>
                        <div className="pam-item-editor-head">
                          <span className="pam-item-fixed-name">{item.name}</span>
                          {item.headline && <span className="pam-item-fixed-headline">{item.headline}</span>}
                        </div>
                        <div className="pam-field">
                          <textarea
                            aria-label={`${item.name} 数据文案`}
                            value={item.detail || ''}
                            placeholder={`填写「${item.name}」的数据内容`}
                            onChange={(e) => updateItem(section.id, item.id, { detail: e.target.value })}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}

          <div className="pam-card">
            <h2 className="pam-card-title">底部口径备注</h2>
            <div className="pam-field">
              <label htmlFor="pam-footnote">右下角口径备注（底部金句固定为「周期藏轮回，更迭见新生」）</label>
              <input
                id="pam-footnote"
                value={data.footnote}
                onChange={(e) => updateField('footnote', e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Right: High-Fidelity Independent Scrollable Long Poster Preview */}
        <div className="pam-preview-pane">
          <div className="pam-preview-hint">实时长图预览 · 左右两侧各自独立滚动 · 点击右上角导出高清 PNG</div>
          <article className="pam-poster" aria-label="朴邻年终回顾长图实时预览">
            <header
              className={`pam-poster-hero ${data.headerUrl && !data.customHeader ? 'has-ai-title' : ''}`}
              style={data.headerUrl ? { backgroundImage: `url(${data.headerUrl})` } : undefined}
            >
              {(!data.headerUrl || data.customHeader) && (
                <div className="pam-poster-title-group">
                  <div className="pam-poster-title">{data.city || '武汉'}朴邻</div>
                  <div className="pam-poster-subtitle">
                    <span className="pam-poster-year">2026</span>
                    <span className="pam-poster-subtext">年度记忆</span>
                  </div>
                  <svg className="pam-poster-swoosh" viewBox="0 0 360 18" aria-hidden="true">
                    <defs>
                      <linearGradient id="pam-swoosh-g" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#d99d43" />
                        <stop offset="50%" stopColor="#ffeab8" />
                        <stop offset="100%" stopColor="rgba(242,204,133,0.18)" />
                      </linearGradient>
                    </defs>
                    <path d="M6 15 C115 2, 240 2, 354 8 C240 7, 118 9, 10 17 Z" fill="url(#pam-swoosh-g)" />
                  </svg>
                </div>
              )}
            </header>

            <div className="pam-poster-body">
              {data.sections.map((section, idx) => (
                <div key={section.id}>
                  {idx > 0 && <WaveDivider variant={idx === 2 ? 'wave' : 'runner'} />}
                  <section className="pam-poster-section">
                    <div className="pam-poster-section-head">
                      {SECTION_HEADER_IMAGES[section.id] ? (
                        <img
                          className="pam-poster-head-img"
                          src={SECTION_HEADER_IMAGES[section.id]}
                          alt={`${section.num}${section.title}`}
                          draggable="false"
                        />
                      ) : (
                        <>
                          <em>{section.num}</em>
                          <strong>{section.title}</strong>
                        </>
                      )}
                    </div>
                    {section.items.map((item) => (
                      <div className="pam-poster-item" key={item.id}>
                        <div className="pam-poster-item-left">
                          {ITEM_BADGE_IMAGES[item.id] ? (
                            <img
                              className="pam-poster-badge-img"
                              src={ITEM_BADGE_IMAGES[item.id]}
                              alt={item.name}
                              draggable="false"
                            />
                          ) : ITEM_ICON_ONLY_IMAGES[item.id] ? (
                            <>
                              <img
                                className="pam-poster-icon-img"
                                src={ITEM_ICON_ONLY_IMAGES[item.id]}
                                alt=""
                                draggable="false"
                              />
                              <b>{item.name}</b>
                            </>
                          ) : (
                            <>
                              <GoldIcon name={item.icon} />
                              <b>{item.name}</b>
                            </>
                          )}
                        </div>
                        <div className="pam-poster-item-right">
                          {item.headline?.trim() && <strong>{item.headline}</strong>}
                          <p>{item.detail}</p>
                        </div>
                      </div>
                    ))}
                    {idx === data.sections.length - 1 && data.footnote?.trim() && (
                      <p className="pam-poster-footnote">{data.footnote}</p>
                    )}
                  </section>
                </div>
              ))}
            </div>

            <footer className="pam-poster-footer">
              <img src="/pulin/memory-footer-road.jpg" alt={data.tagline || '周期藏轮回，更迭见新生'} draggable="false" />
            </footer>
          </article>
        </div>
      </div>
    </section>
  )
}
