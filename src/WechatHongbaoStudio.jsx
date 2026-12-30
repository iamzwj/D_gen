import { useCallback, useEffect, useRef, useState } from 'react'
import { countGeneration, fileToDataUrl, getAuthToken } from './api.js'
import { Icon } from './icons.jsx'
import { compressImageForUpload, isSupportedImageFile } from './imageUpload.js'
import { userError } from './userErrors.js'
import './wechatHongbaoStudio.css'

const API_BASE = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const assetUrl = (url) => (!url || /^https?:\/\//i.test(url) ? url : `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`)

const IDEA_CHIPS = [
  { label: '醒狮拜年', prompt: '可爱的红金国潮醒狮造型，主角戴着毛绒绒的迷你狮头探身拜年，狮耳与飘带自然越过顶边，上方留干净深红暗调背景衬文字，精致3D盲盒质感。' },
  { label: '提灯逛庙会', prompt: '纸雕感新春小戏楼微缩场景，弯月与飞檐在上方，主角举着一盏发光的红金鱼灯向前奔跑，脚下是红色木台与云纹，暖光氛围感插画。' },
  { label: '雪夜饺子摊', prompt: '冬夜温馨的新年饺子小摊，热气从蒸笼袅袅升起越过顶边，主角围着红围巾端着热腾腾的饺子碗微笑，屋檐挂着两盏小灯笼，温暖治愈绘本风。' },
  { label: '烟花贺岁窗', prompt: '一扇镂空雕花红木窗外绽放金色新年烟花，主角趴在窗台上回头微笑挥手，窗棂挂着中国结与红梅枝越出边缘，电影感柔光插画。' },
  { label: '春联送福', prompt: '喜庆冬日庭院门口，主角双手捧着一副竖版红底金字春联微笑拜年，身旁有红灯笼与缀满白雪的红梅枝自然越出边缘，精致3D手办质感。' },
  { label: '抱橘迎财', prompt: '主角戴着红色针织小围巾抱起一颗圆滚滚的大吉橘子，周围飘散金色星光与小烟花，温暖红金节日氛围，细腻3D插画。' },
]

async function hbRequest(pathname, options = {}) {
  const token = getAuthToken()
  const res = await fetch(`${API_BASE}/api/wechat-hongbao${pathname}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error || `请求失败（HTTP ${res.status}）`)
  return data
}

export default function WechatHongbaoStudio({ user, onLogin, onUserUpdate }) {
  const [prompt, setPrompt] = useState('')
  const [refDataUrl, setRefDataUrl] = useState('')
  const [refName, setRefName] = useState('')
  const [draggingRef, setDraggingRef] = useState(false)
  const [tasks, setTasks] = useState([])
  const [creditCost, setCreditCost] = useState(2)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef(null)

  const userId = user?.id
  const loadTasks = useCallback(async () => {
    if (!userId) {
      setTasks([])
      setLoading(false)
      return
    }
    try {
      const data = await hbRequest('/tasks')
      setTasks(Array.isArray(data.tasks) ? data.tasks : [])
      if (Number.isFinite(data.creditCost)) setCreditCost(data.creditCost)
    } catch (err) {
      setError(userError(err.message))
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    setLoading(true)
    void loadTasks()
  }, [loadTasks])

  const hasRunning = tasks.some((t) => t.status === 'running')
  useEffect(() => {
    if (!userId || !hasRunning) return undefined
    const timer = window.setTimeout(() => void loadTasks(), 2500)
    return () => window.clearTimeout(timer)
  }, [userId, hasRunning, loadTasks, tasks])

  async function handleFile(file) {
    if (!file) return
    if (!isSupportedImageFile(file)) {
      setError('请上传 PNG、JPG 或 WebP 格式的参考图')
      return
    }
    try {
      const prepared = await compressImageForUpload(file)
      setRefDataUrl(await fileToDataUrl(prepared))
      setRefName(file.name || '参考图')
      setError('')
    } catch (err) {
      setError(userError(err.message) || '图片读取失败')
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    countGeneration('wechatHongbao')
    if (!user) {
      onLogin?.()
      return
    }
    if (!prompt.trim()) {
      setError('请先描述你想做的微信异形红包创意')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const result = await hbRequest('/tasks', {
        method: 'POST',
        body: JSON.stringify({ prompt: prompt.trim(), referenceImage: refDataUrl }),
      })
      if (result.user) onUserUpdate?.(result.user)
      if (result.task) {
        setTasks((cur) => [result.task, ...cur.filter((t) => t.id !== result.task.id)])
      }
    } catch (err) {
      setError(userError(err.message))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDownloadZip(task) {
    try {
      const token = getAuthToken()
      const res = await fetch(assetUrl(task.zipUrl), {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) throw new Error(`下载失败（HTTP ${res.status}）`)
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `微信异形红包-${task.id.slice(0, 8)}.zip`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(userError(err.message))
    }
  }

  async function handleDelete(id) {
    try {
      await hbRequest(`/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' })
      setTasks((cur) => cur.filter((t) => t.id !== id))
    } catch (err) {
      setError(userError(err.message))
    }
  }

  return (
    <div className="hb-workspace">
      <section className="hb-studio">
      <form className="hb-panel" onSubmit={handleSubmit}>
        <div>
          <label className="hb-label" htmlFor="hb-prompt">创意描述</label>
          <textarea
            id="hb-prompt"
            className="hb-textarea"
            maxLength={1000}
            value={prompt}
            onChange={(e) => { setPrompt(e.target.value); setError('') }}
            placeholder="描述你想做的异形红包画面…"
            disabled={submitting}
          />
        </div>

        <div className="hb-ideas" aria-label="灵感示例">
          {IDEA_CHIPS.map((chip) => (
            <button key={chip.label} type="button" className="hb-chip" onClick={() => setPrompt(chip.prompt)}>
              {chip.label}
            </button>
          ))}
        </div>

        <div>
          <span className="hb-label">参考图（可选）</span>
          <div
            className={`hb-ref-drop ${draggingRef ? 'is-dragging' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => fileRef.current?.click()}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileRef.current?.click() } }}
            onDragOver={(e) => { e.preventDefault(); setDraggingRef(true) }}
            onDragLeave={() => setDraggingRef(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDraggingRef(false)
              void handleFile(e.dataTransfer.files?.[0])
            }}
          >
            {refDataUrl ? (
              <div className="hb-ref-preview">
                <img src={refDataUrl} alt={refName || '参考图'} />
                <div>
                  <b>{refName || '已上传参考图'}</b>
                  <small>点击更换</small>
                </div>
                <button
                  type="button"
                  className="hb-btn"
                  onClick={(e) => { e.stopPropagation(); setRefDataUrl(''); setRefName('') }}
                >移除</button>
              </div>
            ) : (
              <div className="hb-ref-empty">
                <span className="hb-ref-plus"><Icon name="plus" size={18}/></span>
                <b>点击上传或拖拽参考图</b>
                <small>支持 PNG、JPG、WebP</small>
              </div>
            )}
            <input ref={fileRef} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = '' }} />
          </div>
        </div>

        {error && <p className="hb-error" role="alert">{error}</p>}

        <button type="submit" className="hb-submit" disabled={submitting || !prompt.trim()}>
          {submitting ? '提交中…' : `生成 · ${creditCost} 分`}
        </button>

        <ol className="hb-steps">
          <li>下载 ZIP 并解压</li>
          <li>登录 <a href="https://cover.weixin.qq.com/" target="_blank" rel="noreferrer">微信红包封面平台</a> 新建封面</li>
          <li>上传 <code>封面图.jpg</code> 和 <code>封面挂件.png</code>（气泡挂件留空，拖动背景取景）</li>
          <li>手机预览无遮挡后提交审核</li>
        </ol>
      </form>

      <div className="hb-results">
        {loading ? (
          <div className="hb-empty">加载中…</div>
        ) : tasks.length === 0 ? (
          <div className="hb-empty">输入创意后在此预览并下载</div>
        ) : (
          tasks.map((task) => (
            <article className="hb-card" key={task.id}>
              <header className="hb-card-head">
                <div>
                  <h3 className="hb-card-title">{task.prompt}</h3>
                  <p className="hb-card-meta">
                    {new Date(task.createdAt).toLocaleString('zh-CN')}
                    {task.status === 'running' && task.statusMessage ? ` · ${task.statusMessage}` : ''}
                    {task.status === 'failed' && task.error ? ` · ${task.error}` : ''}
                  </p>
                </div>
                <div className="hb-actions">
                  {task.status === 'completed' && task.zipUrl && (
                    <button type="button" className="hb-btn-primary" onClick={() => void handleDownloadZip(task)}>下载 ZIP</button>
                  )}
                  {task.status !== 'running' && (
                    <button type="button" className="hb-btn" onClick={() => void handleDelete(task.id)}>删除</button>
                  )}
                </div>
              </header>

              {task.status === 'running' && (
                <div className="hb-running">{task.statusMessage || '正在生成异形红包…'}</div>
              )}

              {task.status === 'completed' && (
                <>
                  <div className="hb-iframe-wrap">
                    <iframe
                      className="hb-iframe"
                      scrolling="no"
                      title={`微信异形红包预览-${task.id}`}
                      src={assetUrl(task.previewUrl)}
                      onLoad={(event) => {
                        const frame = event.currentTarget
                        try {
                          const doc = frame.contentDocument
                          if (doc?.documentElement) {
                            frame.style.height = `${Math.max(480, doc.documentElement.scrollHeight)}px`
                          }
                        } catch { /* keep CSS fallback height */ }
                      }}
                    />
                  </div>
                  <div className="hb-layers">
                    <a className="hb-layer" href={assetUrl(task.coverUrl)} download={`封面图-${task.id.slice(0, 6)}.jpg`}>
                      <img src={assetUrl(task.coverUrl)} alt="封面图" />
                      <span>封面图.jpg (957×1278)</span>
                    </a>
                    <a className="hb-layer" href={assetUrl(task.pendantUrl)} download={`封面挂件-${task.id.slice(0, 6)}.png`}>
                      <img src={assetUrl(task.pendantUrl)} alt="封面挂件" />
                      <span>封面挂件.png (1053×1746)</span>
                    </a>
                    <a className="hb-layer" href={assetUrl(task.masterUrl)} download={`透明母图-${task.id.slice(0, 6)}.png`}>
                      <img src={assetUrl(task.masterUrl)} alt="透明母图" />
                      <span>透明母图.png</span>
                    </a>
                  </div>
                </>
              )}
            </article>
          ))
        )}
      </div>
      </section>
    </div>
  )
}
