import { useCallback, useEffect, useRef, useState } from 'react'
import { fileToDataUrl, getAuthToken } from './api.js'
import { compressImageForUpload, isSupportedImageFile } from './imageUpload.js'
import { userError } from './userErrors.js'
import './wechatHongbaoStudio.css'

const API_BASE = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const assetUrl = (url) => (!url || /^https?:\/\//i.test(url) ? url : `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`)

const IDEA_CHIPS = [
  { label: '小猫打翻银河', prompt: '我家小猫打翻了牛奶杯，杯子里洒出来的是一条璀璨银河，软萌手绘插画风，上部留出干净深蓝夜空衬文字。' },
  { label: '奶油小狗蛋糕', prompt: '一座草莓奶油蛋糕，最上面是带绿叶的鲜草莓，奶油夹层里藏着一只白绒绒的小狗探出鼻尖和前爪，温暖治愈插画。' },
  { label: '橘猫扭蛋机', prompt: '一只圆滚滚的橘猫扭蛋机，顶部有两只立体猫耳，透明球仓里装满发光小星和毛线球，底部机脚稳固，可爱3D玩具质感。' },
  { label: '水豚顶福袋', prompt: '一只闭眼淡定泡温泉的水豚顶着小橘子，周围飘着热气和水波纹，柔和国风手绘插画。' },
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
    <section className="hb-studio">
      <form className="hb-panel" onSubmit={handleSubmit}>
        <div className="hb-head">
          <h2>微信异形红包制作</h2>
          <p>接入原版 <code>Return7-T/wechat-hongbao</code> 切图与试装脚本：自动生成异形透明母图，按微信 2026-11-30 坐标拆出三件套、实时预览并打包 ZIP。</p>
        </div>

        <div>
          <label className="hb-label" htmlFor="hb-prompt">红包创意描述</label>
          <textarea
            id="hb-prompt"
            className="hb-textarea"
            maxLength={1000}
            value={prompt}
            onChange={(e) => { setPrompt(e.target.value); setError('') }}
            placeholder="例如：我家布偶猫趴在棉花云朵上钓鱼，鱼线垂到红包下方，上部留干净夜空…"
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
          <span className="hb-label">参考图（可选，保持宠物/人物/IP 形象）</span>
          <div className="hb-upload-row">
            <button type="button" className="hb-upload-btn" onClick={() => fileRef.current?.click()}>
              {refDataUrl ? '更换参考图' : '+ 上传参考图'}
            </button>
            {refDataUrl && (
              <>
                <img className="hb-ref-thumb" src={refDataUrl} alt={refName || '参考图'} />
                <button type="button" className="hb-btn" onClick={() => { setRefDataUrl(''); setRefName('') }}>移除</button>
              </>
            )}
            <input ref={fileRef} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = '' }} />
          </div>
        </div>

        {error && <p className="hb-error" role="alert">{error}</p>}

        <button type="submit" className="hb-submit" disabled={submitting || !prompt.trim()}>
          {submitting ? '正在提交…' : `生成异形红包三件套 · ${creditCost} 分`}
        </button>

        <p className="hb-note">生成产物包含：<code>封面图.jpg</code>（957×1278）、<code>封面挂件.png</code>（1053×1746）、<code>气泡挂件.png</code>（480×384）、交互式试装预览与上传 ZIP。</p>
      </form>

      <div className="hb-results">
        {loading ? (
          <div className="hb-empty">正在加载历史记录…</div>
        ) : tasks.length === 0 ? (
          <div className="hb-empty">左侧输入创意并提交，这里会展示原版交互式微信红包试装预览（支持切换「隐藏挂件 / 长提示 / 隐藏界面」），并可一键下载完整上传包。</div>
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
                    <button type="button" className="hb-btn-primary" onClick={() => void handleDownloadZip(task)}>下载 ZIP 上传包</button>
                  )}
                  {task.status === 'completed' && task.previewUrl && (
                    <a className="hb-btn" href={assetUrl(task.previewUrl)} target="_blank" rel="noreferrer">独立打开预览</a>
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
                    <iframe className="hb-iframe" title={`微信异形红包预览-${task.id}`} src={assetUrl(task.previewUrl)} />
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
                    <a className="hb-layer" href={assetUrl(task.bubbleUrl)} download={`气泡挂件-${task.id.slice(0, 6)}.png`}>
                      <img src={assetUrl(task.bubbleUrl)} alt="气泡挂件" />
                      <span>气泡挂件.png (480×384)</span>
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
  )
}
