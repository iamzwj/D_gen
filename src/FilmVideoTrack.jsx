import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { filmClipDuration } from '../shared/filmTimelineEditing.js'
import FilmMedia from './FilmMedia.jsx'
import './filmVideoTrack.css'

const MIN_CLIP = 0.2
const MAX_CLIPS = 80
const MAX_DURATION = 60
const round = (seconds) => Math.round(seconds * 1000) / 1000
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

export default function FilmVideoTrack({
  project,
  clips,
  captions = [],
  onChange,
  onSelect,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}) {
  const [selected, setSelected] = useState(0)
  const [position, setPosition] = useState(0)
  const [scale, setScale] = useState(44)
  const [playing, setPlaying] = useState(false)
  const [preview, setPreview] = useState(null)
  const [addShotId, setAddShotId] = useState('')

  const drag = useRef(null)
  const track = useRef(null)
  const videoRef = useRef(null)
  const playingRef = useRef(false)
  playingRef.current = playing

  const visible = preview || clips
  const shots = useMemo(() => new Map(project.shots.map((shot) => [shot.id, shot])), [project.shots])

  const { entries, total } = useMemo(() => {
    let cursor = 0
    const list = visible.map((clip, idx) => {
      const start = cursor
      cursor = round(cursor + Number(clip.duration))
      return { clip, start, end: cursor, key: `${clip.shotId}:${clip.trimIn}:${idx}` }
    })
    return { entries: list, total: cursor }
  }, [visible])

  const safeSelected = entries.length ? clamp(selected, 0, entries.length - 1) : 0
  const playhead = clamp(position, 0, total)
  const entry = entries[safeSelected]
  const offset = entry ? round(playhead - entry.start) : 0
  const canSplit = !preview && entry && clips.length < MAX_CLIPS &&
    offset >= MIN_CLIP && round(entry.clip.duration - offset) >= MIN_CLIP
  const activeCaption = useMemo(
    () => captions.find((c) => playhead >= Number(c.start) && playhead <= Number(c.end) && String(c.text || '').trim()),
    [captions, playhead],
  )
  const activeShot = entry ? shots.get(entry.clip.shotId) : null
  const activeVideoFile = activeShot?.video?.file || ''
  const targetVideoTime = entry ? Number(entry.clip.trimIn) + clamp(offset, 0, Number(entry.clip.duration)) : 0

  useEffect(() => {
    if (!playing) return
    const el = videoRef.current
    if (!el) return
    const seekTarget = Number(entry?.clip.trimIn || 0) + clamp(offset, 0, Number(entry?.clip.duration || 0))
    if (el.readyState >= 1 && Math.abs(el.currentTime - seekTarget) > 0.25) {
      el.currentTime = Math.min(seekTarget, Math.max(0, (el.duration || seekTarget) - 0.01))
    }
    el.play?.().catch(() => setPlaying(false))
  }, [playing, safeSelected, activeVideoFile]) // eslint-disable-line react-hooks/exhaustive-deps

  function pausePlayback() {
    setPlaying(false)
    videoRef.current?.pause?.()
  }

  function togglePlayback() {
    if (!entry || !activeVideoFile) return
    if (playing) {
      pausePlayback()
      return
    }
    if (playhead >= total - 0.05) {
      setSelected(0)
      setPosition(0)
    }
    setPlaying(true)
  }

  function handleVideoTimeUpdate(event) {
    if (!playingRef.current || !entry) return
    const el = event.currentTarget
    const clipStart = Number(entry.clip.trimIn)
    const clipEnd = clipStart + Number(entry.clip.duration)
    const nextPlayhead = round(entry.start + clamp(el.currentTime - clipStart, 0, Number(entry.clip.duration)))
    setPosition(nextPlayhead)
    if (el.currentTime >= clipEnd - 0.05) {
      if (safeSelected + 1 < entries.length) {
        const nextEntry = entries[safeSelected + 1]
        setSelected(safeSelected + 1)
        setPosition(nextEntry.start)
      } else {
        pausePlayback()
        setPosition(total)
      }
    }
  }

  function handleVideoEnded() {
    if (!playingRef.current) return
    if (safeSelected + 1 < entries.length) {
      const nextEntry = entries[safeSelected + 1]
      setSelected(safeSelected + 1)
      setPosition(nextEntry.start)
    } else {
      pausePlayback()
      setPosition(total)
    }
  }

  function trim(source, index, edge, delta) {
    const clip = source[index]
    const shot = shots.get(clip.shotId)
    const input = Number(clip.trimIn)
    const measured = shot?.audio?.source && shot.audio.source === shot.video?.file ? shot.audio.duration : null
    const limit = Number(measured) || filmClipDuration(shot)
    const end = Math.min(round(input + Number(clip.duration)), limit)
    const start = edge === 'start' ? round(clamp(input + delta, Math.max(0, end - 15), Math.min(120, end - MIN_CLIP))) : input
    const out = edge === 'end' ? round(clamp(end + delta, input + MIN_CLIP, Math.min(limit, input + 15))) : end
    return source.map((item, i) => (i === index ? { ...clip, trimIn: start, duration: round(out - start) } : item))
  }

  function beginTrim(event, index, edge) {
    if (event.button !== 0 || drag.current) return
    pausePlayback()
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { pointer: event.pointerId, x: event.clientX, clips, index, edge }
    setSelected(index)
    setPosition(entries[index][edge === 'start' ? 'start' : 'end'])
  }

  function updateTrim(event, commit) {
    const gesture = drag.current
    if (!gesture || gesture.pointer !== event.pointerId) return
    const delta = Math.round(((event.clientX - gesture.x) / scale) * 10) / 10
    const next = trim(gesture.clips, gesture.index, gesture.edge, delta)
    if (commit) {
      drag.current = null
      setPreview(null)
      const previous = gesture.clips[gesture.index]
      const changed = next[gesture.index]
      if (changed.trimIn !== previous.trimIn || changed.duration !== previous.duration) onChange(next)
    } else {
      setPreview(next)
      const start = next.slice(0, gesture.index).reduce((sum, clip) => sum + Number(clip.duration), 0)
      setPosition(gesture.edge === 'start' ? start : start + Number(next[gesture.index].duration))
    }
  }

  function cancelTrim() {
    drag.current = null
    setPreview(null)
  }

  const split = useCallback(() => {
    if (!canSplit) return
    pausePlayback()
    const clip = clips[safeSelected]
    const right = { ...clip, trimIn: round(Number(clip.trimIn) + offset), duration: round(clip.duration - offset) }
    onChange([...clips.slice(0, safeSelected), { ...clip, duration: offset }, right, ...clips.slice(safeSelected + 1)])
    setSelected(safeSelected + 1)
  }, [canSplit, clips, offset, onChange, safeSelected])

  const removeSelected = useCallback(() => {
    if (!entry || clips.length < 2 || preview) return
    pausePlayback()
    onChange(clips.filter((_, index) => index !== safeSelected))
    setSelected(Math.min(safeSelected, clips.length - 2))
    setPosition(entry.start)
  }, [clips, entry, onChange, preview, safeSelected])

  function move(direction) {
    const target = safeSelected + direction
    if (!entry || target < 0 || target >= clips.length) return
    pausePlayback()
    const next = [...clips]
    ;[next[safeSelected], next[target]] = [next[target], next[safeSelected]]
    onChange(next)
    setSelected(target)
    setPosition(entries[Math.min(safeSelected, target)].start + (direction > 0 ? Number(next[safeSelected].duration) : 0))
  }

  function addShotClip() {
    const shot = shots.get(addShotId) || project.shots[0]
    if (!shot || clips.length >= MAX_CLIPS) return
    pausePlayback()
    const nextClip = { shotId: shot.id, trimIn: 0, duration: filmClipDuration(shot) }
    onChange([...clips, nextClip])
    setSelected(clips.length)
    setPosition(total)
  }

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.target.closest?.('input, textarea, select, [contenteditable]')) return
      if (event.code === 'Space') {
        event.preventDefault()
        togglePlayback()
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) onRedo?.()
        else onUndo?.()
      } else if (event.key.toLowerCase() === 's' && !event.metaKey && !event.ctrlKey) {
        if (canSplit) {
          event.preventDefault()
          split()
        }
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && !event.metaKey && !event.ctrlKey) {
        if (clips.length >= 2) {
          event.preventDefault()
          removeSelected()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const tickStep = scale >= 60 ? 2 : total > 60 ? 10 : 5
  const overLimit = total > MAX_DURATION + 0.05

  return <section className="film-video-lane" aria-label="视频轨道">
    {activeVideoFile && (
      <div className="film-timeline-preview">
        <FilmMedia
          project={project.id}
          file={activeVideoFile}
          video
          videoRef={videoRef}
          previewTime={playing ? undefined : targetVideoTime}
          onTimeUpdate={handleVideoTimeUpdate}
          onEnded={handleVideoEnded}
          onPause={() => { if (playingRef.current) setPlaying(false) }}
        />
        {activeCaption && <div className="film-timeline-subtitle" aria-live="polite">{activeCaption.text}</div>}
      </div>
    )}

    <div className="film-video-tools">
      <button type="button" className="film-primary" disabled={!activeVideoFile} onClick={togglePlayback}>
        {playing ? '暂停预览' : '连续播放预览'}
      </button>
      <output className={overLimit ? 'is-over-limit' : undefined} aria-label="播放头时间">
        {playhead.toFixed(1)}s / {total.toFixed(1)}s（上限 {MAX_DURATION}s）
      </output>
      <button type="button" disabled={!canUndo || !!preview} onClick={onUndo}>撤销</button>
      <button type="button" disabled={!canRedo || !!preview} onClick={onRedo}>重做</button>
      <button type="button" onClick={split} disabled={!canSplit} title="快捷键 S">切开</button>
      <button type="button" disabled={!entry || clips.length < 2 || !!preview} onClick={removeSelected} title="快捷键 Delete">删除片段</button>
      <button type="button" disabled={!entry || safeSelected === 0 || !!preview} onClick={() => move(-1)}>前移</button>
      <button type="button" disabled={!entry || safeSelected === clips.length - 1 || !!preview} onClick={() => move(1)}>后移</button>
      <button type="button" disabled={!entry} onClick={() => onSelect(entry.clip.shotId)}>查看镜头</button>
      <div className="film-track-zoom" aria-label="轨道缩放">
        <button type="button" disabled={scale <= 24} onClick={() => setScale((v) => Math.max(24, v - 12))}>−</button>
        <span>轨道缩放</span>
        <button type="button" disabled={scale >= 100} onClick={() => setScale((v) => Math.min(100, v + 12))}>＋</button>
      </div>
    </div>

    {project.shots.length > 0 && (
      <div className="film-track-add-bar">
        <select aria-label="选择要添加的镜头" value={addShotId || project.shots[0]?.id || ''} onChange={(e) => setAddShotId(e.target.value)}>
          {project.shots.map((shot, idx) => (
            <option key={shot.id} value={shot.id}>镜头 {idx + 1}（{filmClipDuration(shot).toFixed(1)}秒）</option>
          ))}
        </select>
        <button type="button" disabled={clips.length >= MAX_CLIPS} onClick={addShotClip}>+ 添加片段到轨道末尾</button>
      </div>
    )}

    {overLimit && (
      <p className="fw-warning" role="alert">当前总时长 {total.toFixed(1)} 秒已超过 60 秒导出上限，请裁剪或删除片段后再保存。</p>
    )}

    <div className="film-video-scroll" tabIndex={0} aria-label="横向滚动视频轨道">
      <div className="film-video-strip" ref={track} style={{ width: Math.max(240, total * scale) }}>
        <div className="film-video-ruler">
          {Array.from({ length: Math.floor(total / tickStep) + 1 }, (_, i) => (
            <span key={i} style={{ left: i * tickStep * scale }}>{i * tickStep}秒</span>
          ))}
          <input
            type="range"
            aria-label="播放头位置"
            min={0}
            max={Math.max(0.1, total)}
            step="0.02"
            value={playhead}
            onPointerDown={() => pausePlayback()}
            onChange={(event) => {
              const time = round(Number(event.target.value))
              setPosition(time)
              const idx = entries.findIndex((item) => time >= item.start && (time < item.end || item.end === total))
              if (idx >= 0) setSelected(idx)
            }}
          />
        </div>
        <div className="film-video-clips">
          {entries.map(({ clip, start, end, key }, index) => {
            const shot = shots.get(clip.shotId)
            const number = project.shots.indexOf(shot) + 1
            return <div key={key} className="film-video-clip" data-selected={index === safeSelected} style={{ width: Math.max(28, Number(clip.duration) * scale) }}>
              <button
                type="button"
                className="film-video-select"
                aria-pressed={index === safeSelected}
                aria-label={`镜头 ${number}，${start.toFixed(1)} 到 ${end.toFixed(1)} 秒`}
                onClick={(event) => {
                  pausePlayback()
                  setSelected(index)
                  setPosition(event.detail
                    ? round(clamp((event.clientX - track.current.getBoundingClientRect().left) / scale, start, end))
                    : start)
                }}
              >
                <span className="film-video-label">镜头 {number} · {Number(clip.duration).toFixed(1)}秒</span>
              </button>
              {shot?.frame?.file && <div className="film-video-thumbnail" aria-hidden="true"><FilmMedia project={project.id} file={shot.frame.file} disablePreview/></div>}
              {['start', 'end'].map((edge) => (
                <button
                  type="button"
                  key={edge}
                  className={`film-video-handle is-${edge}`}
                  aria-label={`片段 ${index + 1} ${edge === 'start' ? '左' : '右'}侧裁剪`}
                  onPointerDown={(event) => beginTrim(event, index, edge)}
                  onPointerMove={(event) => updateTrim(event, false)}
                  onPointerUp={(event) => updateTrim(event, true)}
                  onPointerCancel={cancelTrim}
                  onLostPointerCapture={cancelTrim}
                  onKeyDown={(event) => {
                    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
                    event.preventDefault()
                    setSelected(index)
                    onChange(trim(clips, index, edge, (event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 1 : 0.1)))
                  }}
                />
              ))}
            </div>
          })}
        </div>
        {total > 0 && <div className="film-video-playhead" aria-hidden="true" style={{ left: playhead * scale }}/>}
      </div>
    </div>

    {entry && (
      <p className="film-video-time">
        素材入点 {Number(entry.clip.trimIn).toFixed(1)} 秒 · 当前片段 {Number(entry.clip.duration).toFixed(1)} 秒 · 快捷键：空格播放 / S 切开 / ⌘Z 撤销
      </p>
    )}
  </section>
}
