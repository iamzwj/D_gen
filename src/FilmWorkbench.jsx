import { useEffect, useRef, useState } from 'react'
import { readWorkspaceStorage, writeWorkspaceStorage } from './workspaceStorage.js'
import { userError } from './userErrors.js'
import { CharacterDecision } from './FilmCharacters.jsx'
import FilmActivity from './FilmActivity.jsx'
import { filmMediaIndex } from '../shared/filmMediaIndex.js'
import { workflowStages } from '../shared/filmWorkflow.js'
import { filmTaskName } from '../shared/filmProgress.js'
import { filmActiveJobSummary, filmActiveJobs, filmActiveWorkLabel } from '../shared/filmActiveJobs.js'
import FilmEditor from './FilmEditor.jsx'
import './filmWorkbench.css'

const statusLabels = {
  queued: '等待调度',
  running: '正在制作',
  pausing: '正在暂停',
  paused: '已暂停',
  cancelled: '已暂停',
  failed: '执行失败',
  review: '等待确认',
  'needs-input': '需要处理',
  succeeded: '成片已完成',
}

const phaseLabels = {
  plan: '导演规划',
  script: '剧本编写',
  characters: '角色设定',
  scenes: '场景设定',
  storyboard: '分镜规划',
  assets: '角色与场景制作',
  frames: '分镜首帧生成',
  images: '首帧生成',
  videos: '视频生成',
  quality: '镜头检查',
  audio: '声音与字幕',
  editing: '成片剪辑',
  render: '成片合成',
  done: '已完成',
}

const commandNotices = {
  pause: '已暂停新任务调度；进行中的外部任务会自动回收。',
  resume: '已继续制作，复用已完成成果。',
  keep: '已确认保留当前版本，继续后续制作。',
  lock: '版本锁定状态已更新。',
  'task-pause': '当前项状态已更新。',
  edit: '修改已保存，正在更新受影响内容。',
  regenerate: '已提交重新生成。',
  'redo-media': '已安排重新生成该素材。',
  'export-replacement': '已开始替换新素材并重新合成成片。',
  'retry-shot': '已重新提交该镜头的失败任务。',
  restore: '已恢复至所选历史版本。',
  script: '剧本已保存，正在重新规划后续内容。',
  'script-lock': '剧本锁定状态已更新。',
  settings: '导出设置已保存，正在重新合成成片。',
  timeline: '时间线已保存，正在重新导出成片。',
  upload: '已上传素材并同步到项目。',
  'add-outfit': '已新增服装设定，后台开始生成。',
}

function smartDefaultStage(p) {
  if (p.output && p.status === 'succeeded') return 'output'
  if (p.status === 'needs-input' && p.stage === 'assets') {
    const blockedScene = (p.resources || []).some((r) => r.category === 'scenes' && (!r.output || r.assetReview?.status === 'repair'))
    const blockedChar = (p.resources || []).some((r) => r.category === 'characters' && (!r.output || r.assetReview?.status === 'repair'))
    if (blockedChar) return 'characters'
    if (blockedScene) return 'scenes'
  }
  if (['storyboard', 'images', 'frames', 'videos', 'quality', 'audio'].includes(p.stage)) return 'storyboard'
  if (['editing', 'render'].includes(p.stage)) return 'editing'
  if (p.stage === 'done') return 'output'
  if (p.shots?.length) return 'storyboard'
  if ((p.resources || []).some((r) => r.category === 'characters')) return 'characters'
  return 'script'
}

export default function FilmWorkbench({ project: p, lastSynced, downloading = false, request, onProject, onDownload }) {
  const key = 'film-workbench:' + p.id
  const [stage, setStage] = useState(() => {
    const saved = readWorkspaceStorage(key + ':stage')
    if (saved) return ['images', 'videos', 'audio'].includes(saved) ? 'storyboard' : saved
    return smartDefaultStage(p)
  })
  const [selected, setSelected] = useState(() => readWorkspaceStorage(key + ':selected') || '')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [limit, setLimit] = useState(60)
  const [showActivity, setShowActivity] = useState(() => readWorkspaceStorage('film-workbench:show-activity') === '1')
  const [mobilePanel, setMobilePanel] = useState('editor')

  const feed = useRef(null)
  const submitting = useRef(false)

  const stages = workflowStages(p)
    .filter((s) => !['images', 'videos', 'audio'].includes(s.id))
    .map((s) => (s.id === 'storyboard'
      ? {
          ...s,
          done: p.shots.filter((shot) => shot.frame && shot.video).length,
          total: p.shots.length,
          complete: p.shots.length > 0 && p.shots.every((shot) => shot.frame && shot.video),
          active: ['storyboard', 'images', 'frames', 'videos', 'quality', 'audio'].includes(p.stage),
        }
      : s))
  const complete = stages.filter((s) => s.complete).length
  const phaseLabel = phaseLabels[p.stage] || '等待调度'
  const mediaCount = filmMediaIndex(p).length

  const hasStarted = (item) => item.done > 0 ||
    (item.active && ['running', 'pausing'].includes(p.status)) ||
    (item.id === 'storyboard' && p.shots.some((shot) => shot.frame || shot.video || shot.frameTask || shot.frameError || shot.videoTask || shot.videoError)) ||
    (p.tasks || []).some((task) => task.startedAt && (task.stage === item.id ||
      (item.id === 'storyboard' && ['images', 'frames', 'videos', 'quality'].includes(task.stage)) ||
      (item.id === 'editing' && task.stage === 'render')))

  useEffect(() => {
    writeWorkspaceStorage(key + ':stage', stage)
    writeWorkspaceStorage(key + ':selected', selected)
  }, [key, stage, selected])

  useEffect(() => {
    writeWorkspaceStorage('film-workbench:show-activity', showActivity ? '1' : '0')
  }, [showActivity])

  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(''), 3500)
    return () => window.clearTimeout(timer)
  }, [notice])

  async function send(type, body = {}) {
    if (submitting.current) return false
    submitting.current = true
    setBusy(true)
    try {
      const result = await request('/' + p.id + '/commands', { type, body })
      if (result.project) onProject(result.project)
      setNotice(commandNotices[type] || '操作已保存，后台将自动应用。')
      return true
    } catch (e) {
      setNotice(userError(e.message))
      return false
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  function chooseStage(value) {
    setStage(value)
    setSelected('')
    setMobilePanel('editor')
  }

  function chooseTask(target, explicitStage) {
    if (explicitStage) {
      setStage(explicitStage)
      setSelected(typeof target === 'string' ? target : target?.id || '')
      setMobilePanel('editor')
      return
    }
    const task = typeof target === 'string' ? p.tasks?.find((t) => t.id === target) : target
    const resourceId = task?.resourceId || task?.id || target
    const resource = p.resources?.find((r) => r.id === resourceId)
    if (resource) {
      setStage(resource.category)
      setSelected(resource.id)
    } else if (p.shots?.some((s) => s.id === resourceId)) {
      setStage('storyboard')
      setSelected(resourceId)
    } else if (task?.stage) {
      const mapped = ['images', 'frames', 'videos', 'quality', 'audio'].includes(task.stage) ? 'storyboard' : task.stage === 'render' ? 'editing' : task.stage
      setStage(stages.some((s) => s.id === mapped) ? mapped : 'script')
    }
    setMobilePanel('editor')
  }

  const blockedSettings = p.status === 'needs-input' && p.stage === 'assets' && p.referenceWorkflow
    ? (p.resources || []).filter((r) => ['face', 'wardrobe', 'environment'].includes(r.type) &&
        (!r.output || r.stale || (r.approvedVersion !== r.revision &&
          (r.assetReview?.version !== r.revision || r.assetReview?.file !== r.output.file || r.assetReview?.status === 'repair'))))
    : []
  const needsSettings = blockedSettings.length > 0
  const firstSetting = blockedSettings.find((r) => r.output) || blockedSettings[0]

  function openBlockedSetting(resource) {
    chooseTask(resource.id)
    requestAnimationFrame(() => {
      const card = document.getElementById('film-asset-' + resource.id)
      card?.scrollIntoView({ block: 'nearest' })
      card?.focus({ preventScroll: true })
    })
  }

  const events = (p.events || []).filter((e) => !['dispatch', 'started'].includes(e.type))
  const activeJobs = filmActiveJobs(p)
  const activeSummary = filmActiveJobSummary(p)
  const syncStale = lastSynced > 0 && ['running', 'queued', 'pausing'].includes(p.status) && Date.now() - lastSynced > 20_000

  return <div className="film-workbench">
    <header className="fw-control">
      <div>
        <h2>{filmTaskName(p).replace(/^一键成片 · /, '')}</h2>
        <p>
          {p.duration == null ? '时长自动' : `${p.duration} 秒`} · {p.ratio} · {p.settings?.style || '常规风格'}
          {p.status !== 'succeeded' && ` · ${phaseLabel}`}
          {syncStale && ' · 同步较慢'}
        </p>
      </div>
      <div className="fw-control-actions">
        <span className={`fw-state ${p.status}`}>{statusLabels[p.status] || p.status}</span>
        {p.status !== 'succeeded' && <b>{complete} / {stages.length} 阶段</b>}
        {!p.awaitingCharacters && (
          p.schedulingPaused || ['paused', 'cancelled', 'failed', 'needs-input', 'review'].includes(p.status)
            ? <button type="button" className="film-primary" disabled={busy} onClick={() => (needsSettings ? openBlockedSetting(firstSetting) : send('resume', { all: false }))}>
                {needsSettings ? '处理待确认设定图' : '继续制作'}
              </button>
            : p.status !== 'succeeded' && <button type="button" disabled={busy} onClick={() => send('pause')}>暂停制作</button>
        )}
        {p.output && p.replacementReady && (
          <button type="button" className="film-primary" disabled={busy || Boolean(p.replacement)} onClick={() => send('export-replacement')}>
            替换新素材并重新合成
          </button>
        )}
        {p.output && (
          <button type="button" className="film-primary" disabled={downloading} onClick={onDownload}>
            {downloading ? '下载中…' : '下载成片'}
          </button>
        )}
        <button
          type="button"
          className={`fw-activity-toggle${showActivity ? ' active' : ''}`}
          aria-expanded={showActivity}
          onClick={() => setShowActivity((open) => !open)}
        >
          {activeJobs.length > 0 && <i className="fw-live-dot" aria-hidden="true"/>}
          制作动态{activeJobs.length > 0 ? ` (${activeJobs.length})` : ''}
        </button>
      </div>
    </header>

    {p.awaitingCharacters && <CharacterDecision project={p} request={request} send={send} busy={busy} onProject={onProject}/>}

    {needsSettings && (
      <section className="fw-notice" aria-label="待处理设定图">
        <strong>请确认或重做以下设定图后继续制作</strong>
        <div className="fw-actions">
          {[...blockedSettings].sort((a, b) => Number(Boolean(b.output)) - Number(Boolean(a.output))).map((resource) => (
            <span key={resource.id} className="fw-notice-item">
              <button type="button" onClick={() => openBlockedSetting(resource)}>
                {resource.name} · {resource.output ? '查看' : '等待生成'}
              </button>
              {resource.output && !resource.locked && (
                <button type="button" className="film-primary" disabled={busy} onClick={() => send('keep', { id: resource.id })}>
                  确认采用
                </button>
              )}
            </span>
          ))}
        </div>
      </section>
    )}

    <div className="fw-status-slot" aria-live="polite">
      {p.error && !needsSettings
        ? <span className="fw-status-text is-error" role="status">{userError(p.error)}</span>
        : activeJobs.length > 0 && !showActivity
          ? <span className="fw-status-text" role="status">
              {filmActiveWorkLabel(p)}（{activeSummary.map((g) => `${g.label} ${g.count}`).join(' · ')}）
            </span>
          : p.pendingChanges?.length > 0
            ? <span className="fw-status-text" role="status">{p.pendingChanges.length} 项操作已保存，后台正在应用…</span>
            : null}
    </div>

    {notice && (
      <div className="fw-toast" role="status" aria-live="polite">
        <span>{notice}</span>
        <button type="button" className="fw-toast-close" aria-label="关闭提示" onClick={() => setNotice('')}>×</button>
      </div>
    )}

    <div className="fw-mobile-tabs">
      <button type="button" className={mobilePanel === 'editor' ? 'active' : ''} onClick={() => setMobilePanel('editor')}>成果与编辑</button>
      <button type="button" className={mobilePanel === 'conversation' ? 'active' : ''} onClick={() => setMobilePanel('conversation')}>制作动态{activeJobs.length > 0 ? ` (${activeJobs.length})` : ''}</button>
    </div>

    <div className={`fw-columns show-${mobilePanel}${showActivity ? ' has-activity' : ' no-activity'}`}>
      <nav className="fw-stage-nav" aria-label="制作流程">
        {stages.map((s, i) => (
          <button
            type="button"
            key={s.id}
            className={stage === s.id ? 'active' : ''}
            onClick={() => chooseStage(s.id)}
            aria-current={stage === s.id ? 'step' : undefined}
          >
            <span className="fw-step-marker" aria-hidden="true">
              {s.complete
                ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4 10-10"/></svg>
                : i + 1}
            </span>
            <b>{s.label}</b>
            <small className={s.id === 'storyboard' && hasStarted(s) ? 'fw-storyboard-counts' : undefined}>
              {p.pausedStages?.[s.id]
                ? '已暂停'
                : !hasStarted(s)
                  ? '等待'
                  : s.id === 'storyboard'
                    ? <>
                        <span>{p.shots.filter((shot) => shot.frame).length}/{p.shots.length}</span><span>图</span>
                        <span>{p.shots.filter((shot) => shot.video).length}/{p.shots.length}</span><span>视</span>
                      </>
                    : s.complete ? '已完成' : s.total ? `${s.done}/${s.total}` : s.active ? '进行中' : '等待'}
            </small>
          </button>
        ))}
        <div className="fw-stage-library">
          <button type="button" className={stage === 'media' ? 'active' : ''} onClick={() => chooseStage('media')}>
            <b>全部素材</b><small>{mediaCount} 个文件</small>
          </button>
        </div>
      </nav>

      <section className="fw-conversation" aria-label="制作动态">
        <header className="fw-panel-heading">
          <h3>制作动态</h3>
          <button type="button" className="fw-panel-close" onClick={() => setShowActivity(false)}>收起</button>
        </header>
        {activeJobs.length > 0 && (
          <details className="fw-live-summary" open>
            <summary aria-live="polite">
              <span className="fw-live-summary-copy">
                <b>{filmActiveWorkLabel(p)}<span className="fw-working-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></b>
                <small>{activeSummary.map((group) => `${group.label} ${group.count} 项`).join(' · ')}</small>
              </span>
            </summary>
            <div className="fw-live-summary-details">
              {activeSummary.map((group) => (
                <div className="fw-live-group" key={group.stage}>
                  <b>{group.label}</b>
                  <span>{group.count} 项进行中{group.progress.length === 2 && group.progress[1] > 0 ? ` · 已完成 ${group.progress[0]}/${group.progress[1]}` : ''}</span>
                </div>
              ))}
              <div className="fw-live-job-list">
                {activeJobs.map((job) => (
                  <button type="button" key={job.id} onClick={() => chooseTask(job)}>{job.message || '正在制作'}</button>
                ))}
              </div>
            </div>
          </details>
        )}
        <div className="fw-feed" ref={feed}>
          <FilmActivity events={events} project={p} history details={false} limit={limit} onMore={() => setLimit(limit + 80)} onSelect={chooseTask}/>
        </div>
      </section>

      <div className="fw-inspector-scroll">
        <aside className="fw-inspector" aria-label="成果预览与编辑">
          <header className="fw-panel-heading">
            <h3>{stage === 'media' ? '全部素材' : stages.find((s) => s.id === stage)?.label || '成果'}</h3>
            {stage === 'media' && <small>图片 · 视频 · 音频</small>}
          </header>
          <div className="fw-inspector-body">
            <FilmEditor
              project={p}
              stage={stage}
              selected={selected}
              onSelect={(id, targetStage) => (stage === 'media' || targetStage ? chooseTask(id, targetStage) : setSelected(id))}
              send={send}
              request={request}
              notice={setNotice}
              onProject={onProject}
            />
          </div>
        </aside>
      </div>
    </div>
  </div>
}
