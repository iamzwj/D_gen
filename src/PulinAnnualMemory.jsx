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
  ICON_CHOICES,
} from './pulinAnnualMemoryCanvas.js'
import './pulinAnnualMemory.css'

const STORAGE_KEY = 'dgen-pulin-annual-memory-v2'
const LEGACY_STORAGE_KEY = 'dgen-pulin-annual-memory-v1'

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

function WaveDivider({ withRunner }) {
  return (
    <div className="pam-poster-divider" aria-hidden="true">
      <svg viewBox="0 0 500 58" preserveAspectRatio="none">
        <defs>
          <linearGradient id="pam-wave-stroke" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(242,204,133,0.18)" />
            <stop offset="45%" stopColor="#f8d896" />
            <stop offset="100%" stopColor="rgba(242,204,133,0.65)" />
          </linearGradient>
        </defs>
        <path
          d="M0 44 C130 16, 235 50, 388 22 Q446 12, 500 18 L500 58 L0 58 Z"
          fill="rgba(24,44,74,0.88)"
        />
        <path
          d="M0 44 C130 16, 235 50, 388 22 Q446 12, 500 18"
          fill="none"
          stroke="url(#pam-wave-stroke)"
          strokeWidth="2.2"
        />
        {withRunner && (
          <g fill="#0b182d" transform="translate(442, 4)">
            <circle cx="8" cy="4" r="3" />
            <path d="M7 8l-3 7-5 5M4 15l6 6M6 10l6-3M6 10l-6 2" stroke="#0b182d" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          </g>
        )}
      </svg>
    </div>
  )
}

function loadDraft() {
  try {
    const saved = JSON.parse(readWorkspaceStorage(STORAGE_KEY) || 'null')
    if (saved && Array.isArray(saved.sections)) {
      return { ...DEFAULT_MEMORY_DATA, ...saved }
    }
    const legacy = JSON.parse(readWorkspaceStorage(LEGACY_STORAGE_KEY) || 'null')
    if (legacy?.headerUrl) {
      return {
        ...DEFAULT_MEMORY_DATA,
        city: legacy.city || DEFAULT_MEMORY_DATA.city,
        year: legacy.year || DEFAULT_MEMORY_DATA.year,
        headerUrl: legacy.headerUrl,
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
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const fileRef = useRef(null)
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
        setData((prev) => ({ ...prev, headerUrl: url, headerTaskId: '' }))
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

  function updateSectionTitle(sectionId, value) {
    setData((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (s.id === sectionId ? { ...s, title: value } : s)),
    }))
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

  function addItem(sectionId) {
    const newId = `${sectionId}-${Date.now()}`
    setData((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (
        s.id === sectionId
          ? {
            ...s,
            items: [...s.items, { id: newId, icon: 'star', name: '新增指标', headline: '', detail: '在此输入详细数据说明。' }],
          }
          : s
      )),
    }))
  }

  function removeItem(sectionId, itemId) {
    setData((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (
        s.id === sectionId ? { ...s, items: s.items.filter((i) => i.id !== itemId) } : s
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
      setData((prev) => ({ ...prev, headerUrl: url, headerTaskId: '' }))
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
      setData((prev) => ({ ...prev, headerUrl: dataUrl }))
      setError('')
      setStatus('已替换为自定义头图背景。')
    } catch (err) {
      setError(userError(err.message) || '图片读取失败')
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
            <div className="pam-row-2">
              <div className="pam-field">
                <label htmlFor="pam-city">城市名称</label>
                <input
                  id="pam-city"
                  value={data.city}
                  placeholder="如：武汉、上海、成都"
                  onChange={(e) => updateField('city', e.target.value)}
                />
              </div>
              <div className="pam-field">
                <label htmlFor="pam-year">年份</label>
                <input
                  id="pam-year"
                  value={data.year}
                  placeholder="2026"
                  onChange={(e) => updateField('year', e.target.value)}
                />
              </div>
            </div>
            <div className="pam-row-2">
              <div className="pam-field">
                <label htmlFor="pam-suffix">品牌后缀</label>
                <input
                  id="pam-suffix"
                  value={data.suffix}
                  placeholder="朴邻"
                  onChange={(e) => updateField('suffix', e.target.value)}
                />
              </div>
              <div className="pam-field">
                <label htmlFor="pam-subtitle">主标题</label>
                <input
                  id="pam-subtitle"
                  value={data.subtitle}
                  placeholder="年终回顾"
                  onChange={(e) => updateField('subtitle', e.target.value)}
                />
              </div>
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
                    <div className="pam-field" style={{ marginTop: 10 }}>
                      <label>板块标题</label>
                      <input
                        value={section.title}
                        onChange={(e) => updateSectionTitle(section.id, e.target.value)}
                      />
                    </div>
                    {section.items.map((item) => (
                      <div className="pam-item-editor" key={item.id}>
                        <div className="pam-item-editor-head">
                          <div className="pam-field">
                            <select
                              aria-label="图标"
                              value={item.icon}
                              onChange={(e) => updateItem(section.id, item.id, { icon: e.target.value })}
                            >
                              {ICON_CHOICES.map((opt) => (
                                <option key={opt.id} value={opt.id}>{opt.label}</option>
                              ))}
                            </select>
                          </div>
                          <div className="pam-field">
                            <input
                              aria-label="指标名称"
                              value={item.name}
                              placeholder="指标名称"
                              onChange={(e) => updateItem(section.id, item.id, { name: e.target.value })}
                            />
                          </div>
                          <button
                            type="button"
                            className="pam-icon-btn"
                            title="删除此项"
                            aria-label="删除此项"
                            onClick={() => removeItem(section.id, item.id)}
                          >
                            <Icon name="x" size={14} />
                          </button>
                        </div>
                        <div className="pam-field">
                          <input
                            value={item.headline || ''}
                            placeholder="小标题（可选，如：带队向上，收入破千万）"
                            onChange={(e) => updateItem(section.id, item.id, { headline: e.target.value })}
                          />
                        </div>
                        <div className="pam-field">
                          <textarea
                            value={item.detail || ''}
                            placeholder="详细数据文案（支持换行与 • 列表）"
                            onChange={(e) => updateItem(section.id, item.id, { detail: e.target.value })}
                          />
                        </div>
                      </div>
                    ))}
                    <button type="button" className="pam-add-item-btn" onClick={() => addItem(section.id)}>
                      + 添加数据条目
                    </button>
                  </div>
                )}
              </div>
            )
          })}

          <div className="pam-card">
            <h2 className="pam-card-title">底部收尾与备注</h2>
            <div className="pam-field">
              <label htmlFor="pam-tagline">底部金句</label>
              <input
                id="pam-tagline"
                value={data.tagline}
                onChange={(e) => updateField('tagline', e.target.value)}
              />
            </div>
            <div className="pam-field">
              <label htmlFor="pam-footnote">右下角口径备注</label>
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
              className="pam-poster-hero"
              style={data.headerUrl ? { backgroundImage: `url(${data.headerUrl})` } : undefined}
            >
              <div className="pam-poster-title-group">
                <div className="pam-poster-title">{data.city || '武汉'}{data.suffix || '朴邻'}</div>
                <div className="pam-poster-subtitle">
                  <span className="pam-poster-year">{data.year || '2026'}</span>
                  <span className="pam-poster-subtext">{data.subtitle || '年终回顾'}</span>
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
            </header>

            <div className="pam-poster-body">
              {data.sections.map((section, idx) => (
                <div key={section.id}>
                  {idx > 0 && <WaveDivider withRunner={idx === 1 || idx === 3} />}
                  <section className="pam-poster-section">
                    <div className="pam-poster-section-head">
                      <em>{section.num}</em>
                      <strong>{section.title}</strong>
                    </div>
                    {section.items.map((item) => (
                      <div className="pam-poster-item" key={item.id}>
                        <div className="pam-poster-item-left">
                          <GoldIcon name={item.icon} />
                          <b>{item.name}</b>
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
              <p>{data.tagline || '周期藏轮回，更迭见新生'}</p>
            </footer>
          </article>
        </div>
      </div>
    </section>
  )
}
