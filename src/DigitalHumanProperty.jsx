import { useEffect, useMemo, useRef, useState } from 'react'
import { getAuthToken } from './api.js'
import { Icon } from './icons.jsx'
import { userError } from './userErrors.js'
import {
  DIGITAL_HUMAN_SPEECH_CREDITS,
  digitalHumanVideoCreditCost,
} from '../shared/modelCredits.js'

const API_BASE = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const apiUrl = (p) => `${API_BASE}${p}`

function estSeconds(text, speed = 1) {
  const clean = String(text || '').trim()
  if (!clean) return 0
  return Math.max(2, Math.ceil(Array.from(clean.replace(/\s+/g, '')).length / (4.1 * (Number(speed) || 1))))
}

function fmtSec(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0))
  const m = Math.floor(s / 60)
  return m > 0 ? `${m}分${String(s % 60).padStart(2, '0')}秒` : `${s}秒`
}

export default function DigitalHumanProperty({ avatars, selectedAvatarId, onSelectAvatar, onUserUpdate }) {
  const readyAvatars = useMemo(() => avatars.filter((a) => a.status === 'ready'), [avatars])
  const selectedAvatar = readyAvatars.find((a) => a.id === selectedAvatarId) || readyAvatars[0] || null

  const [houseInfo, setHouseInfo] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [source, setSource] = useState(null) // { sourceVideoId, sourceVideoUrl, durationSeconds, detectedSpaces }
  const [introScript, setIntroScript] = useState('')
  const [bodyScript, setBodyScript] = useState('')
  const [outroScript, setOutroScript] = useState('')
  const [aspect, setAspect] = useState('16:9')
  const [keepAmbient, setKeepAmbient] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [tasks, setTasks] = useState([])
  const fileRef = useRef(null)

  async function loadTasks() {
    try {
      const res = await fetch(apiUrl('/api/digital-human/property/tasks'), {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
        cache: 'no-store',
      })
      if (!res.ok) return
      const data = await res.json()
      setTasks(data.tasks || [])
    } catch { /* ignore */ }
  }

  useEffect(() => {
    void loadTasks()
  }, [])

  const hasActive = tasks.some((t) => t.status === 'PENDING' || t.status === 'RUNNING')
  useEffect(() => {
    if (!hasActive) return undefined
    const timer = window.setTimeout(() => void loadTasks(), 5000)
    return () => window.clearTimeout(timer)
  }, [hasActive, tasks])

  async function handleUploadVideo(file) {
    if (!file) return
    if (file.size > 200 * 1024 * 1024) {
      setError('房源视频超过 200MB 上限，请裁剪后上传')
      return
    }
    setAnalyzing(true)
    setError('')
    try {
      const res = await fetch(apiUrl(`/api/digital-human/property/analyze?houseInfo=${encodeURIComponent(houseInfo.trim())}`), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${getAuthToken()}`,
          'Content-Type': file.type || 'video/mp4',
        },
        body: file,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || `分析失败（HTTP ${res.status}）`)
      setSource(data)
      setIntroScript(data.introScript || '')
      setBodyScript(data.bodyScript || '')
      setOutroScript(data.outroScript || '')
    } catch (err) {
      setError(userError(err.message) || err.message || '视频分析失败')
    } finally {
      setAnalyzing(false)
    }
  }

  const introSec = estSeconds(introScript, 1)
  const outroSec = estSeconds(outroScript, 1)
  const estCost = introSec > 0 && outroSec > 0
    ? digitalHumanVideoCreditCost(introSec) + digitalHumanVideoCreditCost(outroSec) + DIGITAL_HUMAN_SPEECH_CREDITS * 3
    : 0

  async function handleRender() {
    if (!selectedAvatar || !source?.sourceVideoId || submitting) return
    if (!introScript.trim() || !bodyScript.trim() || !outroScript.trim()) {
      setError('开场白、房源解说和结尾引导均不能为空')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const res = await fetch(apiUrl('/api/digital-human/property/render'), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${getAuthToken()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          avatarId: selectedAvatar.id,
          sourceVideoId: source.sourceVideoId,
          introScript: introScript.trim(),
          bodyScript: bodyScript.trim(),
          outroScript: outroScript.trim(),
          aspect,
          keepAmbient,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || `提交失败（HTTP ${res.status}）`)
      if (data.user && onUserUpdate) onUserUpdate(data.user)
      if (data.task) setTasks((cur) => [data.task, ...cur])
    } catch (err) {
      setError(userError(err.message) || err.message || '提交失败')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('确定删除这条合成记录吗？')) return
    try {
      const res = await fetch(apiUrl(`/api/digital-human/property/tasks/${encodeURIComponent(id)}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(data?.error || '删除失败，请稍后重试')
        return
      }
      setTasks((cur) => cur.filter((t) => t.id !== id))
    } catch (err) {
      setError(userError(err.message) || '删除失败，请稍后重试')
    }
  }

  return (
    <div className="dh-grid">
      <div className="dh-card">
        <div className="dh-card-head">
          <div>
            <h2>房源口播成片</h2>
            <p>数字人开场 + 实拍房源画外解说 + 数字人收尾，仅渲染片头片尾，大幅节省积分</p>
          </div>
        </div>

        <div className="dh-field" style={{ marginTop: 14 }}>
          <span className="dh-field-label"><span>1. 选择数字人（全片统一声音）</span></span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {readyAvatars.map((a) => (
              <button
                key={a.id}
                type="button"
                className={`dh-ghost-btn is-compact${selectedAvatar?.id === a.id ? ' active' : ''}`}
                style={selectedAvatar?.id === a.id ? { borderColor: 'var(--accent)', background: 'rgb(var(--theme-blue-rgb) / .16)' } : undefined}
                onClick={() => onSelectAvatar?.(a.id)}
              >
                {a.name}
              </button>
            ))}
            {readyAvatars.length === 0 && <span className="dh-field-hint">请先在「数字人库」克隆或创建一个数字人</span>}
          </div>
        </div>

        <div className="dh-field" style={{ marginTop: 14 }}>
          <label htmlFor="dh-prop-info">
            <span>2. 房源补充信息（选填）</span>
            <span className="dh-field-hint">帮助 AI 解说词更精准</span>
          </label>
          <input
            id="dh-prop-info"
            className="dh-input"
            maxLength={200}
            value={houseInfo}
            onChange={(e) => setHouseInfo(e.target.value)}
            placeholder="例如：万科城市花园 120㎡ 精装三房 480万"
          />
        </div>

        <div className="dh-field" style={{ marginTop: 14 }}>
          <span className="dh-field-label">
            <span>3. 上传房源实拍视频</span>
            <span className="dh-field-hint">最大 200MB · 自动识别空间</span>
          </span>
          <input
            ref={fileRef}
            type="file"
            hidden
            accept="video/*,.mp4,.mov,.m4v,.webm"
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void handleUploadVideo(f) }}
          />
          <button
            type="button"
            className="dh-ghost-btn"
            disabled={analyzing}
            onClick={() => fileRef.current?.click()}
          >
            <Icon name="upload" size={14}/>
            {analyzing ? '正在抽帧并识别房源空间…' : (source ? '重新上传房源视频' : '选择房源实拍视频')}
          </button>
          {source && (
            <div className="dh-audio-preview" style={{ gap: 6 }}>
              <div className="dh-audio-preview-top">
                <span>原视频时长 {fmtSec(source.durationSeconds)}</span>
                <span>{source.detectedSpaces?.length ? `识别空间：${source.detectedSpaces.join(' → ')}` : '已完成分析'}</span>
              </div>
            </div>
          )}
        </div>

        {source && (
          <>
            <div className="dh-field">
              <label htmlFor="dh-prop-intro">
                <span>开场白（数字人出镜）</span>
                <span className="dh-field-hint">约 {introSec} 秒</span>
              </label>
              <textarea id="dh-prop-intro" className="dh-textarea" style={{ minHeight: 68 }} value={introScript} onChange={(e) => setIntroScript(e.target.value)} />
            </div>

            <div className="dh-field">
              <label htmlFor="dh-prop-body">
                <span>房源解说词（实拍画外音）</span>
                <span className="dh-field-hint">约 {estSeconds(bodyScript, 1)} 秒（匹配原视频）</span>
              </label>
              <textarea id="dh-prop-body" className="dh-textarea" style={{ minHeight: 112 }} value={bodyScript} onChange={(e) => setBodyScript(e.target.value)} />
            </div>

            <div className="dh-field">
              <label htmlFor="dh-prop-outro">
                <span>结尾引导（数字人出镜）</span>
                <span className="dh-field-hint">约 {outroSec} 秒</span>
              </label>
              <textarea id="dh-prop-outro" className="dh-textarea" style={{ minHeight: 68 }} value={outroScript} onChange={(e) => setOutroScript(e.target.value)} />
            </div>

            <div className="dh-controls-row">
              <div className="dh-field">
                <label htmlFor="dh-prop-aspect"><span>输出画幅</span></label>
                <select id="dh-prop-aspect" className="dh-select" value={aspect} onChange={(e) => setAspect(e.target.value)}>
                  <option value="16:9">横屏 16:9（默认 1280×720）</option>
                  <option value="9:16">竖屏 9:16（720×1280）</option>
                </select>
              </div>
              <label className="dh-checkbox-row" style={{ marginTop: 18 }}>
                <input type="checkbox" checked={keepAmbient} onChange={(e) => setKeepAmbient(e.target.checked)} />
                <span><b>保留低音量环境声</b></span>
              </label>
            </div>

            <button
              type="button"
              className="dh-primary-btn"
              disabled={submitting || !selectedAvatar}
              onClick={() => void handleRender()}
            >
              {submitting ? '正在提交合成任务…' : `一键合成成片（约 ${estCost} 积分 · 仅算片头片尾渲染）`}
            </button>
          </>
        )}

        {error && <div className="dh-alert is-error" role="alert" style={{ marginTop: 0 }}>{error}</div>}
      </div>

      <div className="dh-card">
        <div className="dh-card-head">
          <div>
            <h2>合成记录</h2>
            <p>自动拼接片头数字人 + 房源实拍画外音 + 片尾数字人</p>
          </div>
        </div>
        {tasks.length === 0 ? (
          <div className="dh-empty">上传房源视频并点击「一键合成成片」后，成品将在这里展示。</div>
        ) : (
          <div className="dh-task-list">
            {tasks.map((t) => (
              <article key={t.id} className="dh-task-card">
                <div className="dh-task-head">
                  <b>{t.avatarName} · {t.aspect}</b>
                  <span className={`dh-badge ${t.status === 'COMPLETED' ? 'is-ready' : t.status === 'FAILED' ? 'is-failed' : 'is-creating'}`}>
                    {t.status === 'COMPLETED' ? '已完成' : t.status === 'FAILED' ? '失败' : '合成中'}
                  </span>
                </div>
                <div className="dh-task-media">
                  {t.status === 'COMPLETED' && t.videoUrl ? (
                    <video controls playsInline poster={t.portraitUrl || undefined} src={t.videoUrl}/>
                  ) : (
                    <div className="dh-task-pending">
                      {t.portraitUrl && <img src={t.portraitUrl} alt={t.avatarName}/>}
                      <div className="dh-task-pending-inner">
                        {t.status !== 'FAILED' && <span className="dh-spinner" role="status"/>}
                        <b>{t.statusMessage || '处理中…'}</b>
                        {t.error && <span>{t.error}</span>}
                      </div>
                    </div>
                  )}
                </div>
                <div className="dh-task-foot">
                  <span>{t.durationSeconds ? `成片 ${fmtSec(t.durationSeconds)}` : '三段式成片'}{t.refunded ? ' · 已退积分' : t.chargedCredits ? ` · ${t.chargedCredits} 积分` : ''}</span>
                  <div className="dh-task-actions">
                    {t.status === 'COMPLETED' && t.videoUrl && (
                      <a className="dh-link-btn" href={t.videoUrl} download={`房源口播-${t.avatarName}.mp4`}>
                        <Icon name="download" size={13}/>下载
                      </a>
                    )}
                    <button type="button" className="dh-icon-btn is-danger" onClick={() => void handleDelete(t.id)} aria-label="删除任务">
                      <Icon name="trash" size={14}/>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
