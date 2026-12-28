import { countGeneration } from './api.js'
import { useCallback, useEffect, useRef, useState } from 'react'
import { fileToDataUrl, getAuthToken } from './api.js'
import { Icon } from './icons.jsx'
import ImagePreview from './ImagePreview.jsx'
import { compressImageForUpload, isSupportedImageFile } from './imageUpload.js'
import { userError } from './userErrors.js'
import { formatFestivalDateLabel, getUpcomingFestivals } from '../shared/upcomingFestival.js'
import './pulinRecruitPoster.css'

const API_BASE = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const WORKFLOW_STEPS = ['解析城市与岗位信息', '策划 3 套城市特色主视觉', '生成海报主画面', '拼接招聘长图（Logo/标题/岗位/二维码）']

async function recruitRequest(pathname, options = {}) {
  const token = getAuthToken()
  const response = await fetch(`${API_BASE}/api/pulin-recruit${pathname}`, {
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

export default function PulinRecruitPoster({ user, onLogin, onUserUpdate }) {
  const upcomingFestivals = getUpcomingFestivals(Date.now(), 4)
  const [styleMode, setStyleMode] = useState('city') // 'city' | 'festival'
  const [festivalName, setFestivalName] = useState(() => upcomingFestivals[0]?.name || '元旦')
  const [city, setCity] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [address, setAddress] = useState('')
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [qrFileName, setQrFileName] = useState('')
  const [draggingQr, setDraggingQr] = useState(false)
  const [tasks, setTasks] = useState([])
  const [creditCost, setCreditCost] = useState(3)
  const [loadingList, setLoadingList] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [duplicateConfirm, setDuplicateConfirm] = useState(false)
  const [preview, setPreview] = useState(null)
  const fileInputRef = useRef(null)

  const loadTasks = useCallback(async () => {
    if (!user) {
      setTasks([])
      setLoadingList(false)
      return
    }
    try {
      const data = await recruitRequest('/tasks')
      setTasks(Array.isArray(data.tasks) ? data.tasks : [])
      if (Number.isFinite(data.creditCost)) setCreditCost(data.creditCost)
    } catch (error) {
      setFormError(userError(error.message))
    } finally {
      setLoadingList(false)
    }
  }, [user])

  useEffect(() => {
    setLoadingList(true)
    void loadTasks()
  }, [loadTasks])

  const hasRunningTask = tasks.some((item) => item.status === 'running')

  useEffect(() => {
    if (!user || !hasRunningTask) return undefined
    const timer = window.setTimeout(() => {
      void loadTasks()
    }, 2500)
    return () => window.clearTimeout(timer)
  }, [user, hasRunningTask, loadTasks, tasks])

  async function acceptQrFile(file) {
    if (!file) return
    if (!isSupportedImageFile(file)) {
      setFormError('请上传 PNG、JPG 或 WebP 格式的二维码图片')
      return
    }
    try {
      const prepared = await compressImageForUpload(file)
      const dataUrl = await fileToDataUrl(prepared)
      setQrDataUrl(dataUrl)
      setQrFileName(file.name || '二维码图片')
      setFormError('')
    } catch (error) {
      setFormError(userError(error.message) || '二维码读取失败，请重新选择')
    }
  }

  async function submitTask(payload) {
    countGeneration('recruit')
    if (!user) {
      onLogin?.()
      return
    }
    setSubmitting(true)
    setFormError('')
    try {
      const result = await recruitRequest('/tasks', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (result.user) onUserUpdate?.(result.user)
      if (result.task) {
        setTasks((current) => [result.task, ...current.filter((item) => item.id !== result.task.id)])
      }
      setDuplicateConfirm(false)
    } catch (error) {
      setFormError(userError(error.message))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSubmit(event) {
    event?.preventDefault()
    if (!user) {
      onLogin?.()
      return
    }
    const trimmedCity = city.trim()
    const trimmedFestival = festivalName.trim() || upcomingFestivals[0]?.name || '元旦'
    const trimmedPhone = phoneNumber.trim()
    const trimmedAddress = address.trim()
    if ((styleMode === 'city' && !trimmedCity) || !trimmedPhone || !trimmedAddress || !qrDataUrl) {
      setFormError(styleMode === 'city'
        ? '请完整填写城市、联系方式、工作地址，并上传招聘二维码'
        : '请完整填写联系方式、工作地址，并上传招聘二维码')
      return
    }
    const sameActive = tasks.some(
      (item) =>
        item.status === 'running' &&
        (item.styleMode || 'city') === styleMode &&
        (styleMode === 'festival' ? item.festivalName === trimmedFestival : item.city === trimmedCity) &&
        item.phoneNumber === trimmedPhone &&
        item.address === trimmedAddress,
    )
    if (sameActive && !duplicateConfirm) {
      setDuplicateConfirm(true)
      return
    }
    await submitTask({
      styleMode,
      ...(styleMode === 'festival' ? { festivalName: trimmedFestival } : {}),
      city: trimmedCity,
      phoneNumber: trimmedPhone,
      address: trimmedAddress,
      qrImage: qrDataUrl,
    })
  }

  async function handleRerun(task) {
    if (!task) return
    await submitTask({
      styleMode: task.styleMode || 'city',
      ...(task.styleMode === 'festival' && task.festivalName ? { festivalName: task.festivalName } : {}),
      city: task.city || '',
      phoneNumber: task.phoneNumber,
      address: task.address,
      qrImage: task.qrUrl || qrDataUrl,
    })
  }

  async function handleDelete(taskId) {
    try {
      await recruitRequest(`/tasks/${encodeURIComponent(taskId)}`, { method: 'DELETE' })
      setTasks((current) => current.filter((item) => item.id !== taskId))
    } catch (error) {
      setFormError(userError(error.message))
    }
  }

  async function handleClearHistory() {
    try {
      await recruitRequest('/tasks', { method: 'DELETE' })
      setTasks((current) => current.filter((item) => item.status === 'running'))
    } catch (error) {
      setFormError(userError(error.message))
    }
  }

  async function downloadPoster(url, filename) {
    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error('下载失败')
      const blobUrl = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500)
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }

  const runningTasks = tasks.filter((item) => item.status === 'running')
  const completedTasks = tasks.filter((item) => item.status === 'completed' && item.posters?.some((p) => p.url))
  const failedTasks = tasks.filter((item) => item.status === 'failed' || (item.status !== 'running' && !item.posters?.some((p) => p.url)))
  const canSubmit = Boolean(((styleMode === 'festival' && festivalName.trim()) || city.trim()) && phoneNumber.trim() && address.trim() && qrDataUrl && !submitting)
  const taskLabel = (task) => task.styleMode === 'festival' ? (task.festivalName || '节日节气') : task.city

  return (
    <section className="recruit-workspace">
      <div className="recruit-layout">
        <form className="recruit-form-card" onSubmit={handleSubmit}>
          <div className="recruit-card-head">
            <span className="recruit-badge-icon"><Icon name="spark" size={18}/></span>
            <div>
              <h2>填写招聘信息</h2>
              <p>自动结合城市地标、小杰 IP、官方朴邻 Logo 与可扫二维码，一次生成 3 套竖版招聘海报。</p>
            </div>
          </div>

          <div className="recruit-field">
            <span>主图风格 <em>*</em></span>
            <div className="recruit-style-tabs" role="tablist" aria-label="主图风格">
              <button
                type="button"
                role="tab"
                aria-selected={styleMode === 'city'}
                className={styleMode === 'city' ? 'active' : ''}
                onClick={() => { setStyleMode('city'); setDuplicateConfirm(false); setFormError('') }}
              >
                城市特色
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={styleMode === 'festival'}
                className={styleMode === 'festival' ? 'active' : ''}
                onClick={() => {
                  setStyleMode('festival')
                  if (!festivalName.trim() && upcomingFestivals[0]) setFestivalName(upcomingFestivals[0].name)
                  setDuplicateConfirm(false)
                  setFormError('')
                }}
              >
                节日节气
              </button>
            </div>
          </div>

          {styleMode === 'city' ? (
            <label className="recruit-field">
              <span>城市 <em>*</em></span>
              <input
                type="text"
                maxLength={40}
                placeholder="如：上海、成都、广州、武汉"
                value={city}
                onChange={(event) => { setCity(event.target.value); setDuplicateConfirm(false) }}
              />
            </label>
          ) : (
            <div className="recruit-field">
              <span>节日 / 节气 <em>*</em></span>
              <div className="recruit-festival-chips">
                {upcomingFestivals.map((ev) => (
                  <button
                    type="button"
                    key={ev.name}
                    className={`recruit-festival-chip${festivalName === ev.name ? ' active' : ''}`}
                    onClick={() => { setFestivalName(ev.name); setDuplicateConfirm(false) }}
                    title={formatFestivalDateLabel(ev.date, ev.daysAway)}
                  >
                    <b>{ev.name}</b>
                    <small>{formatFestivalDateLabel(ev.date, ev.daysAway)}</small>
                  </button>
                ))}
              </div>
              <input
                type="text"
                maxLength={24}
                placeholder="也可手动输入其他节日或节气"
                value={festivalName}
                onChange={(event) => { setFestivalName(event.target.value); setDuplicateConfirm(false) }}
              />
            </div>
          )}

          <label className="recruit-field">
            <span>联系方式 <em>*</em></span>
            <input
              type="text"
              maxLength={40}
              placeholder="请输入联系电话或联系人（如：138-0000-0000 张经理）"
              value={phoneNumber}
              onChange={(event) => { setPhoneNumber(event.target.value); setDuplicateConfirm(false) }}
            />
          </label>

          <label className="recruit-field">
            <span>工作地址 <em>*</em></span>
            <input
              type="text"
              maxLength={120}
              placeholder="请输入详细门店或工作地址"
              value={address}
              onChange={(event) => { setAddress(event.target.value); setDuplicateConfirm(false) }}
            />
          </label>

          <div className="recruit-field">
            <span>招聘二维码 <em>*</em></span>
            <div
              className={`recruit-qr-drop ${draggingQr ? 'is-dragging' : ''} ${qrDataUrl ? 'has-preview' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); fileInputRef.current?.click() } }}
              onDragOver={(event) => { event.preventDefault(); setDraggingQr(true) }}
              onDragLeave={() => setDraggingQr(false)}
              onDrop={(event) => {
                event.preventDefault()
                setDraggingQr(false)
                void acceptQrFile(event.dataTransfer.files?.[0])
              }}
            >
              {qrDataUrl ? (
                <div className="recruit-qr-preview">
                  <img src={qrDataUrl} alt="招聘二维码预览"/>
                  <div>
                    <b>{qrFileName || '已上传二维码'}</b>
                    <small>原图精准合成，保证清晰可扫 · 点击更换</small>
                  </div>
                </div>
              ) : (
                <div className="recruit-qr-empty">
                  <span className="recruit-qr-plus"><Icon name="plus" size={18}/></span>
                  <b>点击上传或拖拽二维码图片</b>
                  <small>支持 PNG、JPG、WebP 格式</small>
                </div>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={(event) => {
                  void acceptQrFile(event.target.files?.[0])
                  event.target.value = ''
                }}
              />
            </div>
          </div>

          {duplicateConfirm && (
            <div className="recruit-confirm-box" role="alert">
              <p>已有相同城市和地址的招聘海报任务正在生成，再次提交会额外消耗 {creditCost} 积分。</p>
              <div className="recruit-confirm-actions">
                <button type="submit" className="recruit-primary-sm" disabled={submitting}>确认继续生成</button>
                <button type="button" className="recruit-ghost-sm" onClick={() => setDuplicateConfirm(false)}>取消</button>
              </div>
            </div>
          )}

          {formError && <p className="recruit-error" role="alert">{formError}</p>}

          {!user ? (
            <button type="button" className="recruit-submit" onClick={onLogin}>登录后生成招聘海报</button>
          ) : (
            <button type="submit" className="recruit-submit" disabled={!canSubmit}>
              {submitting ? '正在提交工作流…' : `生成 3 张招聘海报 · 消耗 ${creditCost} 分`}
            </button>
          )}
          <p className="recruit-footnote">系统自动叠加朴邻官方 Logo 与真实可扫二维码；若单张生成失败将自动退回对应积分。</p>
        </form>

        <div className="recruit-results-col">
          {loadingList ? (
            <div className="recruit-empty-card"><p>正在读取招聘海报记录…</p></div>
          ) : tasks.length === 0 ? (
            <div className="recruit-empty-card">
              <div className="recruit-empty-orb"><Icon name="image" size={28}/></div>
              <h3>招聘海报将在这里展示</h3>
              <p>填写左侧城市、电话、地址并上传二维码后，系统会自动执行「城市策划 → 并行生图 → Logo与二维码精准合成」工作流，约 1–2 分钟即可产出 3 套竖版招聘海报。</p>
            </div>
          ) : (
            <>
              {runningTasks.map((task) => (
                <article className="recruit-task-card is-running" key={task.id}>
                  <header className="recruit-task-head">
                    <div className="recruit-task-meta">
                      <span className="recruit-spinner" aria-hidden="true"/>
                      <div>
                        <h3>{taskLabel(task)} · {task.phoneNumber}</h3>
                        <p>{task.address}</p>
                      </div>
                    </div>
                    <time>{new Date(task.createdAt).toLocaleString('zh-CN')}</time>
                  </header>

                  <div className="recruit-progress-box">
                    <p className="recruit-status-line">{task.statusMessage || '正在执行招聘海报工作流…'}</p>
                    <div className="recruit-node-pills">
                      {WORKFLOW_STEPS.map((step) => {
                        const done = (task.completedNodes || []).includes(step)
                        return <span key={step} className={done ? 'done' : ''}>{done ? '✓ ' : ''}{step}</span>
                      })}
                    </div>
                  </div>

                  <div className="recruit-poster-grid">
                    {(task.posters || []).map((poster) => (
                      <div className="recruit-poster-item" key={poster.index}>
                        {poster.url ? (
                          <button
                            type="button"
                            className="recruit-poster-frame"
                            onClick={() => setPreview({
                              url: poster.url,
                              urls: task.posters.filter((p) => p.url).map((p) => p.url),
                              prompt: `${task.city} 朴邻招聘海报 · ${poster.title}`,
                            })}
                          >
                            <img src={poster.thumbnailUrl || poster.url} alt={`${task.city} 招聘海报 ${poster.index + 1}`}/>
                          </button>
                        ) : (
                          <div className="recruit-poster-skeleton">
                            <span>{poster.status === 'failed' ? '生成失败' : '生成中…'}</span>
                            <small>{poster.title}</small>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </article>
              ))}

              {completedTasks.map((task) => {
                const readyPosters = (task.posters || []).filter((p) => p.url)
                const readyUrls = readyPosters.map((p) => p.url)
                return (
                  <article className="recruit-task-card" key={task.id}>
                    <header className="recruit-task-head">
                      <div className="recruit-task-meta">
                        <span className="recruit-badge-icon small"><Icon name="image" size={15}/></span>
                        <div>
                          <h3>{taskLabel(task)} · {task.phoneNumber}</h3>
                          <p>{task.address}</p>
                        </div>
                      </div>
                      <div className="recruit-task-actions">
                        <time>{new Date(task.createdAt).toLocaleString('zh-CN')}</time>
                        <button type="button" className="recruit-ghost-sm" disabled={submitting} onClick={() => void handleRerun(task)}>重新生成</button>
                        <button type="button" className="recruit-icon-btn" aria-label="删除记录" title="删除记录" onClick={() => void handleDelete(task.id)}><Icon name="x" size={14}/></button>
                      </div>
                    </header>

                    <div className="recruit-poster-grid">
                      {(task.posters || []).map((poster) => (
                        <div className="recruit-poster-item" key={poster.index}>
                          {poster.url ? (
                            <>
                              <button
                                type="button"
                                className="recruit-poster-frame"
                                onClick={() => setPreview({
                                  url: poster.url,
                                  urls: readyUrls,
                                  prompt: `${task.city} 朴邻招聘海报 · ${poster.title}`,
                                })}
                              >
                                <img src={poster.thumbnailUrl || poster.url} alt={`${task.city} 朴邻招聘海报 ${poster.index + 1}`} loading="lazy"/>
                                <span className="recruit-poster-zoom">查看大图</span>
                              </button>
                              <div className="recruit-poster-caption">
                                <small>{poster.title}</small>
                                <button
                                  type="button"
                                  className="recruit-download-btn"
                                  onClick={() => void downloadPoster(poster.url, `朴邻招聘海报-${task.city}-${poster.index + 1}.png`)}
                                >
                                  <Icon name="download" size={13}/>
                                  <span>下载海报 {poster.index + 1}</span>
                                </button>
                              </div>
                            </>
                          ) : (
                            <div className="recruit-poster-skeleton is-failed">
                              <span>未生成成功</span>
                              <small>{poster.error || '积分已退回'}</small>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </article>
                )
              })}

              {failedTasks.length > 0 && (
                <section className="recruit-history-card">
                  <header className="recruit-history-head">
                    <h3>异常记录</h3>
                    <button type="button" className="recruit-ghost-sm" onClick={() => void handleClearHistory()}>清空记录</button>
                  </header>
                  <div className="recruit-history-list">
                    {failedTasks.map((task) => (
                      <div className="recruit-history-row" key={task.id}>
                        <div>
                          <b>{task.city} · {task.phoneNumber} · {task.address}</b>
                          <small>{new Date(task.createdAt).toLocaleString('zh-CN')}</small>
                          {task.error && <p className="recruit-error-inline">{task.error}</p>}
                        </div>
                        <div className="recruit-task-actions">
                          <button type="button" className="recruit-ghost-sm" disabled={submitting} onClick={() => void handleRerun(task)}>重试</button>
                          <button type="button" className="recruit-icon-btn" aria-label="删除" onClick={() => void handleDelete(task.id)}><Icon name="x" size={14}/></button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>

      {preview && <ImagePreview url={preview.url} urls={preview.urls} prompt={preview.prompt} onClose={() => setPreview(null)}/>}
    </section>
  )
}
