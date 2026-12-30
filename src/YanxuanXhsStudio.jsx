import YanxuanPublish from './YanxuanPublish.jsx'
import { countGeneration } from './api.js'
import { useCallback, useEffect, useState } from 'react'
import { getAuthToken } from './api.js'
import { Icon } from './icons.jsx'
import ImagePreview from './ImagePreview.jsx'
import { userError } from './userErrors.js'
import './yanxuanXhsStudio.css'

const API_BASE = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

const DECORATION_STYLES = [
  '奶油风',
  '原木风',
  '极简风',
  '中古风',
  '轻法式',
  '侘寂风',
  '新中式',
  '现代轻奢',
  '意式极简',
  '多巴胺风',
  '复古南洋风',
  '法式复古风',
  '日式禅意风',
  '工业风',
  'ins韩风',
  '现代简约风',
  '美式复古风',
  '波西米亚风',
  '侘寂奶油风',
]

const WORKFLOW_STEPS = ['规划 6 空间全屋基调', '撰写 3 篇小红书种草文案', '生成 6 空间装修效果图']

const COPY_VERSIONS = [
  { label: '设计师文案', emoji: '✨', subtitle: '氛围美学 · 空间设计理念' },
  { label: '工长文案', emoji: '💪', subtitle: '施工工艺 · 落地避坑干货' },
  { label: '官方号文案', emoji: '🔍', subtitle: '质感生活 · 细节种草体验' },
]

async function xhsRequest(pathname, options = {}) {
  const token = getAuthToken()
  const response = await fetch(`${API_BASE}/api/yanxuan-xhs${pathname}`, {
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

function formatTime(ts) {
  if (!ts) return ''
  try {
    return new Date(ts).toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

export default function YanxuanXhsStudio({ user, onLogin, onUserUpdate }) {
  const [styleInput, setStyleInput] = useState('')
  const [tasks, setTasks] = useState([])
  const [activeTaskId, setActiveTaskId] = useState(null)
  const [creditCost, setCreditCost] = useState(6)
  const [loadingList, setLoadingList] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [copiedKey, setCopiedKey] = useState('')
  const [preview, setPreview] = useState(null)

  const userId = user?.id
  const loadTasks = useCallback(async () => {
    if (!userId) {
      setTasks([])
      setActiveTaskId(null)
      setLoadingList(false)
      return
    }
    try {
      const data = await xhsRequest('/tasks')
      const list = Array.isArray(data.tasks) ? data.tasks : []
      setTasks(list)
      if (Number.isFinite(data.creditCost)) setCreditCost(data.creditCost)
      setActiveTaskId((current) => {
        if (current && list.some((item) => item.id === current)) return current
        return list[0]?.id || null
      })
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
    }, 2500)
    return () => window.clearTimeout(timer)
  }, [user, hasRunning, loadTasks, tasks])

  async function submitStyle(styleValue) {
    if (!user) {
      onLogin?.()
      return
    }
    const cleanStyle = String(styleValue || '').trim()
    if (!cleanStyle) {
      setFormError('请输入或选择一个装修风格')
      return
    }
    setSubmitting(true)
    setFormError('')
    try {
      const result = await xhsRequest('/tasks', {
        method: 'POST',
        body: JSON.stringify({ style: cleanStyle }),
      })
      if (result.user) onUserUpdate?.(result.user)
      countGeneration('xhs')
      if (result.task) {
        setTasks((current) => [result.task, ...current.filter((item) => item.id !== result.task.id)])
        setActiveTaskId(result.task.id)
      }
    } catch (error) {
      setFormError(userError(error.message))
    } finally {
      setSubmitting(false)
    }
  }

  function handleFormSubmit(event) {
    event.preventDefault()
    void submitStyle(styleInput)
  }

  async function handleCopyText(text, key) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? '' : curr)), 2000)
    } catch {
      setFormError('复制失败，请手动选中文本复制')
    }
  }

  async function handleDownloadImage(url, filename) {
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const blob = await res.blob()
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = filename
      link.click()
      URL.revokeObjectURL(objectUrl)
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }

  async function handleDownloadAll(task) {
    const ready = (task.rooms || []).filter((room) => room.status === 'succeeded' && room.url)
    for (const room of ready) {
      await handleDownloadImage(`${API_BASE}${room.url}`, `${task.style}_${room.space}.png`)
      await new Promise((resolve) => window.setTimeout(resolve, 180))
    }
  }

  async function handleDeleteTask(taskId, event) {
    event?.stopPropagation()
    try {
      await xhsRequest(`/tasks/${encodeURIComponent(taskId)}`, { method: 'DELETE' })
      setTasks((current) => {
        const next = current.filter((item) => item.id !== taskId)
        setActiveTaskId((prev) => (prev === taskId ? next[0]?.id || null : prev))
        return next
      })
    } catch (error) {
      setFormError(userError(error.message))
    }
  }

  async function handleClearHistory() {
    try {
      await xhsRequest('/tasks', { method: 'DELETE' })
      setTasks((current) => {
        const remaining = current.filter((item) => item.status === 'running')
        setActiveTaskId(remaining[0]?.id || null)
        return remaining
      })
    } catch (error) {
      setFormError(userError(error.message))
    }
  }

  const activeTask = tasks.find((item) => item.id === activeTaskId) || tasks[0] || null
  const readyRooms = (activeTask?.rooms || []).filter((room) => room.status === 'succeeded' && room.url)
  const previewUrls = readyRooms.map((room) => `${API_BASE}${room.url}`)

  return (
    <section className="workspace yx-workspace">
      <div className="yx-shell">
        <div className="yx-composer-card">
          <div className="yx-composer-head">
            <div className="yx-composer-icon">
              <Icon name="spark" size={18}/>
            </div>
            <div>
              <h2>一键生成 6 空间室内效果图 + 3 篇小红书种草文案</h2>
              <p>输入或点选装修风格，自动统一全屋色温材质，先生成客厅，再参考客厅生成卧室、厨房、卫生间、书房和儿童房 3:4 实拍效果图及设计师 / 工长 / 官方号 3 视角文案。</p>
            </div>
          </div>

          <form className="yx-form" onSubmit={handleFormSubmit}>
            <div className="yx-input-row">
              <input
                type="text"
                maxLength={40}
                value={styleInput}
                onChange={(event) => { setStyleInput(event.target.value); setFormError('') }}
                placeholder="输入想要的装修风格，例如：奶油风、原木风、中古风、法式复古风…"
                disabled={submitting}
              />
              <button
                type="submit"
                className="yx-submit-btn"
                disabled={submitting || !styleInput.trim()}
              >
                {submitting ? '提交中…' : `生成 6 图 + 3 文案 · ${creditCost} 分`}
              </button>
            </div>

            {formError && <p className="yx-error">{formError}</p>}

            <div className="yx-tags-block">
              <span className="yx-tags-label">常用风格快选</span>
              <div className="yx-tags-list">
                {DECORATION_STYLES.map((style) => (
                  <button
                    key={style}
                    type="button"
                    className={`yx-style-tag${styleInput === style ? ' active' : ''}`}
                    onClick={() => { setStyleInput(style); setFormError('') }}
                    disabled={submitting}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>
          </form>
        </div>

        <div className="yx-body-grid">
          <div className="yx-main-column">
            {!user ? (
              <div className="yx-empty-card">
                <Icon name="spark" size={26}/>
                <h3>登录后即可生成全屋图文</h3>
                <p>登录后选择任意装修风格，系统将为你生成 6 空间 3:4 效果图与 3 篇差异化小红书种草文案，并自动保存历史记录。</p>
                <button type="button" className="yx-secondary-btn" onClick={() => onLogin?.()}>立即登录</button>
              </div>
            ) : loadingList ? (
              <div className="yx-empty-card">
                <span className="yx-spinner"/>
                <p>正在加载历史记录…</p>
              </div>
            ) : !activeTask ? (
              <div className="yx-empty-card">
                <Icon name="image" size={28}/>
                <h3>还没有生成记录</h3>
                <p>在上方输入装修风格或点击快捷标签，一次出齐 6 张实拍效果图与 3 篇可直接发布的小红书种草文案。</p>
              </div>
            ) : (
              <>
                <div className="yx-result-card">
                  <div className="yx-result-head">
                    <div className="yx-result-title-group">
                      <span className="yx-style-pill">{activeTask.style}</span>
                      <h3>装修效果图</h3>
                      <span className="yx-meta-time">{formatTime(activeTask.createdAt)}</span>
                      {activeTask.status === 'running' && (
                        <span className="yx-status-badge running">
                          <span className="yx-dot"/>生成中
                        </span>
                      )}
                      {activeTask.status === 'completed' && (
                        <span className="yx-status-badge done">已完成</span>
                      )}
                      {activeTask.status === 'partial' && (
                        <span className="yx-status-badge partial">部分完成 {readyRooms.length}/6</span>
                      )}
                      {activeTask.status === 'failed' && (
                        <span className="yx-status-badge failed">失败</span>
                      )}
                    </div>
                    <div className="yx-result-actions">
                      {readyRooms.length > 0 && (
                        <button
                          type="button"
                          className="yx-ghost-btn"
                          onClick={() => void handleDownloadAll(activeTask)}
                        >
                          <Icon name="download" size={14}/>
                          <span>下载全部 ({readyRooms.length})</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="yx-ghost-btn"
                        disabled={submitting}
                        onClick={() => { setStyleInput(activeTask.style); void submitStyle(activeTask.style) }}
                      >
                        <Icon name="spark" size={14}/>
                        <span>再来一组</span>
                      </button>
                    </div>
                  </div>

                  {activeTask.status === 'running' && (
                    <div className="yx-progress-box">
                      <div className="yx-progress-line">
                        <span className="yx-spinner small"/>
                        <span>{activeTask.statusMessage || '正在生成全屋空间效果图与种草文案…'}</span>
                      </div>
                      <div className="yx-step-pills">
                        {WORKFLOW_STEPS.map((step) => {
                          const done = (activeTask.completedNodes || []).includes(step)
                          return (
                            <span key={step} className={`yx-step-pill${done ? ' done' : ''}`}>
                              {done ? '✓' : '·'} {step}
                            </span>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {activeTask.status === 'partial' && (
                    <div className="yx-partial-note">
                      {activeTask.rooms.filter(room => room.status === 'failed').map(room => room.space).join('、')}未生成
                      {activeTask.refundedCount > 0 && `，已退回 ${activeTask.refundedCount * activeTask.creditCostPerImage} 积分`}。再来一组会重新生成全部 6 张。
                    </div>
                  )}
                  {activeTask.error && (
                    <div className="yx-task-error">{activeTask.error}</div>
                  )}

                  <div className="yx-rooms-grid">
                    {(activeTask.rooms || []).map((room) => {
                      const fullUrl = room.url ? `${API_BASE}${room.url}` : ''
                      const thumbUrl = room.thumbnailUrl ? `${API_BASE}${room.thumbnailUrl}` : fullUrl
                      return (
                        <div key={room.index} className="yx-room-card">
                          <div
                            className={`yx-room-frame${room.status === 'succeeded' ? ' clickable' : ''}`}
                            onClick={() => {
                              if (room.status === 'succeeded' && fullUrl) {
                                setPreview({
                                  url: fullUrl,
                                  urls: previewUrls,
                                  prompt: `${activeTask.style} · ${room.space}`,
                                })
                              }
                            }}
                          >
                            {room.status === 'succeeded' && thumbUrl ? (
                              <>
                                <img src={thumbUrl} alt={`${activeTask.style} ${room.space}`} loading="lazy"/>
                                <div className="yx-room-overlay">
                                  <span className="yx-room-tag">{room.space}</span>
                                  <button
                                    type="button"
                                    className="yx-icon-btn"
                                    title={`下载${room.space}`}
                                    onClick={(event) => {
                                      event.stopPropagation()
                                      void handleDownloadImage(fullUrl, `${activeTask.style}_${room.space}.png`)
                                    }}
                                  >
                                    <Icon name="download" size={14}/>
                                  </button>
                                </div>
                              </>
                            ) : room.status === 'failed' ? (
                              <div className="yx-room-placeholder failed">
                                <span>{room.space}</span>
                                <small>{room.error || '生成失败（已退积分）'}</small>
                              </div>
                            ) : (
                              <div className="yx-room-placeholder">
                                <span className="yx-spinner small"/>
                                <span>{room.space}</span>
                                <small>{room.status === 'running' ? '渲染实拍光影中…' : '排队中…'}</small>
                              </div>
                            )}
                          </div>
                          <div className="yx-room-caption">
                            <span>{room.space}</span>
                            {room.status === 'succeeded' && fullUrl && (
                              <button
                                type="button"
                                className="yx-link-btn"
                                onClick={() => void handleDownloadImage(fullUrl, `${activeTask.style}_${room.space}.png`)}
                              >
                                下载
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="yx-copies-card">
                  <div className="yx-result-head">
                    <div className="yx-result-title-group">
                      <Icon name="book" size={16}/>
                      <h3>小红书种草文案</h3>
                      <span className="yx-meta-time">
                        {activeTask.copies?.length ? `${activeTask.copies.length} 篇` : '撰写中…'}
                      </span>
                    </div>
                  </div>

                  {activeTask.copies?.length > 0 ? (
                    <div className="yx-copies-list">
                      {activeTask.copies.map((copyText, idx) => {
                        const version = COPY_VERSIONS[idx] || { label: `文案 ${idx + 1}`, emoji: '✨', subtitle: '' }
                        const key = `${activeTask.id}-${idx}`
                        const isCopied = copiedKey === key
                        return (
                          <article key={key} className="yx-copy-item">
                            <div className="yx-copy-head">
                              <div className="yx-copy-badge">
                                <span>{version.emoji} {version.label}</span>
                                {version.subtitle && <small>{version.subtitle}</small>}
                              </div>
                              <div className="yx-note-actions">
                              <YanxuanPublish rooms={readyRooms} copy={copyText} base={API_BASE}/>
                              <button
                                type="button"
                                className={`yx-copy-btn${isCopied ? ' copied' : ''}`}
                                onClick={() => void handleCopyText(copyText, key)}
                              >
                                <Icon name={isCopied ? 'check' : 'copy'} size={13}/>
                                <span>{isCopied ? '已复制' : '复制文案'}</span>
                              </button>
                              </div>
                            </div>
                            <div className="yx-copy-body">{copyText}</div>
                          </article>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="yx-copies-loading">
                      <span className="yx-spinner small"/>
                      <span>正在从设计师、工长、官方号 3 个视角撰写差异化小红书种草文案…</span>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {user && tasks.length > 0 && (
            <aside className="yx-history-rail">
              <div className="yx-history-head">
                <h3>历史记录 ({tasks.length})</h3>
                {tasks.some((item) => item.status !== 'running') && (
                  <button type="button" className="yx-clear-btn" onClick={() => void handleClearHistory()}>
                    清空
                  </button>
                )}
              </div>
              <div className="yx-history-list">
                {tasks.map((task) => {
                  const isActive = task.id === activeTask?.id
                  const thumbs = (task.rooms || []).filter((r) => r.status === 'succeeded' && (r.thumbnailUrl || r.url)).slice(0, 6)
                  return (
                    <div
                      key={task.id}
                      role="button"
                      tabIndex={0}
                      className={`yx-history-card${isActive ? ' active' : ''}`}
                      onClick={() => setActiveTaskId(task.id)}
                      onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setActiveTaskId(task.id) }}
                    >
                      <div className="yx-history-card-top">
                        <span className="yx-history-style">{task.style}</span>
                        <div className="yx-history-card-right">
                          <span className={`yx-history-status ${task.status}`}>
                            {task.status === 'partial' ? '部分完成 '+thumbs.length+'/6' : task.status === 'completed' ? '已完成' : task.status === 'running' ? '生成中' : '失败'}
                          </span>
                          {task.status !== 'running' && (
                            <button
                              type="button"
                              className="yx-history-del"
                              title="删除记录"
                              onClick={(event) => void handleDeleteTask(task.id, event)}
                            >
                              ×
                            </button>
                          )}
                        </div>
                      </div>
                      {thumbs.length > 0 ? (
                        <div className="yx-history-thumbs">
                          {thumbs.map((room) => (
                            <img
                              key={room.index}
                              src={`${API_BASE}${room.thumbnailUrl || room.url}`}
                              alt={room.space}
                              loading="lazy"
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="yx-history-empty-thumb">
                          {task.status === 'running' ? '正在渲染 6 空间…' : '暂无成图'}
                        </div>
                      )}
                      <div className="yx-history-time">{formatTime(task.createdAt)}</div>
                    </div>
                  )
                })}
              </div>
            </aside>
          )}
        </div>
      </div>

      {preview && (
        <ImagePreview
          url={preview.url}
          urls={preview.urls}
          prompt={preview.prompt}
          onClose={() => setPreview(null)}
        />
      )}
    </section>
  )
}
