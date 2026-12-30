import { useCallback, useEffect, useRef, useState } from 'react'
import { fileToDataUrl, getAuthToken } from './api.js'
import { Icon } from './icons.jsx'
import ImagePreview from './ImagePreview.jsx'
import { compressImageForUpload, isSupportedImageFile } from './imageUpload.js'
import { userError } from './userErrors.js'
import './zhuguangCardStudio.css'

const API_BASE = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

const CARD_PRESETS = [
  { tag: '拓新之星', title: '拓新客', subtitle: '主动开拓，让每一次服务传递价值', name: '林晨', quote: '把服务当成名片，让新客户主动找上门。' },
  { tag: '坚守标杆', title: '守好房', subtitle: '深耕盘源，以专业赢得业主口碑', name: '陈明轩', quote: '用脚步丈量每套房，让每一次带看都有底气。' },
  { tag: '成交能手', title: '练熟客', subtitle: '用心跟进，让老客成为长期信任', name: '苏婉清', quote: '把每一次回访都当成开始，让老客户主动介绍新朋友。' },
  { tag: '带教先锋', title: '育种传薪', subtitle: '倾囊相授，点燃团队成长力量', name: '周子昂', quote: '把经验传给新人，让优秀在团队里生根发芽。' },
  { tag: '进阶楷模', title: '门店跃升', subtitle: '高效协同，助力门店突破增长', name: '顾志远', quote: '用标准守住品质，让门店迈上新台阶。' },
  { tag: '攻坚榜样', title: '打翻身仗', subtitle: '迎难而上，用业绩证明实力', name: '沈佳宜', quote: '顶住压力、咬定目标，把不可能变成骄傲的战绩。' },
]

const ATTIRE_OPTIONS = [
  { value: 'dark-suit', label: '深色商务西装' },
  { value: 'light-suit', label: '浅色职业西装' },
  { value: 'white-shirt', label: '纯白商务衬衫' },
]

async function cardRequest(pathname, options = {}) {
  const token = getAuthToken()
  const response = await fetch(`${API_BASE}/api/zhuguang-card${pathname}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    cache: 'no-store',
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const err = new Error(data.error || `请求失败（HTTP ${response.status}）`)
    err.status = response.status
    throw err
  }
  return data
}

export default function ZhuguangCardStudio({ user, onLogin, onUserUpdate }) {
  const [tag, setTag] = useState('标杆人物')
  const [title, setTitle] = useState('拓新客')
  const [subtitle, setSubtitle] = useState('主动开拓，让每一次服务传递价值')
  const [name, setName] = useState('林晨')
  const [quote, setQuote] = useState('把服务当成名片，让新客户主动找上门。')
  const [portraitMode, setPortraitMode] = useState('ai')
  const [attire, setAttire] = useState('dark-suit')
  const [photoDataUrl, setPhotoDataUrl] = useState('')
  const [photoFileName, setPhotoFileName] = useState('')
  const [dragging, setDragging] = useState(false)
  const [tasks, setTasks] = useState([])
  const [aiCreditCost, setAiCreditCost] = useState(1)
  const [loadingList, setLoadingList] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [preview, setPreview] = useState(null)
  const fileInputRef = useRef(null)

  const userId = user?.id
  const loadTasks = useCallback(async () => {
    if (!userId) {
      setTasks([])
      setLoadingList(false)
      return
    }
    try {
      const data = await cardRequest('/tasks')
      setTasks(Array.isArray(data.tasks) ? data.tasks : [])
      if (Number.isFinite(data.aiCreditCost)) setAiCreditCost(data.aiCreditCost)
    } catch (error) {
      setFormError(userError(error.message))
    } finally {
      setLoadingList(false)
    }
  }, [userId])

  useEffect(() => {
    setLoadingList(true)
    void loadTasks()
  }, [loadTasks])

  const hasRunning = tasks.some((item) => item.status === 'running')

  useEffect(() => {
    if (!user || !hasRunning) return undefined
    const timer = window.setTimeout(() => {
      void loadTasks()
    }, 2200)
    return () => window.clearTimeout(timer)
  }, [user, hasRunning, loadTasks, tasks])

  async function acceptPhotoFile(file) {
    if (!file) return
    if (!isSupportedImageFile(file)) {
      setFormError('请上传 PNG、JPG 或 WebP 格式的人物照片')
      return
    }
    try {
      const prepared = await compressImageForUpload(file)
      const dataUrl = await fileToDataUrl(prepared)
      setPhotoDataUrl(dataUrl)
      setPhotoFileName(file.name || '人物照片')
      setFormError('')
    } catch (error) {
      setFormError(userError(error.message) || '照片读取失败，请重新选择')
    }
  }

  async function submitCard(payload) {
    if (!user) {
      onLogin?.()
      return
    }
    setSubmitting(true)
    setFormError('')
    try {
      const result = await cardRequest('/tasks', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (result.user) onUserUpdate?.(result.user)
      if (result.task) {
        setTasks((current) => [result.task, ...current.filter((item) => item.id !== result.task.id)])
      }
    } catch (error) {
      setFormError(userError(error.message))
    } finally {
      setSubmitting(false)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (!user) {
      onLogin?.()
      return
    }
    if (!title.trim() || !name.trim()) {
      setFormError('请填写标题和姓名')
      return
    }
    if (!photoDataUrl) {
      setFormError('请先上传人物照片')
      return
    }
    void submitCard({
      tag: tag.trim(),
      title: title.trim(),
      subtitle: subtitle.trim(),
      name: name.trim(),
      quote: quote.trim(),
      portraitMode,
      attire,
      photo: photoDataUrl,
    })
  }

  async function handleDownload(url, cardName) {
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const blob = await res.blob()
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = `人物卡片_${cardName || '筑光'}.png`
      link.click()
      URL.revokeObjectURL(objectUrl)
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }

  async function handleDelete(taskId) {
    try {
      await cardRequest(`/tasks/${encodeURIComponent(taskId)}`, { method: 'DELETE' })
      setTasks((current) => current.filter((item) => item.id !== taskId))
    } catch (error) {
      setFormError(userError(error.message))
    }
  }

  async function handleClearAll() {
    try {
      await cardRequest('/tasks', { method: 'DELETE' })
      setTasks((current) => current.filter((item) => item.status === 'running'))
    } catch (error) {
      setFormError(userError(error.message))
    }
  }

  const cost = portraitMode === 'ai' ? aiCreditCost : 0

  return (
    <section className="workspace zg-workspace">
      <div className="zg-layout">
        <form className="zg-form-card" onSubmit={handleSubmit}>
          <div className="zg-card-head">
            <div className="zg-badge-icon"><Icon name="spark" size={18}/></div>
            <div>
              <h2>填写人物卡片信息</h2>
              <p>去掉 ABCD 编号，保留左上角小标签，生成外框透明的深蓝鎏金 PNG 人物卡片。</p>
            </div>
          </div>

          <div className="zg-presets">
            <span>模板快填</span>
            <div className="zg-preset-pills">
              {CARD_PRESETS.map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  className={title === preset.title ? 'active' : ''}
                  onClick={() => {
                    setTag(preset.tag)
                    setTitle(preset.title)
                    setSubtitle(preset.subtitle)
                    setName(preset.name)
                    setQuote(preset.quote)
                  }}
                >
                  {preset.title}
                </button>
              ))}
            </div>
          </div>

          <div className="zg-row-2">
            <label className="zg-field">
              <span>左上小标签</span>
              <input type="text" maxLength={12} value={tag} onChange={(e) => setTag(e.target.value)} placeholder="如：标杆人物"/>
            </label>
            <label className="zg-field">
              <span>主标题 <em>*</em></span>
              <input type="text" maxLength={14} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="如：拓新客"/>
            </label>
          </div>

          <div className="zg-row-2">
            <label className="zg-field">
              <span>姓名 <em>*</em></span>
              <input type="text" maxLength={12} value={name} onChange={(e) => setName(e.target.value)} placeholder="如：林晨"/>
            </label>
            <label className="zg-field">
              <span>副标题</span>
              <input type="text" maxLength={48} value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="简短能力定位"/>
            </label>
          </div>

          <label className="zg-field">
            <span>人物点评 / 事迹金句</span>
            <textarea rows={2} maxLength={72} value={quote} onChange={(e) => setQuote(e.target.value)} placeholder="如：把服务当成名片，让新客户主动找上门。"/>
          </label>

          <div className="zg-field">
            <span>人像处理方式</span>
            <div className="zg-mode-pills">
              <button type="button" className={portraitMode === 'ai' ? 'active' : ''} onClick={() => setPortraitMode('ai')}>
                AI 统一职业照 + 抠图（{aiCreditCost} 分）
              </button>
              <button type="button" className={portraitMode === 'direct' ? 'active' : ''} onClick={() => setPortraitMode('direct')}>
                直接用透明底人像（免费）
              </button>
            </div>
          </div>

          {portraitMode === 'ai' && (
            <div className="zg-field">
              <span>职业着装</span>
              <div className="zg-attire-pills">
                {ATTIRE_OPTIONS.map((opt) => (
                  <button key={opt.value} type="button" className={attire === opt.value ? 'active' : ''} onClick={() => setAttire(opt.value)}>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="zg-field">
            <span>人物照片 <em>*</em></span>
            <div
              className={`zg-dropzone${dragging ? ' dragging' : ''}${photoDataUrl ? ' has-file' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInputRef.current?.click() } }}
              onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragging(false)
                void acceptPhotoFile(e.dataTransfer.files?.[0])
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={(e) => {
                  void acceptPhotoFile(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              {photoDataUrl ? (
                <div className="zg-photo-preview">
                  <img src={photoDataUrl} alt="人物照片"/>
                  <div>
                    <strong>{photoFileName || '已上传人物照'}</strong>
                    <span>{portraitMode === 'ai' ? 'AI 将自动换装并抠透明底' : '将直接保留透明底贴入卡片'} · 点击更换</span>
                  </div>
                </div>
              ) : (
                <div className="zg-photo-empty">
                  <Icon name="upload" size={20}/>
                  <strong>点击或拖拽上传人物照</strong>
                  <span>支持正面半身生活照 / 透明底抠图 PNG</span>
                </div>
              )}
            </div>
          </div>

          {formError && <div className="zg-error">{formError}</div>}

          <button type="submit" className="zg-submit-btn" disabled={submitting}>
            {submitting ? '提交中…' : !user ? '登录后生成人物卡片' : cost > 0 ? `生成透明底人物卡片 · 消耗 ${cost} 分` : '立即合成透明底人物卡片 · 免费'}
          </button>
        </form>

        <div className="zg-results-col">
          <div className="zg-results-head">
            <h3>人物卡片成品（透明底 PNG）</h3>
            {tasks.some((item) => item.status !== 'running') && (
              <button type="button" className="zg-clear-btn" onClick={() => void handleClearAll()}>清空历史</button>
            )}
          </div>

          {!user ? (
            <div className="zg-empty-card">
              <Icon name="spark" size={24}/>
              <h3>登录后制作透明背景人物卡片</h3>
              <p>导出即带圆角外框透明通道（PNG），可直接拖进 PPT、Canva 或任意长图模板中使用。</p>
              <button type="button" className="zg-secondary-btn" onClick={() => onLogin?.()}>立即登录</button>
            </div>
          ) : loadingList ? (
            <div className="zg-empty-card"><span className="zg-spinner"/><p>正在加载记录…</p></div>
          ) : tasks.length === 0 ? (
            <div className="zg-empty-card">
              <Icon name="image" size={26}/>
              <h3>还没有人物卡片记录</h3>
              <p>左侧选个快填模板并上传人物照片，即可导出透明背景的深蓝鎏金人物卡片。</p>
            </div>
          ) : (
            <div className="zg-card-list">
              {tasks.map((task) => {
                const fullUrl = task.cardUrl ? `${API_BASE}${task.cardUrl}` : ''
                return (
                  <article key={task.id} className="zg-result-card">
                    <div className="zg-result-meta">
                      <div>
                        <strong>{task.tag ? `[${task.tag}] ` : ''}{task.title} · {task.name}</strong>
                        <small>{task.portraitMode === 'ai' ? 'AI 职业照抠图' : '透明底直出'}</small>
                      </div>
                      <div className="zg-result-actions">
                        {task.status === 'completed' && fullUrl && (
                          <>
                            <button type="button" className="zg-ghost-btn" onClick={() => void handleDownload(fullUrl, `${task.title}_${task.name}`)}>
                              <Icon name="download" size={14}/><span>下载透明 PNG</span>
                            </button>
                            <button
                              type="button"
                              className="zg-ghost-btn"
                              disabled={submitting}
                              onClick={() => void submitCard({
                                tag: task.tag,
                                title: task.title,
                                subtitle: task.subtitle,
                                name: task.name,
                                quote: task.quote,
                                portraitMode: task.portraitMode,
                                attire: task.attire,
                                photo: task.photoUrl,
                              })}
                            >
                              再来一张
                            </button>
                          </>
                        )}
                        {task.status !== 'running' && (
                          <button type="button" className="zg-del-btn" title="删除" onClick={() => void handleDelete(task.id)}>×</button>
                        )}
                      </div>
                    </div>

                    {task.status === 'running' ? (
                      <div className="zg-running-box">
                        <span className="zg-spinner"/>
                        <span>{task.statusMessage || '正在生成透明底人物卡片…'}</span>
                      </div>
                    ) : task.status === 'failed' ? (
                      <div className="zg-failed-box">{task.error || '生成失败'}</div>
                    ) : fullUrl ? (
                      <div
                        className="zg-checker-stage"
                        onClick={() => setPreview({ url: fullUrl, prompt: `${task.title} · ${task.name}` })}
                      >
                        <img src={fullUrl} alt={`${task.title} ${task.name}`}/>
                      </div>
                    ) : null}
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {preview && (
        <ImagePreview
          url={preview.url}
          prompt={preview.prompt}
          onClose={() => setPreview(null)}
        />
      )}
    </section>
  )
}
