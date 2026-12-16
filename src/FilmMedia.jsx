import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import ImagePreview from './ImagePreview.jsx'
import './filmMedia.css'
import { getAuthToken } from './api.js'

const base = () => String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const SIGNED_URL_TTL_MS = 50 * 60 * 1000
const imageCache = new Map()
const pendingImages = new Map()
const signedMediaCache = new Map()
const pendingSignedMedia = new Map()
let imageCacheBytes = 0

async function cachedImage(endpoint, token) {
  const key = `${token}:${endpoint}`
  const cached = imageCache.get(key)
  if (cached) {
    imageCache.delete(key)
    imageCache.set(key, cached)
    return cached.url
  }
  if (pendingImages.has(key)) return pendingImages.get(key)
  const pending = (async () => {
    const response = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(30000),
    })
    if (!response.ok) throw Error('读取素材失败')
    let blob
    if (endpoint.includes('/characters/')) blob = await response.blob()
    else {
      const result = await response.json()
      if (!result.url) throw Error('素材链接不可用')
      const image = await fetch(base() + result.url, { signal: AbortSignal.timeout(30000) })
      if (!image.ok) throw Error('读取图片失败')
      blob = await image.blob()
    }
    const url = URL.createObjectURL(blob)
    const bytes = blob.size || 64 * 1024
    if (bytes <= 64 * 1024 * 1024) {
      while (imageCache.size && imageCacheBytes + bytes > 64 * 1024 * 1024) {
        const oldest = imageCache.keys().next().value
        const evicted = imageCache.get(oldest)
        imageCacheBytes -= evicted.bytes
        imageCache.delete(oldest)
        URL.revokeObjectURL(evicted.url)
      }
      imageCache.set(key, { url, bytes })
      imageCacheBytes += bytes
    }
    return url
  })()
  pendingImages.set(key, pending)
  try { return await pending }
  finally { pendingImages.delete(key) }
}

async function cachedSignedMediaUrl(endpoint, token) {
  const key = `${token}:${endpoint}`
  const cached = signedMediaCache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.url
  if (pendingSignedMedia.has(key)) return pendingSignedMedia.get(key)
  const pending = (async () => {
    const response = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(30000),
    })
    if (!response.ok) throw Error('读取素材失败')
    const result = await response.json()
    if (!result.url) throw Error('素材链接不可用')
    const resolved = base() + result.url
    signedMediaCache.set(key, { url: resolved, expiresAt: Date.now() + SIGNED_URL_TTL_MS })
    return resolved
  })()
  pendingSignedMedia.set(key, pending)
  try { return await pending }
  finally { pendingSignedMedia.delete(key) }
}

export function invalidateSignedFilmMedia(project, file) {
  const suffix = `/api/films/${project}/media/${file}`
  for (const key of signedMediaCache.keys()) {
    if (key.endsWith(suffix)) signedMediaCache.delete(key)
  }
}

export default function FilmMedia({
  project,
  file,
  characterId,
  video = false,
  audio = false,
  previewTime,
  label,
  disablePreview = false,
  videoRef: externalVideoRef,
  onTimeUpdate,
  onEnded,
  onPlay,
  onPause,
}) {
  const endpoint = base() + (characterId ? `/api/films/characters/${characterId}/image` : `/api/films/${project}/media/${file}`)
  const initialSigned = (video || audio) && file ? signedMediaCache.get(`${getAuthToken()}:${endpoint}`) : null
  const [url, setUrl] = useState(() => (initialSigned && initialSigned.expiresAt > Date.now() ? initialSigned.url : ''))
  const [mediaError, setMediaError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [previewUrl, setPreviewUrl] = useState('')
  const internalVideoRef = useRef(null)
  const videoElement = externalVideoRef || internalVideoRef

  useEffect(() => {
    const el = videoElement.current
    if (el && Number.isFinite(previewTime) && el.readyState >= 1) {
      if (Math.abs(el.currentTime - previewTime) > 0.08) {
        el.currentTime = Math.min(previewTime, Math.max(0, (el.duration || previewTime) - 0.001))
      }
    }
  }, [previewTime, url, videoElement])

  const container = useRef(null)
  const [visible, setVisible] = useState(Boolean(video || audio))
  useEffect(() => {
    if (visible) return undefined
    if (!('IntersectionObserver' in window)) { setVisible(true); return undefined }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true)
        observer.disconnect()
      }
    }, { rootMargin: '240px' })
    if (container.current) observer.observe(container.current)
    return () => observer.disconnect()
  }, [visible])

  useEffect(() => {
    if ((!file && !characterId) || !visible) return undefined
    let live = true
    setMediaError(false)
    setPreviewUrl('')
    const token = getAuthToken()
    if (!video && !audio) {
      cachedImage(endpoint, token)
        .then((value) => { if (live) setUrl(value) })
        .catch(() => { if (live) setMediaError(true) })
      return () => { live = false }
    }
    const cached = signedMediaCache.get(`${token}:${endpoint}`)
    if (cached && cached.expiresAt > Date.now() && retry === 0) {
      setUrl(cached.url)
      return () => { live = false }
    }
    if (retry > 0) invalidateSignedFilmMedia(project, file)
    cachedSignedMediaUrl(endpoint, token)
      .then((value) => { if (live) setUrl(value) })
      .catch(() => { if (live) setMediaError(true) })
    return () => { live = false }
  }, [project, file, characterId, endpoint, retry, visible, video, audio])

  const handleMediaError = () => {
    if (file) invalidateSignedFilmMedia(project, file)
    setUrl('')
    setMediaError(true)
  }

  return <div className={`film-media${video ? ' is-video' : audio ? ' is-audio' : ' is-image'}`} ref={container}>{url ? (
    audio ? <audio onError={handleMediaError} src={url} controls preload="metadata"/> : video ? (
      <video
        ref={videoElement}
        onLoadedMetadata={(event) => {
          if (Number.isFinite(previewTime)) {
            event.currentTarget.currentTime = Math.min(previewTime, Math.max(0, event.currentTarget.duration - 0.001))
          }
        }}
        onTimeUpdate={onTimeUpdate}
        onEnded={onEnded}
        onPlay={onPlay}
        onPause={onPause}
        onError={handleMediaError}
        src={url}
        controls
        preload="metadata"
      />
    ) : disablePreview ? (
      <img onError={handleMediaError} src={url} alt={label || '制作素材'}/>
    ) : (
      <>
        <button className="image-preview-trigger film-image-preview-trigger" type="button" aria-label="放大预览制作素材" onClick={() => setPreviewUrl(url)}>
          <img onError={handleMediaError} src={url} alt={label || '制作素材'}/>
        </button>
        {previewUrl === url && createPortal(<ImagePreview url={url} prompt={label || '故事成片素材'} onClose={() => setPreviewUrl('')}/>, document.body)}
      </>
    )
  ) : (
    mediaError
      ? <button type="button" className="film-media-retry" onClick={() => setRetry((v) => v + 1)}>素材读取失败，点击重试</button>
      : <span className="film-media-skeleton" role="status">素材读取中…</span>
  )}</div>
}
