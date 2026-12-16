import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import FilmAssetGrid from './FilmAssetGrid.jsx'
import FilmMedia from './FilmMedia.jsx'
import { Icon } from './icons.jsx'

const retryLabels = { frame: '分镜图片', tail: '尾帧', video: '镜头视频' }

function ShotRetries({ project, shot, send }) {
  const blocked = project.schedulingPaused || shot.paused || shot.stale || shot.locked
  const items = ['frame', 'tail', 'video'].filter((kind) => {
    if (shot[kind] || !shot[kind + 'Error']) return false
    if (project.pausedStages?.[kind === 'video' ? 'videos' : 'images']) return false
    const task = (project.tasks || []).find((entry) => entry.id === `${shot.id}:${kind}:v${shot.revision || 1}`)
    if ((project.activeJobs || []).some((job) => job.id === task?.id)) return false
    if (!task?.providerId && (task?.submitting || shot[kind + 'Submitting'])) return false
    return true
  })
  if (!items.length) return null
  return <div className="fw-shot-retries">
    {items.map((kind) => <div className="fw-shot-retry-item" key={kind}>
      <p role="alert">{retryLabels[kind]}失败：{shot[kind + 'Error']}</p>
      <button type="button" disabled={blocked} onClick={() => send('retry-shot', { id: shot.id, revision: shot.revision || 1, kind })}>
        重试{retryLabels[kind]}
      </button>
    </div>)}
  </div>
}

export default function FilmStoryboard({ project: p, selected, onSelect, send, renderEditor }) {
  const [editingId, setEditingId] = useState('')
  const cards = useRef({})
  const index = Math.max(0, p.shots.findIndex((s) => s.id === selected))
  const editingIndex = p.shots.findIndex((s) => s.id === editingId)
  const editingShot = editingIndex >= 0 ? p.shots[editingIndex] : null

  useEffect(() => {
    if (!editingShot) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setEditingId('')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [editingShot])

  if (!p.shots.length) {
    return <div className="fw-empty">分镜任务完成后，所有镜头的图片和视频会直接展示在这里。</div>
  }

  function focusShot(shotId) {
    onSelect(shotId)
    cards.current[shotId]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  const jobs = p.activeJobs || []
  const projectBusy = Boolean(p.replacement) || ['running', 'queued', 'pausing'].includes(p.status)

  return <section className="fw-storyboard-board" aria-label="全部分镜与视频">
    <header>
      <div>
        <h3>分镜与镜头视频</h3>
        <p>{p.shots.length} 个镜头 · 首帧与视频并排对应，点击「编辑镜头」在宽面板中调整</p>
      </div>
      <div className="fw-actions">
        <button type="button" disabled={index <= 0} onClick={() => focusShot(p.shots[index - 1].id)}>上一镜头</button>
        <button type="button" disabled={index >= p.shots.length - 1} onClick={() => focusShot(p.shots[index + 1].id)}>下一镜头</button>
      </div>
    </header>
    <FilmAssetGrid className="fw-storyboard-grid">
      {p.shots.map((s, i) => {
        const frameWorking = jobs.some((j) => j.resourceId === s.id && j.id.includes(':frame:')) ||
          (p.status === 'running' && ['frames', 'images'].includes(p.stage) && s.frameTask && !s.frame && !s.frameError)
        const videoWorking = jobs.some((j) => j.resourceId === s.id && j.id.includes(':video:')) ||
          (p.status === 'running' && s.videoTask && !s.video && !s.videoError)
        const reviewing = jobs.some((j) => j.resourceId === s.id && j.id.includes(':review:'))
        const sceneName = (p.scenes || []).find((scene) => scene.id === s.sceneId)?.name
        const speech = s.subtitleText || s.dialogue || s.narration

        return <article
          ref={(el) => { cards.current[s.id] = el }}
          key={s.id}
          tabIndex={0}
          className={selected === s.id || editingId === s.id ? 'selected' : ''}
          aria-label={`镜头 ${i + 1}`}
          onClick={() => { if (selected !== s.id) onSelect(s.id) }}
          onKeyDown={(event) => {
            if (event.target.closest?.('input, textarea, select, [contenteditable]')) return
            if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
            event.preventDefault()
            const nextIndex = Math.max(0, Math.min(p.shots.length - 1, i + (event.key === 'ArrowLeft' ? -1 : 1)))
            const nextShot = p.shots[nextIndex]
            if (nextShot) {
              onSelect(nextShot.id)
              cards.current[nextShot.id]?.focus()
            }
          }}
        >
          <div className="fw-shot-card-heading">
            <b>镜头 {i + 1}{sceneName ? ` · ${sceneName}` : ''}</b>
            <small>{s.time || '时间见镜头描述'} · {s.duration}秒{s.locked ? ' · 已锁定' : ''}</small>
          </div>
          <div className="fw-shot-media">
            <span>分镜首帧</span>
            {s.frame
              ? <FilmMedia project={p.id} file={s.frame.file} label={`镜头 ${i + 1} 首帧`}/>
              : <div className={`fw-shot-wait ${frameWorking ? 'working' : ''}`}>
                  {frameWorking ? '图片生成中…' : s.frameError ? '图片生成失败' : s.paused ? '已暂停' : '等待生成图片'}
                </div>}
          </div>
          <div className="fw-shot-media">
            <span>镜头视频</span>
            {s.video
              ? <FilmMedia project={p.id} file={s.video.file} video label={`镜头 ${i + 1} 视频`}/>
              : <div className={`fw-shot-wait ${videoWorking ? 'working' : ''}`} role={videoWorking ? 'status' : undefined}>
                  {videoWorking ? '视频生成中…' : s.videoError ? '视频生成失败' : s.paused ? '已暂停' : s.frame ? '等待生成视频' : '首帧完成后自动生成视频'}
                </div>}
          </div>
          <ShotRetries project={p} shot={s} send={send}/>
          {reviewing
            ? <p className="fw-shot-review" role="status">镜头审核中…</p>
            : s.review && <details className="fw-shot-review">
                <summary>{s.review.status === 'pass' ? '已完成审核' : '有审核建议'}</summary>
                <p>{s.review.summary}</p>
              </details>}
          {speech && <p className="fw-shot-line">{s.narration && !s.dialogue ? '旁白：' : '对白：'}{speech}</p>}
          <div className="fw-actions">
            {[['frame', '重做图片'], ['tail', '重做尾帧'], ['video', '重做视频'], ['audio', '重做音轨']].map(([kind, label]) => (
              s[kind]?.file && <button
                key={kind}
                type="button"
                disabled={s.locked || s.paused || s.stale || projectBusy}
                onClick={(event) => { event.stopPropagation(); send('redo-media', { id: s.id, kind }) }}
              >{label}</button>
            ))}
            <button
              type="button"
              className="film-primary-subtle"
              onClick={(event) => {
                event.stopPropagation()
                onSelect(s.id)
                setEditingId((current) => (current === s.id ? '' : s.id))
              }}
            >{editingId === s.id ? '收起编辑' : '编辑镜头'}</button>
          </div>
        </article>
      })}
    </FilmAssetGrid>

    {editingShot && createPortal(
      <div className="fw-drawer-scrim" role="presentation" onClick={() => setEditingId('')}>
        <aside className="fw-edit-drawer" role="dialog" aria-modal="true" aria-label={`编辑镜头 ${editingIndex + 1}`} onClick={(event) => event.stopPropagation()}>
          <header className="fw-edit-drawer-header">
            <div>
              <h3>镜头 {editingIndex + 1} · 详细编辑</h3>
              <small>{editingShot.time || '时间见描述'} · {editingShot.duration} 秒 · v{editingShot.revision || 1}</small>
            </div>
            <div className="fw-edit-drawer-nav">
              <button type="button" disabled={editingIndex <= 0} onClick={() => { const prev = p.shots[editingIndex - 1]; onSelect(prev.id); setEditingId(prev.id) }}>上一镜</button>
              <button type="button" disabled={editingIndex >= p.shots.length - 1} onClick={() => { const next = p.shots[editingIndex + 1]; onSelect(next.id); setEditingId(next.id) }}>下一镜</button>
              <button type="button" className="fw-drawer-close" aria-label="关闭编辑面板" onClick={() => setEditingId('')}><Icon name="x" size={16}/></button>
            </div>
          </header>
          <div className="fw-edit-drawer-body">
            {renderEditor(editingShot, editingIndex)}
          </div>
        </aside>
      </div>,
      document.body,
    )}
  </section>
}
