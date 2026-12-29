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
  ICON_GLYPHS,
} from './pulinAnnualMemoryCanvas.js'
import './pulinAnnualMemory.css'

const STORAGE_KEY = 'dgen-pulin-annual-memory-v1'

function loadDraft() {
  try {
    const saved = JSON.parse(readWorkspaceStorage(STORAGE_KEY) || 'null')
    if (saved && Array.isArray(saved.sections)) {
      return { ...DEFAULT_MEMORY_DATA, ...saved }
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

  // Resume pending AI header task if the user switched modules mid-generation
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
        {/* Left: Header Generator + Live Data Editor */}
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

          {/* 4 Live Editable Data Sections */}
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
                            placeholder="小标题（可选，如：聚势而上，收入破千万）"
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

        {/* Right: Real-Time Stitched Long Poster Preview */}
        <div className="pam-preview-pane">
          <div className="pam-preview-hint">实时长图预览 · 左侧修改任意文字与数据即时同步 · 点击右上角导出高清 PNG</div>
          <article className="pam-poster" aria-label="朴邻年终回顾长图实时预览">
            <header
              className="pam-poster-hero"
              style={data.headerUrl ? { backgroundImage: `url(${data.headerUrl})` } : undefined}
            >
              <div className="pam-poster-title">{data.city || '武汉'}{data.suffix || '朴邻'}</div>
              <div className="pam-poster-subtitle">
                <span className="pam-poster-year">{data.year || '2026'}</span>
                <span>{data.subtitle || '年终回顾'}</span>
              </div>
              <div className="pam-poster-brush" aria-hidden="true" />
            </header>

            <div className="pam-poster-body">
              {data.sections.map((section, idx) => (
                <div key={section.id}>
                  {idx > 0 && <div className="pam-poster-divider" aria-hidden="true" />}
                  <section className="pam-poster-section">
                    <div className="pam-poster-section-head">
                      <em>{section.num}</em>
                      <strong>{section.title}</strong>
                    </div>
                    {section.items.map((item) => (
                      <div className="pam-poster-item" key={item.id}>
                        <div className="pam-poster-item-left">
                          <span className="pam-poster-item-glyph" aria-hidden="true">
                            {ICON_GLYPHS[item.icon] || '★'}
                          </span>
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
