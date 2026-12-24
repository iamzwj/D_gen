import { useEffect, useMemo, useRef, useState } from 'react'
import './browserMontage.css'

const FONT_STACK = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", system-ui, -apple-system, sans-serif'

function easeOutCubic(t) {
  const c = Math.max(0, Math.min(1, t))
  return 1 - (1 - c) ** 3
}

function easeInOutCubic(t) {
  const c = Math.max(0, Math.min(1, t))
  return c < 0.5 ? 4 * c * c * c : 1 - ((-2 * c + 2) ** 3) / 2
}

function formatSec(sec) {
  const s = Math.max(0, Math.floor(sec))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

function wrapLines(ctx, text, maxWidth, maxLines = 2) {
  const chars = Array.from(String(text || ''))
  if (!chars.length) return []
  const lines = []
  let current = ''
  for (const ch of chars) {
    const next = current + ch
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current)
      current = ch
      if (lines.length >= maxLines) break
    } else {
      current = next
    }
  }
  if (current && lines.length < maxLines) lines.push(current)
  return lines
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

function loadImg(url) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('图片加载失败'))
    img.src = url
  })
}

function computeTimeline(plan) {
  const clips = Array.isArray(plan?.clips) ? plan.clips : []
  const trans = Math.max(0.25, Math.min(0.8, Number(plan?.transitionSec) || 0.4))
  let cursor = 0
  const segments = clips.map((clip, i) => {
    const dur = Math.max(1.2, Number(clip.duration) || 3)
    const start = i === 0 ? 0 : cursor - trans
    const end = start + dur
    cursor = end
    return { ...clip, start, end, dur }
  })
  const hasOutro = Boolean(plan?.outroTitle || plan?.outroSubtitle)
  const outroDur = hasOutro ? 2.2 : 0
  const total = Math.max(1, cursor + (hasOutro ? outroDur - Math.min(trans, 0.35) : 0))
  return { segments, transitionSec: trans, total, hasOutro, outroStart: hasOutro ? Math.max(0, cursor - Math.min(trans, 0.35)) : total, outroDur }
}

function drawImageMotion(ctx, img, w, h, progress, motion) {
  const e = easeInOutCubic(progress)
  ctx.fillStyle = '#0e1015'
  ctx.fillRect(0, 0, w, h)

  // Subtle blurred ambient fill so mismatched ratios look editorial instead of black bars
  const coverScale = Math.max(w / img.naturalWidth, h / img.naturalHeight) * 1.06
  const cw = img.naturalWidth * coverScale
  const ch = img.naturalHeight * coverScale
  ctx.save()
  ctx.globalAlpha = 0.28
  ctx.filter = 'blur(22px)'
  ctx.drawImage(img, (w - cw) / 2, (h - ch) / 2, cw, ch)
  ctx.restore()

  // Main sharp image with gentle Ken Burns motion (keeping full content visible)
  const fitScale = Math.min(w / img.naturalWidth, h / img.naturalHeight)
  let zoom = 1
  let panX = 0
  let panY = 0
  if (motion === 'zoom_in') zoom = 1 + 0.08 * e
  else if (motion === 'zoom_out') zoom = 1.08 - 0.08 * e
  else if (motion === 'pan_left') { zoom = 1.06; panX = (0.5 - e) * w * 0.04 }
  else if (motion === 'pan_right') { zoom = 1.06; panX = (e - 0.5) * w * 0.04 }
  else if (motion === 'pan_up') { zoom = 1.06; panY = (0.5 - e) * h * 0.04 }
  else if (motion === 'pan_down') { zoom = 1.06; panY = (e - 0.5) * h * 0.04 }

  const drawW = img.naturalWidth * fitScale * zoom
  const drawH = img.naturalHeight * fitScale * zoom
  ctx.drawImage(img, (w - drawW) / 2 + panX, (h - drawH) / 2 + panY, drawW, drawH)
}

function drawTypography(ctx, seg, localT, w, h, accentColor) {
  const enter = easeOutCubic(Math.min(1, localT / 0.55))
  const subEnter = easeOutCubic(Math.min(1, Math.max(0, localT - 0.18) / 0.5))
  const exit = localT > seg.dur - 0.35 ? easeOutCubic((seg.dur - localT) / 0.35) : 1
  const alpha = Math.max(0, Math.min(1, enter * exit))
  if (alpha <= 0.01) return

  const unit = Math.min(w, h)
  const padX = Math.round(w * 0.065)
  const isPortrait = h > w
  const layout = seg.layout || 'bottom_left'

  ctx.save()

  if (layout === 'center_hero') {
    const dim = ctx.createRadialGradient(w / 2, h / 2, unit * 0.08, w / 2, h / 2, Math.max(w, h) * 0.72)
    dim.addColorStop(0, 'rgba(10, 12, 18, 0.58)')
    dim.addColorStop(1, 'rgba(10, 12, 18, 0.78)')
    ctx.globalAlpha = Math.max(0, Math.min(1, exit)) * 0.85
    ctx.fillStyle = dim
    ctx.fillRect(0, 0, w, h)

    ctx.globalAlpha = alpha
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const titleSize = Math.round(unit * (isPortrait ? 0.088 : 0.095))
    ctx.font = `700 ${titleSize}px ${FONT_STACK}`
    const titleLines = wrapLines(ctx, seg.title, w - padX * 2, 2)
    const centerY = h * 0.49 + (1 - enter) * 28

    if (seg.tag) {
      const tagSize = Math.round(unit * 0.032)
      ctx.font = `600 ${tagSize}px ${FONT_STACK}`
      const tw = ctx.measureText(seg.tag).width + tagSize * 2.1
      const th = tagSize * 1.9
      const tx = (w - tw) / 2
      const ty = centerY - titleLines.length * titleSize * 0.62 - th - tagSize * 0.7
      ctx.fillStyle = 'rgba(255,255,255,0.14)'
      roundRect(ctx, tx, ty, tw, th, th / 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'
      ctx.lineWidth = Math.max(1, unit * 0.002)
      ctx.stroke()
      ctx.fillStyle = accentColor
      ctx.beginPath()
      ctx.arc(tx + tagSize * 0.75, ty + th / 2, tagSize * 0.22, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.fillText(seg.tag, w / 2 + tagSize * 0.22, ty + th / 2 + 1)
    }

    ctx.font = `700 ${titleSize}px ${FONT_STACK}`
    ctx.fillStyle = '#ffffff'
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = 18
    titleLines.forEach((line, i) => {
      const y = centerY + (i - (titleLines.length - 1) / 2) * titleSize * 1.24
      ctx.fillText(line, w / 2, y)
    })
    ctx.shadowBlur = 0

    // Accent bar
    const barW = Math.round(w * 0.09 * enter)
    const barY = centerY + titleLines.length * titleSize * 0.68
    ctx.fillStyle = accentColor
    roundRect(ctx, (w - barW) / 2, barY, barW, Math.max(3, unit * 0.008), 4)
    ctx.fill()

    if (seg.subtitle) {
      ctx.globalAlpha = Math.max(0, Math.min(1, subEnter * exit))
      const subSize = Math.round(unit * (isPortrait ? 0.042 : 0.04))
      ctx.font = `400 ${subSize}px ${FONT_STACK}`
      ctx.fillStyle = 'rgba(241, 245, 249, 0.92)'
      const subLines = wrapLines(ctx, seg.subtitle, w * 0.78, 2)
      subLines.forEach((line, i) => {
        ctx.fillText(line, w / 2, barY + subSize * 1.45 + i * subSize * 1.38 + (1 - subEnter) * 14)
      })
    }
  } else {
    // Bottom scrim for readability (bottom_left or bottom_card)
    const scrim = ctx.createLinearGradient(0, h * 0.45, 0, h)
    scrim.addColorStop(0, 'rgba(10, 12, 18, 0)')
    scrim.addColorStop(0.55, 'rgba(10, 12, 18, 0.45)')
    scrim.addColorStop(1, 'rgba(10, 12, 18, 0.86)')
    ctx.globalAlpha = Math.max(0, Math.min(1, exit))
    ctx.fillStyle = scrim
    ctx.fillRect(0, h * 0.42, w, h * 0.58)

    const titleSize = Math.round(unit * (isPortrait ? 0.072 : 0.068))
    const subSize = Math.round(unit * (isPortrait ? 0.036 : 0.034))
    const tagSize = Math.round(unit * 0.028)
    const maxTextW = layout === 'bottom_card' ? w - padX * 2 - 44 : w - padX * 2

    ctx.font = `700 ${titleSize}px ${FONT_STACK}`
    const titleLines = wrapLines(ctx, seg.title, maxTextW, 2)
    ctx.font = `400 ${subSize}px ${FONT_STACK}`
    const subLines = seg.subtitle ? wrapLines(ctx, seg.subtitle, maxTextW, 2) : []

    const blockH = (seg.tag ? tagSize * 2.1 : 0) + titleLines.length * titleSize * 1.2 + subLines.length * subSize * 1.36 + (subLines.length ? 8 : 0)
    const bottomY = h - Math.round(h * 0.075)
    let y = bottomY - blockH + (1 - enter) * 24

    if (layout === 'bottom_card') {
      const cardPadX = 24
      const cardPadY = 20
      const cardX = padX - cardPadX * 0.4
      const cardY = y - cardPadY
      const cardW = w - cardX * 2
      const cardH = blockH + cardPadY * 2 - 6
      ctx.globalAlpha = alpha * 0.92
      ctx.fillStyle = 'rgba(15, 19, 28, 0.72)'
      roundRect(ctx, cardX, cardY, cardW, cardH, 16)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)'
      ctx.lineWidth = Math.max(1, unit * 0.002)
      ctx.stroke()
      ctx.fillStyle = accentColor
      roundRect(ctx, cardX, cardY + 14, 5, Math.max(24, cardH - 28), 3)
      ctx.fill()
    }

    ctx.globalAlpha = alpha
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    const textX = layout === 'bottom_card' ? padX + 14 : padX

    if (seg.tag) {
      ctx.font = `600 ${tagSize}px ${FONT_STACK}`
      const tw = ctx.measureText(seg.tag).width + tagSize * 1.4
      const th = tagSize * 1.65
      ctx.fillStyle = accentColor
      roundRect(ctx, textX, y, tw, th, 6)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.fillText(seg.tag, textX + tagSize * 0.7, y + tagSize * 0.34)
      y += th + tagSize * 0.5
    }

    ctx.font = `700 ${titleSize}px ${FONT_STACK}`
    ctx.fillStyle = '#ffffff'
    ctx.shadowColor = 'rgba(0,0,0,0.4)'
    ctx.shadowBlur = 12
    titleLines.forEach((line, i) => {
      ctx.fillText(line, textX, y + i * titleSize * 1.2)
    })
    ctx.shadowBlur = 0
    y += titleLines.length * titleSize * 1.2 + 8

    if (subLines.length) {
      ctx.globalAlpha = Math.max(0, Math.min(1, subEnter * exit))
      ctx.font = `400 ${subSize}px ${FONT_STACK}`
      ctx.fillStyle = 'rgba(226, 232, 240, 0.94)'
      subLines.forEach((line, i) => {
        ctx.fillText(line, textX, y + i * subSize * 1.36 + (1 - subEnter) * 10)
      })
    }
  }

  ctx.restore()
}

function drawProgressBar(ctx, timeline, time, w, h, accentColor) {
  const segs = timeline.segments
  if (!segs.length) return
  const padX = Math.round(w * 0.05)
  const y = Math.round(h * 0.032)
  const gap = 8
  const barH = Math.max(3, Math.round(Math.min(w, h) * 0.0055))
  const totalW = w - padX * 2 - gap * (segs.length - 1)
  const segW = totalW / segs.length

  ctx.save()
  segs.forEach((seg, idx) => {
    const x = padX + idx * (segW + gap)
    ctx.fillStyle = 'rgba(255,255,255,0.22)'
    roundRect(ctx, x, y, segW, barH, barH / 2)
    ctx.fill()
    const pct = Math.max(0, Math.min(1, (time - seg.start) / Math.max(0.1, seg.dur)))
    if (pct > 0) {
      ctx.fillStyle = idx === segs.length - 1 || pct < 1 ? accentColor : '#ffffff'
      roundRect(ctx, x, y, segW * pct, barH, barH / 2)
      ctx.fill()
    }
  })
  ctx.restore()
}

function drawOutro(ctx, plan, localT, outroDur, w, h, accentColor) {
  const alpha = easeOutCubic(Math.min(1, localT / 0.55))
  const unit = Math.min(w, h)
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = '#0e1015'
  ctx.fillRect(0, 0, w, h)

  const glow = ctx.createRadialGradient(w / 2, h / 2, unit * 0.05, w / 2, h / 2, Math.max(w, h) * 0.6)
  glow.addColorStop(0, accentColor + '33')
  glow.addColorStop(1, 'rgba(14, 16, 21, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const slide = (1 - alpha) * 20
  const titleSize = Math.round(unit * 0.088)
  ctx.font = `700 ${titleSize}px ${FONT_STACK}`
  ctx.fillStyle = '#ffffff'
  ctx.fillText(plan.outroTitle || '感谢观看', w / 2, h * 0.47 + slide)

  ctx.fillStyle = accentColor
  const barW = Math.round(w * 0.1 * alpha)
  roundRect(ctx, (w - barW) / 2, h * 0.55 + slide, barW, Math.max(3, unit * 0.008), 4)
  ctx.fill()

  if (plan.outroSubtitle) {
    const subSize = Math.round(unit * 0.038)
    ctx.font = `400 ${subSize}px ${FONT_STACK}`
    ctx.fillStyle = 'rgba(226, 232, 240, 0.88)'
    ctx.fillText(plan.outroSubtitle, w / 2, h * 0.63 + slide)
  }
  ctx.restore()
}

export default function BrowserMontagePlayer({ task }) {
  const [plan, setPlan] = useState(task.montagePlan)
  const [images, setImages] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [showEditor, setShowEditor] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportPct, setExportPct] = useState(0)

  const canvasRef = useRef(null)
  const rafRef = useRef(null)
  const lastFrameRef = useRef(0)
  const timeRef = useRef(0)
  const playingRef = useRef(false)

  const [width, height] = task.dimensions || [1280, 720]
  const timeline = useMemo(() => computeTimeline(plan), [plan])
  const accentColor = plan?.accentColor || '#3b82f6'

  useEffect(() => {
    setPlan(task.montagePlan)
  }, [task.montagePlan])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    Promise.all((task.referenceImages || []).map(loadImg))
      .then((loaded) => {
        if (active) setImages(loaded)
      })
      .catch((err) => {
        if (active) setError(err.message || '加载混剪图片失败')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [task.referenceImages])

  function renderAt(t) {
    const canvas = canvasRef.current
    if (!canvas || !images.length) return
    const ctx = canvas.getContext('2d')
    const clamped = Math.max(0, Math.min(timeline.total, t))

    if (timeline.hasOutro && clamped >= timeline.outroStart) {
      drawOutro(ctx, plan, clamped - timeline.outroStart, timeline.outroDur, width, height, accentColor)
      drawProgressBar(ctx, timeline, timeline.total, width, height, accentColor)
      return
    }

    const activeSegs = timeline.segments.filter((s) => clamped >= s.start && clamped <= s.end)
    if (!activeSegs.length) {
      const last = timeline.segments[timeline.segments.length - 1]
      const img = images[Math.min(images.length - 1, (last?.index || 1) - 1)]
      drawImageMotion(ctx, img, width, height, 1, last?.motion)
      drawTypography(ctx, last, last.dur, width, height, accentColor)
    } else if (activeSegs.length === 1) {
      const seg = activeSegs[0]
      const img = images[Math.min(images.length - 1, (seg.index || 1) - 1)]
      const localT = clamped - seg.start
      drawImageMotion(ctx, img, width, height, localT / seg.dur, seg.motion)
      drawTypography(ctx, seg, localT, width, height, accentColor)
    } else {
      const prev = activeSegs[0]
      const next = activeSegs[1]
      const prevImg = images[Math.min(images.length - 1, (prev.index || 1) - 1)]
      const nextImg = images[Math.min(images.length - 1, (next.index || 1) - 1)]
      const transP = easeInOutCubic((clamped - next.start) / timeline.transitionSec)

      drawImageMotion(ctx, prevImg, width, height, (clamped - prev.start) / prev.dur, prev.motion)
      ctx.save()
      ctx.globalAlpha = transP
      if (plan?.transition === 'slideleft' || plan?.transition === 'smoothleft') {
        ctx.translate((1 - transP) * width * 0.2, 0)
      }
      drawImageMotion(ctx, nextImg, width, height, (clamped - next.start) / next.dur, next.motion)
      ctx.restore()
      drawTypography(ctx, next, clamped - next.start, width, height, accentColor)
    }

    drawProgressBar(ctx, timeline, clamped, width, height, accentColor)
  }

  useEffect(() => {
    if (!loading && images.length) renderAt(currentTime)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, images, plan, currentTime])

  function stopPlayback() {
    playingRef.current = false
    setPlaying(false)
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
  }

  function startPlayback(fromStart = false) {
    if (!images.length || exporting) return
    if (fromStart || timeRef.current >= timeline.total - 0.05) {
      timeRef.current = 0
      setCurrentTime(0)
    }
    playingRef.current = true
    setPlaying(true)
    lastFrameRef.current = performance.now()
    const tick = (now) => {
      if (!playingRef.current) return
      const dt = (now - lastFrameRef.current) / 1000
      lastFrameRef.current = now
      timeRef.current = Math.min(timeline.total, timeRef.current + dt)
      setCurrentTime(timeRef.current)
      renderAt(timeRef.current)
      if (timeRef.current >= timeline.total) {
        stopPlayback()
        return
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
  }

  useEffect(() => () => stopPlayback(), [])

  function togglePlay() {
    if (playing) stopPlayback()
    else startPlayback(false)
  }

  function handleScrub(event) {
    const val = Number(event.target.value)
    timeRef.current = val
    setCurrentTime(val)
    renderAt(val)
  }

  function updateClip(idx, patch) {
    setPlan((current) => ({
      ...current,
      clips: current.clips.map((c, i) => (i === idx ? { ...c, ...patch } : c)),
    }))
  }

  async function exportVideo() {
    if (!canvasRef.current || !images.length || exporting) return
    stopPlayback()
    setError('')
    setExporting(true)
    setExportPct(0)

    const canvas = canvasRef.current
    const mimeCandidates = [
      'video/mp4;codecs=avc1.42E01E',
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ]
    const mimeType = typeof MediaRecorder !== 'undefined'
      ? mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
      : ''
    if (!mimeType || !canvas.captureStream) {
      setError('当前浏览器不支持本地视频导出，请使用最新版 Chrome 或 Edge')
      setExporting(false)
      return
    }

    try {
      const stream = canvas.captureStream(30)
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 })
      const chunks = []
      recorder.ondataavailable = (ev) => { if (ev.data?.size) chunks.push(ev.data) }

      const done = new Promise((resolve) => { recorder.onstop = resolve })
      renderAt(0)
      recorder.start()

      const startWall = performance.now()
      await new Promise((resolve) => {
        const step = (now) => {
          const elapsed = (now - startWall) / 1000
          const clamped = Math.min(timeline.total, elapsed)
          renderAt(clamped)
          setExportPct(Math.round((clamped / timeline.total) * 100))
          if (clamped >= timeline.total) {
            resolve()
            return
          }
          requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      })

      recorder.stop()
      await done
      stream.getTracks().forEach((tr) => tr.stop())

      const ext = mimeType.includes('mp4') ? 'mp4' : 'webm'
      const blob = new Blob(chunks, { type: mimeType })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `图片混剪-${new Date().toISOString().slice(0, 10)}.${ext}`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
    } catch (err) {
      setError(err.message || '导出视频失败，请重试')
    } finally {
      setExporting(false)
      setExportPct(0)
      renderAt(timeRef.current)
    }
  }

  return (
    <div className="browser-montage">
      <div className="browser-montage-stage">
        {loading ? (
          <div className="browser-montage-loading">正在准备浏览器动态预览…</div>
        ) : (
          <canvas
            ref={canvasRef}
            width={width}
            height={height}
            className="browser-montage-canvas"
            onClick={togglePlay}
            aria-label="图片混剪动画预览"
          />
        )}
      </div>

      <div className="browser-montage-controls">
        <button type="button" className="primary" onClick={togglePlay} disabled={loading || exporting}>
          {playing ? '暂停' : currentTime >= timeline.total - 0.05 ? '重播' : '播放预览'}
        </button>
        <div className="browser-montage-scrubber">
          <input
            type="range"
            min="0"
            max={timeline.total}
            step="0.05"
            value={currentTime}
            onChange={handleScrub}
            disabled={loading || exporting}
            aria-label="预览进度"
          />
          <span>{formatSec(currentTime)} / {formatSec(timeline.total)}</span>
        </div>
        <button type="button" onClick={() => setShowEditor((v) => !v)} disabled={loading || exporting}>
          {showEditor ? '收起文案' : '编辑文案'}
        </button>
        <button type="button" onClick={() => void exportVideo()} disabled={loading || exporting}>
          {exporting ? `导出中 ${exportPct}%` : '导出视频'}
        </button>
      </div>

      {showEditor && (
        <div className="browser-montage-editor" aria-label="编辑每镜文案">
          {(plan?.clips || []).map((clip, idx) => (
            <div className="browser-montage-editor-row" key={clip.index || idx}>
              <label>图 {clip.index || idx + 1}</label>
              <input value={clip.tag || ''} placeholder="角标" onChange={(e) => updateClip(idx, { tag: e.target.value })} />
              <input value={clip.title || ''} placeholder="主标题" onChange={(e) => updateClip(idx, { title: e.target.value })} />
              <input value={clip.subtitle || ''} placeholder="副标题" onChange={(e) => updateClip(idx, { subtitle: e.target.value })} />
              <input
                type="number"
                min="1.5"
                max="15"
                step="0.5"
                value={clip.duration}
                aria-label="停留秒数"
                onChange={(e) => updateClip(idx, { duration: Math.max(1.5, Number(e.target.value) || 3) })}
              />
            </div>
          ))}
        </div>
      )}

      {error && <p className="browser-montage-error" role="alert">{error}</p>}
    </div>
  )
}
