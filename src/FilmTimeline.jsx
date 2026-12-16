import { useEffect, useRef, useState } from 'react'
import { readWorkspaceStorage, writeWorkspaceStorage, removeWorkspaceStorage } from './workspaceStorage.js'
import { editFilmClips, filmClipDuration } from '../shared/filmTimelineEditing.js'
import ComposerSelect from './ComposerSelect.jsx'
import { filmUpload } from './filmUpload.js'
import FilmMedia from './FilmMedia.jsx'
import FilmVideoTrack from './FilmVideoTrack.jsx'
import { userError } from './userErrors.js'

export default function FilmTimeline({ project: p, request, send, onSelect, notice }) {
  const storage = `film-timeline:${p.id}:${p.timeline?.revision || 0}`
  const buildFromServer = () => ({
    ...p.timeline,
    clips: p.timeline?.clips?.length
      ? p.timeline.clips
      : p.shots.map((s) => ({ shotId: s.id, trimIn: 0, duration: filmClipDuration(s) })),
    tracks: p.timeline?.tracks || [],
    captions: p.timeline?.captions || [],
  })
  const initial = () => {
    try {
      const saved = JSON.parse(readWorkspaceStorage(storage))
      if (saved) return saved
    } catch {
      /* use server version */
    }
    return buildFromServer()
  }

  const [draft, setDraft] = useState(initial)
  const [dirty, setDirty] = useState(() => Boolean(readWorkspaceStorage(storage)))
  const [uploading, setUploading] = useState(false)
  const [kind, setKind] = useState('music')
  const pendingSave = useRef(null)
  const undo = useRef([])
  const redo = useRef([])
  const serverValue = JSON.stringify(p.timeline)

  useEffect(() => {
    if (!dirty) setDraft(buildFromServer())
  }, [serverValue, dirty]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (dirty) writeWorkspaceStorage(storage, JSON.stringify(draft))
  }, [draft, dirty, storage])

  function edit(next) {
    undo.current.push(draft)
    redo.current = []
    setDirty(true)
    setDraft(next)
  }

  function discardDraft() {
    removeWorkspaceStorage(storage)
    undo.current = []
    redo.current = []
    setDirty(false)
    setDraft(buildFromServer())
  }

  useEffect(() => {
    if (!pendingSave.current || (p.timeline?.revision || 0) <= pendingSave.current.revision) return
    removeWorkspaceStorage(pendingSave.current.key)
    removeWorkspaceStorage(storage)
    setDirty(false)
    setDraft(buildFromServer())
    pendingSave.current = null
  }, [serverValue, storage]) // eslint-disable-line react-hooks/exhaustive-deps

  const totalSeconds = draft.clips.reduce((n, c) => n + Number(c.duration || 0), 0)
  const invalidCaption = draft.captions.find((c) => !Number.isFinite(Number(c.start)) || !Number.isFinite(Number(c.end)) || Number(c.start) < 0 || Number(c.end) <= Number(c.start))

  async function saveTimeline() {
    if (totalSeconds > 60.05) {
      notice('成片总时长不能超过 60 秒，请先裁剪或删除部分片段。')
      return
    }
    if (invalidCaption) {
      notice('存在无效字幕时间（结束时间必须大于开始时间），请先修正后再保存。')
      return
    }
    pendingSave.current = { value: draft, revision: p.timeline?.revision || 0, key: storage }
    if (!(await send('timeline', { timeline: draft }))) pendingSave.current = null
  }

  const track = (i, field, value) => edit({ ...draft, tracks: draft.tracks.map((c, n) => (n === i ? { ...c, [field]: value } : c)) })
  const caption = (i, field, value) => edit({ ...draft, captionMode: 'manual', captions: draft.captions.map((c, n) => (n === i ? { ...c, [field]: value } : c)) })

  async function upload(file) {
    if (!file) return
    setUploading(true)
    try {
      const result = await filmUpload(request, p.id, file, 'audio')
      edit({
        ...draft,
        tracks: [...draft.tracks, { id: crypto.randomUUID(), file: result.file, name: file.name, kind, start: 0, volume: kind === 'music' ? 0.2 : 1, loop: kind === 'music' }],
      })
    } catch (e) {
      notice(userError(e.message))
    } finally {
      setUploading(false)
    }
  }

  return <section className="fw-timeline" aria-label="剪辑时间线">
    <header className="fw-timeline-heading">
      <div>
        <strong>剪辑时间线</strong>
        <span>{draft.clips.length} 个片段 · 共 {totalSeconds.toFixed(1)} 秒</span>
        {dirty && <b>有未保存修改</b>}
      </div>
      <div className="fw-actions">
        {dirty && <button type="button" onClick={discardDraft}>放弃未保存修改</button>}
        <button type="button" className="film-primary" disabled={!draft.clips.length || totalSeconds > 60.05} onClick={saveTimeline}>
          保存时间线并重新导出
        </button>
      </div>
    </header>

    <div className="fw-timeline-content">
      <FilmVideoTrack
        project={p}
        clips={draft.clips}
        captions={draft.captions}
        onChange={(clips) => edit(editFilmClips(draft, clips))}
        canUndo={undo.current.length > 0}
        canRedo={redo.current.length > 0}
        onUndo={() => {
          if (!undo.current.length) return
          redo.current.push(draft)
          setDraft(undo.current.pop())
          setDirty(true)
        }}
        onRedo={() => {
          if (!redo.current.length) return
          undo.current.push(draft)
          setDraft(redo.current.pop())
          setDirty(true)
        }}
        onSelect={onSelect}
      />

      <h4>背景音乐、独立配音与环境音</h4>
      {draft.tracks.map((t, i) => (
        <div className="fw-track" key={t.id}>
          <b>{({ music: '音乐', voice: '配音', ambience: '环境音' })[t.kind]} · {t.name}</b>
          <FilmMedia project={p.id} file={t.file} audio/>
          <label>开始（秒）<input type="number" min="0" step=".1" value={t.start} onChange={(e) => track(i, 'start', Number(e.target.value))}/></label>
          <label>音量<input type="number" min="0" max="2" step=".1" value={t.volume} onChange={(e) => track(i, 'volume', Number(e.target.value))}/></label>
          <label><input type="checkbox" checked={Boolean(t.loop)} onChange={(e) => track(i, 'loop', e.target.checked)}/>循环</label>
          <button type="button" onClick={() => edit({ ...draft, tracks: draft.tracks.filter((_, n) => n !== i) })}>移除音轨</button>
        </div>
      ))}
      <div className="fw-actions">
        <ComposerSelect
          portal
          label="音轨类型"
          value={kind}
          options={[{ value: 'music', label: '背景音乐' }, { value: 'voice', label: '独立配音' }, { value: 'ambience', label: '环境音' }]}
          onChange={setKind}
        />
        <label className="fw-file-control">
          {uploading ? '正在上传…' : '上传音频轨道'}
          <input aria-label="上传音频" disabled={uploading} accept="audio/*" type="file" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; void upload(file) }}/>
        </label>
      </div>

      <details open={draft.captions.length > 0}>
        <summary>字幕与时间轴（{draft.captions.length} 条{draft.captionMode === 'manual' ? ' · 手动模式' : ' · 自动对齐'}）</summary>
        {draft.captions.length === 0 && <p>声音制作后自动加入字幕，也可手动添加。</p>}
        {draft.captions.map((c, i) => (
          <div className="fw-caption-row" key={i}>
            <label>开始<input type="number" min="0" step=".1" value={c.start} onChange={(e) => caption(i, 'start', Number(e.target.value))}/></label>
            <label>结束<input type="number" min="0" step=".1" value={c.end} onChange={(e) => caption(i, 'end', Number(e.target.value))}/></label>
            <input aria-label={`字幕${i + 1}`} value={c.text} onChange={(e) => caption(i, 'text', e.target.value)}/>
            <button type="button" onClick={() => edit({ ...draft, captionMode: 'manual', captions: draft.captions.filter((_, n) => n !== i) })}>删除</button>
          </div>
        ))}
        <div className="fw-actions">
          <button type="button" onClick={() => edit({ ...draft, captionMode: 'manual', captions: [...draft.captions, { start: 0, end: 2, text: '' }] })}>+ 添加字幕</button>
          {draft.captionMode === 'manual' && (
            <button type="button" onClick={() => edit({ ...draft, captionMode: 'auto' })}>切回自动对齐字幕</button>
          )}
        </div>
      </details>
    </div>
  </section>
}
