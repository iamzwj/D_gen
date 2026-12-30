import { useEffect, useMemo, useRef, useState } from 'react'
import {
  countGeneration,
  createDigitalHumanAvatar,
  createDigitalHumanTask,
  deleteDigitalHumanAvatar,
  deleteDigitalHumanTask,
  extractDigitalHumanAudio,
  fileToDataUrl,
  getDigitalHumanTask,
  listDigitalHumanAvatars,
  listDigitalHumanTasks,
  previewDigitalHumanSpeech,
  updateDigitalHumanAvatar,
} from './api.js'
import { compressImageForUpload, isSupportedImageFile } from './imageUpload.js'
import ImagePreview from './ImagePreview.jsx'
import { Icon } from './icons.jsx'
import { userError } from './userErrors.js'
import { isSuperAdmin } from '../shared/adminAccount.js'
import DigitalHumanProperty from './DigitalHumanProperty.jsx'
import {
  DIGITAL_HUMAN_CLONE_CREDITS,
  DIGITAL_HUMAN_SPEECH_CREDITS,
  DIGITAL_HUMAN_VIDEO_CREDITS_PER_SECOND,
  digitalHumanVideoCreditCost,
} from '../shared/modelCredits.js'
import './digitalHuman.css'

const ACTIVE_TASK_STATUSES = new Set(['PENDING', 'RUNNING'])

const SPEED_OPTIONS = [
  { value: 0.85, label: '0.85x（稍慢沉稳）' },
  { value: 1.0, label: '1.0x（标准语速）' },
  { value: 1.1, label: '1.1x（轻快自然）' },
  { value: 1.25, label: '1.25x（紧凑利落）' },
]

const VOICE_MODEL_OPTIONS = [
  { value: 'speech-2.8-hd', label: '高清克隆音色（推荐）' },
  { value: 'speech-2.8-turbo', label: '极速音色' },
]

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0))
  const min = Math.floor(total / 60)
  const sec = total % 60
  return min > 0 ? `${min} 分 ${String(sec).padStart(2, '0')} 秒` : `${sec} 秒`
}

function formatClock(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  const min = Math.floor(total / 60)
  const sec = total % 60
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

function estimateScriptSeconds(text, speed = 1) {
  const clean = String(text || '').trim()
  if (!clean) return 0
  const chars = Array.from(clean.replace(/\s+/g, '')).length
  return Math.max(2, Math.ceil(chars / (4.1 * (Number(speed) || 1))))
}

function isVideoMediaFile(file) {
  if (!file) return false
  if (String(file.type || '').toLowerCase().startsWith('video/')) return true
  return /\.(?:mp4|mov|m4v|mkv|avi|webm)$/i.test(String(file.name || ''))
}

function defaultAvatarName() {
  const now = new Date()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  const hh = String(now.getHours()).padStart(2, '0')
  const mi = String(now.getMinutes()).padStart(2, '0')
  return `数字人 ${mm}-${dd} ${hh}:${mi}`
}

function captureVideoFrameDataUrl(videoEl, maxSide = 1280) {
  const vw = Number(videoEl?.videoWidth) || 0
  const vh = Number(videoEl?.videoHeight) || 0
  if (!vw || !vh) return null
  const scale = Math.min(1, maxSide / Math.max(vw, vh))
  const width = Math.max(1, Math.round(vw * scale))
  const height = Math.max(1, Math.round(vh * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.drawImage(videoEl, 0, 0, width, height)
  return canvas.toDataURL('image/jpeg', 0.9)
}

function seekVideoFrame(videoUrl, timeSeconds) {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    const cleanup = () => {
      video.onloadedmetadata = null
      video.onseeked = null
      video.onerror = null
      video.removeAttribute('src')
      video.load()
    }
    video.onerror = () => {
      cleanup()
      resolve(null)
    }
    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0
      const targetTime = timeSeconds == null
        ? (duration > 1.5 ? Math.min(1.2, duration * 0.1) : 0)
        : Math.min(Math.max(0, Number(timeSeconds) || 0), Math.max(0, duration - 0.05))
      video.onseeked = () => {
        const dataUrl = captureVideoFrameDataUrl(video)
        cleanup()
        resolve(dataUrl ? { dataUrl, duration, time: targetTime } : null)
      }
      try {
        video.currentTime = targetTime
      } catch {
        const dataUrl = captureVideoFrameDataUrl(video)
        cleanup()
        resolve(dataUrl ? { dataUrl, duration, time: 0 } : null)
      }
    }
    video.src = videoUrl
  })
}

function readAudioDuration(src) {
  return new Promise((resolve) => {
    const audio = new Audio()
    audio.preload = 'metadata'
    audio.onloadedmetadata = () => resolve(Number.isFinite(audio.duration) ? audio.duration : null)
    audio.onerror = () => resolve(null)
    audio.src = src
  })
}

function avatarStatusMeta(avatar) {
  if (avatar.status === 'creating') return { text: '音色训练中', cls: 'is-creating' }
  if (avatar.status === 'failed') return { text: '克隆失败', cls: 'is-failed' }
  return { text: avatar.mode === 'cloned' ? '专属克隆音色' : (avatar.voiceLabel || '内置音色'), cls: 'is-ready' }
}

function taskStatusMeta(task) {
  if (task.status === 'COMPLETED') return { text: '已完成', cls: 'is-ready' }
  if (task.status === 'FAILED') return { text: '生成失败', cls: 'is-failed' }
  return { text: task.status === 'RUNNING' ? '对口型渲染中' : '排队处理中', cls: 'is-creating' }
}

function useAudioRecorder({ onRecorded, onError }) {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const recorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)
  const secondsRef = useRef(0)

  useEffect(() => () => {
    window.clearInterval(timerRef.current)
    recorderRef.current?.stop?.()
    streamRef.current?.getTracks?.().forEach((track) => track.stop())
  }, [])

  async function toggle() {
    if (recording) {
      recorderRef.current?.stop?.()
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onError('当前浏览器不支持网页录音，请直接上传 MP3 / WAV / M4A 音频文件')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      chunksRef.current = []
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : ''
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      recorderRef.current = recorder
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = async () => {
        window.clearInterval(timerRef.current)
        stream.getTracks().forEach((track) => track.stop())
        streamRef.current = null
        setRecording(false)
        try {
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
          if (!blob.size) return
          const dataUrl = await fileToDataUrl(blob)
          const duration = await readAudioDuration(dataUrl)
          onRecorded({ name: `现场录音_${formatClock(duration || secondsRef.current)}.webm`, dataUrl, duration })
        } catch (err) {
          onError(userError(err.message) || '录音读取失败，请重试')
        }
      }
      recorder.start()
      secondsRef.current = 0
      setSeconds(0)
      setRecording(true)
      timerRef.current = window.setInterval(() => {
        secondsRef.current += 1
        setSeconds(secondsRef.current)
      }, 1000)
    } catch {
      onError('无法访问麦克风，请允许浏览器麦克风权限或直接上传音频文件')
    }
  }

  return { recording, seconds, toggle }
}

export default function DigitalHumanStudio({ user, onUserUpdate, onLogin }) {
  const canUsePropertyBeta = isSuperAdmin(user?.email)
  const [view, setView] = useState('library') // 'library' | 'studio' | 'property'
  const [libraryScope, setLibraryScope] = useState('all') // 'all' | 'mine' | 'team'
  const [searchQuery, setSearchQuery] = useState('')
  const [avatars, setAvatars] = useState([])
  const [presetVoices, setPresetVoices] = useState([])
  const [pricing, setPricing] = useState({
    cloneCredits: DIGITAL_HUMAN_CLONE_CREDITS,
    speechCredits: DIGITAL_HUMAN_SPEECH_CREDITS,
    videoCreditsPerSecond: DIGITAL_HUMAN_VIDEO_CREDITS_PER_SECOND,
  })
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedAvatarId, setSelectedAvatarId] = useState('')
  const [cloneModalOpen, setCloneModalOpen] = useState(false)
  const [editingAvatar, setEditingAvatar] = useState(null) // { id, name, description, visibility }
  const [savingEdit, setSavingEdit] = useState(false)
  const [editError, setEditError] = useState('')

  // Clone modal state
  const [cloneInputMode, setCloneInputMode] = useState('video') // 'video' | 'manual'
  const [cloneName, setCloneName] = useState('')
  const [cloneVisibility, setCloneVisibility] = useState('private')
  const [cloneVideo, setCloneVideo] = useState(null) // { name, url, duration, frameTime }
  const [draggingVideo, setDraggingVideo] = useState(false)
  const [clonePortrait, setClonePortrait] = useState(null) // { name, dataUrl }
  const [draggingPortrait, setDraggingPortrait] = useState(false)
  const [previewImageUrl, setPreviewImageUrl] = useState('')
  const [cloneVoiceMode, setCloneVoiceMode] = useState('clone') // 'clone' | 'preset'
  const [cloneVoiceModel, setCloneVoiceModel] = useState('speech-2.8-hd')
  const [cloneAudio, setCloneAudio] = useState(null) // { name, dataUrl, duration, extractedFromVideo }
  const [extractingCloneAudio, setExtractingCloneAudio] = useState(false)
  const [clonePresetVoiceId, setClonePresetVoiceId] = useState('Chinese (Mandarin)_News_Anchor')
  const [cloning, setCloning] = useState(false)
  const [cloneError, setCloneError] = useState('')

  // Broadcast creation state
  const [audioSource, setAudioSource] = useState('tts') // 'tts' | 'upload'
  const [script, setScript] = useState('')
  const [speed, setSpeed] = useState(1.0)
  const [voiceModel, setVoiceModel] = useState('speech-2.8-hd')
  const [motionPrompt, setMotionPrompt] = useState('')
  const [directAudio, setDirectAudio] = useState(null) // { name, dataUrl, duration, extractedFromVideo }
  const [extractingDirectAudio, setExtractingDirectAudio] = useState(false)
  const [preview, setPreview] = useState(null) // { previewId, audioUrl, durationSeconds, estimatedVideoCredits, signature }
  const [previewing, setPreviewing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [studioError, setStudioError] = useState('')
  const [studioNotice, setStudioNotice] = useState('')
  const [nowTick, setNowTick] = useState(() => Date.now())

  const cloneVideoInputRef = useRef(null)
  const cloneVideoObjectUrlRef = useRef('')
  const portraitInputRef = useRef(null)
  const sampleAudioInputRef = useRef(null)
  const directAudioInputRef = useRef(null)

  useEffect(() => () => {
    if (cloneVideoObjectUrlRef.current) {
      URL.revokeObjectURL(cloneVideoObjectUrlRef.current)
      cloneVideoObjectUrlRef.current = ''
    }
  }, [])

  const cloneRecorder = useAudioRecorder({
    onRecorded: (item) => {
      setCloneAudio(item)
      setCloneError('')
    },
    onError: setCloneError,
  })

  const directRecorder = useAudioRecorder({
    onRecorded: (item) => {
      setDirectAudio(item)
      setStudioError('')
    },
    onError: setStudioError,
  })

  const userId = user?.id
  useEffect(() => {
    if (!userId) {
      setLoading(false)
      return undefined
    }
    let active = true
    Promise.all([listDigitalHumanAvatars(), listDigitalHumanTasks()])
      .then(([avatarData, taskData]) => {
        if (!active) return
        const nextAvatars = avatarData.avatars || []
        setAvatars(nextAvatars)
        if (avatarData.presetVoices?.length) {
          setPresetVoices(avatarData.presetVoices)
          setClonePresetVoiceId(avatarData.presetVoices[0].id)
        }
        if (avatarData.pricing) setPricing(avatarData.pricing)
        if (avatarData.user && onUserUpdate) onUserUpdate(avatarData.user)
        setTasks(taskData.tasks || [])
        if (nextAvatars.length) {
          setSelectedAvatarId((current) => current || nextAvatars[0].id)
        }
      })
      .catch((error) => {
        if (active) setStudioError(userError(error.message))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [userId, onUserUpdate])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      if (cloneModalOpen && !cloning) setCloneModalOpen(false)
      if (editingAvatar && !savingEdit) setEditingAvatar(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [cloneModalOpen, cloning, editingAvatar, savingEdit])

  const selectedAvatar = useMemo(
    () => avatars.find((item) => item.id === selectedAvatarId) || null,
    [avatars, selectedAvatarId],
  )

  const filteredAvatars = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase()
    return avatars.filter((avatar) => {
      if (libraryScope === 'mine' && !avatar.isOwner) return false
      if (libraryScope === 'team' && avatar.visibility !== 'team') return false
      if (!keyword) return true
      return [avatar.name, avatar.description, avatar.ownerLabel, avatar.voiceLabel]
        .some((field) => String(field || '').toLowerCase().includes(keyword))
    })
  }, [avatars, libraryScope, searchQuery])

  const myAvatarCount = useMemo(() => avatars.filter((a) => a.isOwner).length, [avatars])
  const teamAvatarCount = useMemo(() => avatars.filter((a) => a.visibility === 'team').length, [avatars])

  useEffect(() => {
    if (selectedAvatar?.voiceModel) setVoiceModel(selectedAvatar.voiceModel)
  }, [selectedAvatar?.id, selectedAvatar?.voiceModel])

  // Poll avatars still in 'creating' status
  useEffect(() => {
    const hasCreating = avatars.some((item) => item.status === 'creating')
    if (!hasCreating) return undefined
    const timer = window.setTimeout(async () => {
      try {
        const data = await listDigitalHumanAvatars()
        setAvatars(data.avatars || [])
        if (data.user && onUserUpdate) onUserUpdate(data.user)
      } catch {
        // Keep retrying on next cycle.
      }
    }, 5000)
    return () => window.clearTimeout(timer)
  }, [avatars, onUserUpdate])

  // Poll running video tasks + tick elapsed time every second while tasks are active
  const runningTaskIds = useMemo(
    () => tasks.filter((task) => ACTIVE_TASK_STATUSES.has(task.status)).map((task) => task.id),
    [tasks],
  )

  useEffect(() => {
    if (!runningTaskIds.length) return undefined
    const clock = window.setInterval(() => setNowTick(Date.now()), 1000)
    return () => window.clearInterval(clock)
  }, [runningTaskIds.length])

  const runningTaskIdsKey = runningTaskIds.join(',')
  useEffect(() => {
    if (!runningTaskIdsKey) return undefined
    const ids = runningTaskIdsKey.split(',')
    let cancelled = false
    const timer = window.setTimeout(async () => {
      await Promise.allSettled(ids.map(async (id) => {
        const result = await getDigitalHumanTask(id)
        if (cancelled) return
        if (result.user && onUserUpdate) onUserUpdate(result.user)
        if (result.task) {
          setTasks((current) => current.map((item) => item.id === id ? result.task : item))
        }
      }))
    }, 5000)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [runningTaskIdsKey, onUserUpdate])

  const currentSpeechSignature = useMemo(() => JSON.stringify({
    avatarId: selectedAvatar?.id || '',
    voiceModel,
    speed,
    script: script.trim(),
  }), [selectedAvatar?.id, voiceModel, speed, script])

  const activePreview = preview && preview.signature === currentSpeechSignature ? preview : null

  const estimatedDuration = useMemo(() => {
    if (audioSource === 'upload') return Math.ceil(directAudio?.duration || 0)
    if (activePreview?.durationSeconds) return Math.ceil(activePreview.durationSeconds)
    return estimateScriptSeconds(script, speed)
  }, [audioSource, directAudio?.duration, activePreview?.durationSeconds, script, speed])

  const estimatedVideoCredits = estimatedDuration > 0 ? digitalHumanVideoCreditCost(estimatedDuration) : 0

  function openCloneModal() {
    setCloneError('')
    setCloneModalOpen(true)
  }

  function pickAvatarForBroadcast(avatar) {
    setSelectedAvatarId(avatar.id)
    setView('studio')
    setStudioError('')
  }

  async function handlePortraitFile(file) {
    if (!file || cloning) return
    if (!isSupportedImageFile(file)) {
      setCloneError('请上传 PNG、JPG 或 WebP 格式的人物正面照片')
      return
    }
    try {
      const prepared = await compressImageForUpload(file)
      const dataUrl = await fileToDataUrl(prepared)
      setClonePortrait({ name: prepared.name, dataUrl })
      setCloneError('')
    } catch (error) {
      setCloneError(userError(error.message) || '照片读取失败，请重试')
    }
  }

  async function handleSelectPortrait(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    await handlePortraitFile(file)
  }

  const portraitDropProps = {
    onDragOver: (event) => {
      event.preventDefault()
      if (!cloning) setDraggingPortrait(true)
    },
    onDragLeave: (event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setDraggingPortrait(false)
    },
    onDrop: (event) => {
      event.preventDefault()
      setDraggingPortrait(false)
      const file = event.dataTransfer?.files?.[0]
      if (file) void handlePortraitFile(file)
    },
  }

  async function handleSelectAudioFile(event, target) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const setTargetError = target === 'clone' ? setCloneError : setStudioError
    const setTargetAudio = target === 'clone' ? setCloneAudio : setDirectAudio
    const setExtracting = target === 'clone' ? setExtractingCloneAudio : setExtractingDirectAudio
    const isVideo = isVideoMediaFile(file)
    if (isVideo) {
      if (file.size > 200 * 1024 * 1024) {
        setTargetError('视频文件超过 200MB 上限，请裁剪后再上传提取人声')
        return
      }
      setExtracting(true)
      setTargetError('')
      try {
        const extracted = await extractDigitalHumanAudio(file, target === 'clone' ? 'clone' : 'lipsync')
        setTargetAudio({
          name: extracted.fileName || `${file.name.replace(/\.[^.]+$/, '')}_提取人声.mp3`,
          dataUrl: extracted.audioDataUrl,
          duration: extracted.durationSeconds,
          extractedFromVideo: true,
        })
      } catch (error) {
        setTargetError(userError(error.message) || '视频提取人声失败，请重试')
      } finally {
        setExtracting(false)
      }
      return
    }
    if (file.size > 30 * 1024 * 1024) {
      setTargetError('音频文件超过 30MB，请压缩或裁剪后上传')
      return
    }
    try {
      const dataUrl = await fileToDataUrl(file)
      const duration = await readAudioDuration(dataUrl)
      setTargetAudio({ name: file.name, dataUrl, duration, extractedFromVideo: false })
      setTargetError('')
    } catch (error) {
      setTargetError(userError(error.message) || '音频读取失败，请重试')
    }
  }

  function clearCloneVideo() {
    if (cloneVideoObjectUrlRef.current) {
      URL.revokeObjectURL(cloneVideoObjectUrlRef.current)
      cloneVideoObjectUrlRef.current = ''
    }
    setCloneVideo(null)
    setClonePortrait(null)
    setCloneAudio(null)
  }

  async function handleCloneVideoFile(file) {
    if (!file || cloning) return
    if (!isVideoMediaFile(file)) {
      setCloneError('请上传 MP4、MOV、WebM 等常见视频文件')
      return
    }
    if (file.size > 200 * 1024 * 1024) {
      setCloneError('视频文件超过 200MB 上限，请裁剪后再上传')
      return
    }
    if (cloneVideoObjectUrlRef.current) {
      URL.revokeObjectURL(cloneVideoObjectUrlRef.current)
      cloneVideoObjectUrlRef.current = ''
    }
    const videoUrl = URL.createObjectURL(file)
    cloneVideoObjectUrlRef.current = videoUrl
    setCloneError('')
    setCloneVideo({ name: file.name, url: videoUrl, duration: 0, frameTime: 0 })
    setClonePortrait(null)
    setCloneAudio(null)
    setCloneVoiceMode('clone')
    setExtractingCloneAudio(true)

    const framePromise = seekVideoFrame(videoUrl, null).then((captured) => {
      if (cloneVideoObjectUrlRef.current !== videoUrl) return
      if (captured?.dataUrl) {
        setClonePortrait({ name: `${file.name.replace(/\.[^.]+$/, '')}_形象帧.jpg`, dataUrl: captured.dataUrl })
        setCloneVideo((cur) => cur && cur.url === videoUrl
          ? { ...cur, duration: captured.duration || cur.duration, frameTime: captured.time }
          : cur)
      } else {
        setCloneError('未能从视频读取画面帧，请切换「照片 + 声音」单独上传正面照')
      }
    })

    const audioPromise = extractDigitalHumanAudio(file, 'clone')
      .then((extracted) => {
        if (cloneVideoObjectUrlRef.current !== videoUrl) return
        setCloneAudio({
          name: extracted.fileName || `${file.name.replace(/\.[^.]+$/, '')}_提取人声.mp3`,
          dataUrl: extracted.audioDataUrl,
          duration: extracted.durationSeconds,
          extractedFromVideo: true,
        })
        if (extracted.durationSeconds) {
          setCloneVideo((cur) => cur && cur.url === videoUrl && !cur.duration
            ? { ...cur, duration: extracted.durationSeconds }
            : cur)
        }
      })
      .catch((error) => {
        if (cloneVideoObjectUrlRef.current !== videoUrl) return
        setCloneError(userError(error.message) || '视频提取人声失败，请重试')
      })

    try {
      await Promise.all([framePromise, audioPromise])
    } finally {
      if (cloneVideoObjectUrlRef.current === videoUrl) {
        setExtractingCloneAudio(false)
      }
    }
  }

  async function handleSelectCloneVideo(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    await handleCloneVideoFile(file)
  }

  async function handleChangeVideoFrame(nextTime) {
    const url = cloneVideoObjectUrlRef.current
    if (!url || !cloneVideo) return
    setCloneVideo((cur) => cur ? { ...cur, frameTime: nextTime } : cur)
    const captured = await seekVideoFrame(url, nextTime)
    if (cloneVideoObjectUrlRef.current !== url || !captured?.dataUrl) return
    setClonePortrait({ name: `${cloneVideo.name.replace(/\.[^.]+$/, '')}_形象帧.jpg`, dataUrl: captured.dataUrl })
  }

  const videoDropProps = {
    onDragOver: (event) => {
      event.preventDefault()
      if (!cloning && !extractingCloneAudio) setDraggingVideo(true)
    },
    onDragLeave: (event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setDraggingVideo(false)
    },
    onDrop: (event) => {
      event.preventDefault()
      setDraggingVideo(false)
      const file = event.dataTransfer?.files?.[0]
      if (file) void handleCloneVideoFile(file)
    },
  }

  async function handleCreateAvatar(event) {
    event.preventDefault()
    if (cloning) return
    const name = cloneName.trim() || defaultAvatarName()
    if (!clonePortrait?.dataUrl) {
      setCloneError(cloneInputMode === 'video' ? '请先上传一段参考视频（将自动提取形象和人声）' : '请先上传一张人物正面清晰照片')
      return
    }
    if (cloneVoiceMode === 'clone') {
      if (!cloneAudio?.dataUrl) {
        setCloneError(cloneInputMode === 'video' ? '正在或未能提取视频人声，请稍候或更换视频' : '请上传或录制 10 秒以上的清晰人声音频')
        return
      }
      if (cloneAudio.duration && cloneAudio.duration < 10) {
        setCloneError(`当前音频约 ${Math.floor(cloneAudio.duration)} 秒，音色克隆至少需要 10 秒清晰人声`)
        return
      }
      if (cloneAudio.duration && cloneAudio.duration > 300) {
        setCloneError(`当前音频约 ${Math.floor(cloneAudio.duration)} 秒，音色克隆最长支持 5 分钟（300 秒）`)
        return
      }
    }
    setCloning(true)
    setCloneError('')
    try {
      const result = await createDigitalHumanAvatar({
        name,
        visibility: cloneVisibility,
        portrait: clonePortrait.dataUrl,
        voiceMode: cloneVoiceMode,
        voiceModel: cloneVoiceModel,
        ...(cloneVoiceMode === 'clone'
          ? { sampleAudio: cloneAudio.dataUrl }
          : { presetVoiceId: clonePresetVoiceId }),
      })
      countGeneration('digital-human-clone')
      if (result.user && onUserUpdate) onUserUpdate(result.user)
      if (result.avatar) {
        setAvatars((current) => [result.avatar, ...current])
        setSelectedAvatarId(result.avatar.id)
      }
      setCloneName('')
      setCloneVisibility('private')
      clearCloneVideo()
      setCloneModalOpen(false)
      setStudioNotice(
        result.avatar?.status === 'creating'
          ? '已加入数字人库，音色正在云端完成最后训练（约 10–30 秒），就绪后即可直接口播。'
          : '已克隆并保存到数字人库！现在可以随时选用它生成口播视频。',
      )
    } catch (error) {
      const friendly = userError(error.message)
      const detail = String(error.rawError || error.message || '').trim().slice(0, 180)
      setCloneError(
        friendly === '操作未完成，请稍后重试；若持续失败，请联系管理员' && detail
          ? `克隆失败：${detail}${error.status ? ` (HTTP ${error.status})` : ''}`
          : friendly,
      )
    } finally {
      setCloning(false)
    }
  }

  async function handleToggleVisibility(avatar, event) {
    event?.stopPropagation?.()
    const nextVisibility = avatar.visibility === 'team' ? 'private' : 'team'
    try {
      const result = await updateDigitalHumanAvatar(avatar.id, { visibility: nextVisibility })
      if (result.avatar) {
        setAvatars((current) => current.map((item) => item.id === avatar.id ? result.avatar : item))
      }
      setStudioNotice(
        nextVisibility === 'team'
          ? `「${avatar.name}」已共享至团队数字人库，团队成员现在可以直接选用口播。`
          : `「${avatar.name}」已设为仅自己可见。`,
      )
    } catch (error) {
      setStudioError(userError(error.message))
    }
  }

  async function handleSaveEdit(event) {
    event.preventDefault()
    if (!editingAvatar || savingEdit) return
    const cleanName = editingAvatar.name.trim()
    if (!cleanName) { setEditError('数字人名称不能为空'); return }
    setSavingEdit(true)
    setEditError('')
    try {
      const result = await updateDigitalHumanAvatar(editingAvatar.id, {
        name: cleanName,
        description: editingAvatar.description.trim(),
        visibility: editingAvatar.visibility,
      })
      if (result.avatar) {
        setAvatars((current) => current.map((item) => item.id === editingAvatar.id ? result.avatar : item))
      }
      setEditingAvatar(null)
    } catch (error) {
      setEditError(userError(error.message))
    } finally {
      setSavingEdit(false)
    }
  }

  async function handleDeleteAvatar(avatar, event) {
    event?.stopPropagation?.()
    if (!window.confirm(`确定从数字人库删除「${avatar.name}」吗？已生成的历史视频不会被删除。`)) return
    try {
      await deleteDigitalHumanAvatar(avatar.id)
      setAvatars((current) => {
        const next = current.filter((item) => item.id !== avatar.id)
        if (selectedAvatarId === avatar.id) setSelectedAvatarId(next[0]?.id || '')
        return next
      })
    } catch (error) {
      setStudioError(userError(error.message))
    }
  }

  async function handlePreviewSpeech() {
    if (previewing || !selectedAvatar) return
    if (selectedAvatar.status !== 'ready') {
      setStudioError(selectedAvatar.status === 'creating' ? '该数字人音色仍在训练中，请稍候片刻再试听' : '该数字人音色不可用，请重新创建')
      return
    }
    if (!script.trim()) {
      setStudioError('请先输入要试听的口播文案')
      return
    }
    setPreviewing(true)
    setStudioError('')
    setStudioNotice('')
    try {
      const result = await previewDigitalHumanSpeech({
        avatarId: selectedAvatar.id,
        voiceModel,
        script: script.trim(),
        speed,
      })
      if (result.user && onUserUpdate) onUserUpdate(result.user)
      setPreview({
        previewId: result.previewId,
        audioUrl: result.audioUrl,
        durationSeconds: result.durationSeconds,
        estimatedVideoCredits: result.estimatedVideoCredits,
        signature: currentSpeechSignature,
      })
    } catch (error) {
      setStudioError(userError(error.message))
    } finally {
      setPreviewing(false)
    }
  }

  async function handleGenerateVideo() {
    if (submitting || !selectedAvatar) return
    if (audioSource === 'tts') {
      if (selectedAvatar.status !== 'ready') {
        setStudioError(selectedAvatar.status === 'creating' ? '该数字人音色仍在训练中，请稍候再试' : '该数字人音色克隆失败，请重新创建')
        return
      }
      if (!script.trim()) {
        setStudioError('请先输入口播文案')
        return
      }
    } else if (!directAudio?.dataUrl) {
      setStudioError('请先上传或录制一段配音音频')
      return
    }
    setSubmitting(true)
    setStudioError('')
    setStudioNotice('')
    try {
      const result = await createDigitalHumanTask({
        avatarId: selectedAvatar.id,
        audioSource,
        ...(audioSource === 'tts'
          ? {
            script: script.trim(),
            voiceModel,
            speed,
            previewId: activePreview?.previewId || null,
          }
          : { directAudio: directAudio.dataUrl }),
        motionPrompt: motionPrompt.trim(),
      })
      countGeneration('digital-human-video')
      if (result.user && onUserUpdate) onUserUpdate(result.user)
      if (result.task) {
        setTasks((current) => [result.task, ...current])
      }
      setStudioNotice('口播视频任务已提交！对口型渲染通常需要 8–10 分钟，完成后会自动出现在下方列表，失败自动退回积分。')
    } catch (error) {
      setStudioError(userError(error.message))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDeleteTask(task) {
    if (!window.confirm('确定删除这条口播视频记录吗？')) return
    try {
      await deleteDigitalHumanTask(task.id)
      setTasks((current) => current.filter((item) => item.id !== task.id))
    } catch (error) {
      setStudioError(userError(error.message))
    }
  }

  if (!user) {
    return (
      <section className="dh-workspace" aria-label="数字人口播工作台">
        <div className="dh-card" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center', padding: 32 }}>
          <h2 style={{ margin: '0 0 8px' }}>登录后使用数字人与数字人库</h2>
          <p style={{ margin: '0 0 18px', color: 'var(--dp-secondary)', fontSize: 13.5, lineHeight: 1.6 }}>
            上传人物正面照与 10 秒以上清晰人声，即可克隆并沉淀到个人或团队数字人库，随时选用生成口播视频。
          </p>
          <button type="button" className="dh-primary-btn" onClick={onLogin}>
            <Icon name="lock" size={15}/>
            立即登录
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="dh-workspace" aria-label="数字人口播工作台">
      <div className="dh-shell">
        <div className="dh-topbar">
          <div className="dh-view-tabs" role="tablist" aria-label="数字人功能视图">
            <button
              type="button"
              role="tab"
              aria-selected={view === 'library'}
              className={view === 'library' ? 'active' : ''}
              onClick={() => setView('library')}
            >
              <Icon name="person" size={15}/>
              数字人库
              <span className="dh-count-pill">{avatars.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'studio'}
              className={view === 'studio' ? 'active' : ''}
              onClick={() => setView('studio')}
            >
              <Icon name="video" size={15}/>
              口播制作
              {runningTaskIds.length > 0 && <span className="dh-count-pill">{runningTaskIds.length} 进行中</span>}
            </button>
            {canUsePropertyBeta && (
              <button
                type="button"
                role="tab"
                aria-selected={view === 'property'}
                className={view === 'property' ? 'active' : ''}
                onClick={() => setView('property')}
              >
                <Icon name="spark" size={15}/>
                房源口播成片
                <span className="dh-count-pill">内测</span>
              </button>
            )}
          </div>
          <button type="button" className="dh-primary-btn" onClick={openCloneModal}>
            <Icon name="plus" size={15}/>
            克隆新数字人
          </button>
        </div>

        {studioNotice && view === 'library' && (
          <div className="dh-alert is-info" role="status" style={{ marginTop: 0 }}>{studioNotice}</div>
        )}
        {studioError && view === 'library' && (
          <div className="dh-alert is-error" role="alert" style={{ marginTop: 0 }}>{studioError}</div>
        )}

        {view === 'property' && canUsePropertyBeta ? (
          <DigitalHumanProperty
            avatars={avatars}
            selectedAvatarId={selectedAvatarId}
            onSelectAvatar={setSelectedAvatarId}
            onUserUpdate={onUserUpdate}
          />
        ) : view === 'library' ? (
          <div className="dh-card">
            <div className="dh-library-toolbar">
              <div className="dh-tabs" role="tablist" aria-label="数字人库分类">
                <button
                  type="button"
                  role="tab"
                  aria-selected={libraryScope === 'all'}
                  className={libraryScope === 'all' ? 'active' : ''}
                  onClick={() => setLibraryScope('all')}
                >
                  全部（{avatars.length}）
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={libraryScope === 'mine'}
                  className={libraryScope === 'mine' ? 'active' : ''}
                  onClick={() => setLibraryScope('mine')}
                >
                  我的数字人（{myAvatarCount}）
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={libraryScope === 'team'}
                  className={libraryScope === 'team' ? 'active' : ''}
                  onClick={() => setLibraryScope('team')}
                >
                  团队共享（{teamAvatarCount}）
                </button>
              </div>
              <div className="dh-search-wrap">
                <Icon name="search" size={15}/>
                <input
                  className="dh-search-input"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="搜索数字人名称、角色或创建人…"
                  aria-label="搜索数字人"
                />
              </div>
            </div>

            {loading ? (
              <div className="dh-empty">正在加载数字人库…</div>
            ) : filteredAvatars.length === 0 ? (
              <div className="dh-empty">
                {avatars.length === 0 ? (
                  <>
                    数字人库还没有形象。<br/>
                    点击右上角「克隆新数字人」，上传正面照片和 10 秒以上清晰人声，即可保存并随时复用（也支持一键共享给团队使用）。
                    <div style={{ marginTop: 14 }}>
                      <button type="button" className="dh-primary-btn" onClick={openCloneModal}>
                        <Icon name="plus" size={15}/>
                        立即克隆第一个数字人
                      </button>
                    </div>
                  </>
                ) : (
                  '当前筛选条件下暂无匹配的数字人形象。'
                )}
              </div>
            ) : (
              <div className="dh-library-grid">
                {filteredAvatars.map((avatar) => {
                  const status = avatarStatusMeta(avatar)
                  const isSelected = avatar.id === selectedAvatarId
                  return (
                    <article key={avatar.id} className={`dh-lib-card ${isSelected ? 'active' : ''}`}>
                      <div className="dh-lib-cover">
                        <img src={avatar.portraitUrl} alt={avatar.name}/>
                        <div className="dh-lib-cover-badges">
                          <span className={`dh-badge ${avatar.visibility === 'team' ? 'is-team' : 'is-private'}`}>
                            {avatar.visibility === 'team' ? '团队共享' : '仅自己可见'}
                          </span>
                          <span className={`dh-badge ${status.cls}`}>{status.text}</span>
                        </div>
                      </div>
                      <div className="dh-lib-body">
                        <div className="dh-lib-title">
                          <b title={avatar.name}>{avatar.name}</b>
                        </div>
                        {avatar.description && <p className="dh-lib-desc">{avatar.description}</p>}
                        <div className="dh-lib-meta">
                          <span>创建人：{avatar.ownerLabel}</span>
                          <span>· {avatar.voiceModel === 'speech-2.8-turbo' ? '极速音色' : '高清音色'}</span>
                          {avatar.sampleDurationSeconds ? <span>· 样本 {formatDuration(avatar.sampleDurationSeconds)}</span> : null}
                        </div>
                        {avatar.sampleAudioUrl && (
                          <audio className="dh-lib-audio" controls src={avatar.sampleAudioUrl} preload="none"/>
                        )}
                      </div>
                      <div className="dh-lib-foot">
                        <button
                          type="button"
                          className="dh-primary-btn"
                          onClick={() => pickAvatarForBroadcast(avatar)}
                        >
                          <Icon name="video" size={14}/>
                          去口播
                        </button>
                        {avatar.canManage && (
                          <>
                            <button
                              type="button"
                              className="dh-ghost-btn is-compact"
                              title={avatar.visibility === 'team' ? '改为仅自己可见' : '共享给团队成员选用'}
                              onClick={(event) => handleToggleVisibility(avatar, event)}
                            >
                              {avatar.visibility === 'team' ? '取消共享' : '共享团队'}
                            </button>
                            <button
                              type="button"
                              className="dh-icon-btn"
                              title="编辑信息"
                              aria-label={`编辑数字人 ${avatar.name}`}
                              onClick={() => {
                                setEditError('')
                                setEditingAvatar({
                                  id: avatar.id,
                                  name: avatar.name,
                                  description: avatar.description || '',
                                  visibility: avatar.visibility,
                                })
                              }}
                            >
                              <Icon name="edit" size={14}/>
                            </button>
                            <button
                              type="button"
                              className="dh-icon-btn is-danger"
                              title="删除数字人"
                              aria-label={`删除数字人 ${avatar.name}`}
                              onClick={(event) => handleDeleteAvatar(avatar, event)}
                            >
                              <Icon name="trash" size={14}/>
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="dh-grid">
            {/* Left column: Quick Digital Human Library Picker */}
            <div className="dh-card">
              <div className="dh-card-head">
                <div>
                  <h2>数字人库</h2>
                  <small>点击选择要出镜口播的数字人</small>
                </div>
                <button type="button" className="dh-ghost-btn is-compact" onClick={() => setView('library')}>
                  管理库
                </button>
              </div>

              <div className="dh-picker-controls">
                <div className="dh-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={libraryScope === 'all'}
                    className={libraryScope === 'all' ? 'active' : ''}
                    onClick={() => setLibraryScope('all')}
                  >
                    全部
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={libraryScope === 'mine'}
                    className={libraryScope === 'mine' ? 'active' : ''}
                    onClick={() => setLibraryScope('mine')}
                  >
                    我的
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={libraryScope === 'team'}
                    className={libraryScope === 'team' ? 'active' : ''}
                    onClick={() => setLibraryScope('team')}
                  >
                    团队共享
                  </button>
                </div>
                <div className="dh-search-wrap" style={{ maxWidth: 'none' }}>
                  <Icon name="search" size={14}/>
                  <input
                    className="dh-search-input"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="快速筛选数字人…"
                    aria-label="筛选数字人"
                  />
                </div>
              </div>

              {loading ? (
                <div className="dh-empty">正在加载数字人库…</div>
              ) : filteredAvatars.length === 0 ? (
                <div className="dh-empty">
                  暂无可选数字人。
                  <div style={{ marginTop: 10 }}>
                    <button type="button" className="dh-primary-btn" onClick={openCloneModal}>
                      <Icon name="plus" size={14}/>
                      克隆新数字人
                    </button>
                  </div>
                </div>
              ) : (
                <div className="dh-avatar-list">
                  {filteredAvatars.map((avatar) => {
                    const status = avatarStatusMeta(avatar)
                    const isSelected = avatar.id === selectedAvatarId
                    return (
                      <div
                        key={avatar.id}
                        className={`dh-avatar-item ${isSelected ? 'active' : ''}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedAvatarId(avatar.id)}
                        onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedAvatarId(avatar.id) } }}
                      >
                        <img src={avatar.portraitUrl} alt={avatar.name}/>
                        <div className="dh-avatar-body">
                          <div className="dh-avatar-title">
                            <b>{avatar.name}</b>
                            <span className={`dh-badge ${status.cls}`}>{status.text}</span>
                          </div>
                          <div className="dh-avatar-meta">
                            <span>{avatar.visibility === 'team' ? '团队共享' : '个人'}</span>
                            <span>· {avatar.ownerLabel}</span>
                          </div>
                          {avatar.description && (
                            <div className="dh-avatar-meta" style={{ opacity: .85 }}>
                              <span>{avatar.description}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              <div className="dh-picker-footer">
                <span className="dh-field-hint">共 {avatars.length} 个可用数字人</span>
                <button type="button" className="dh-ghost-btn is-compact" onClick={openCloneModal}>
                  <Icon name="plus" size={13}/>
                  新增数字人
                </button>
              </div>
            </div>

            {/* Right column: Oral Broadcast Composer + Task History */}
            <div className="dh-main-stack">
              <div className="dh-card">
                <div className="dh-card-head">
                  <div>
                    <h2>口播视频制作</h2>
                    <small>输入口播文案或直接上传配音，自动驱动数字人对口型</small>
                  </div>
                  <div className="dh-tabs" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={audioSource === 'tts'}
                      className={audioSource === 'tts' ? 'active' : ''}
                      onClick={() => { setAudioSource('tts'); setStudioError('') }}
                    >
                      文字转口播
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={audioSource === 'upload'}
                      className={audioSource === 'upload' ? 'active' : ''}
                      onClick={() => { setAudioSource('upload'); setStudioError('') }}
                    >
                      直接上传配音
                    </button>
                  </div>
                </div>

                {selectedAvatar ? (
                  <div className="dh-selected-bar">
                    <div className="dh-selected-info">
                      <img src={selectedAvatar.portraitUrl} alt={selectedAvatar.name}/>
                      <div>
                        <b>{selectedAvatar.name}</b>
                        <span>
                          {selectedAvatar.mode === 'cloned'
                            ? '使用该人物专属克隆音色进行口播'
                            : `使用内置音色：${selectedAvatar.voiceLabel || '中文主播'}`}
                          {selectedAvatar.visibility === 'team' ? ' · 来自团队共享库' : ''}
                        </span>
                      </div>
                    </div>
                    <span className={`dh-badge ${avatarStatusMeta(selectedAvatar).cls}`}>
                      {avatarStatusMeta(selectedAvatar).text}
                    </span>
                  </div>
                ) : (
                  <div className="dh-empty" style={{ marginBottom: 14 }}>
                    请先从左侧数字人库选择一个形象，或点击右上角「克隆新数字人」。
                  </div>
                )}

                {audioSource === 'tts' ? (
                  <div className="dh-field" style={{ gap: 12 }}>
                    <div className="dh-field">
                      <label htmlFor="dh-script-input">
                        <span>口播文案</span>
                        <span className="dh-field-hint">
                          {script.trim().length} / 1000 字
                          {estimatedDuration > 0 ? ` · 预计约 ${formatDuration(estimatedDuration)}` : ''}
                        </span>
                      </label>
                      <textarea
                        id="dh-script-input"
                        className="dh-textarea"
                        maxLength={1000}
                        value={script}
                        onChange={(event) => { setScript(event.target.value); setStudioError('') }}
                        placeholder="输入你想让数字人播报的口播稿，例如：大家好，欢迎来到我们的品牌焕新分享会，今天为大家介绍三项贴心社区服务……"
                        disabled={submitting}
                      />
                    </div>

                    <div className="dh-controls-row">
                      <div className="dh-field">
                        <label htmlFor="dh-speed-select"><span>语速调节</span></label>
                        <select
                          id="dh-speed-select"
                          className="dh-select"
                          value={speed}
                          onChange={(event) => setSpeed(Number(event.target.value))}
                          disabled={submitting || previewing}
                        >
                          {SPEED_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                          ))}
                        </select>
                      </div>

                      <div className="dh-field">
                        <label htmlFor="dh-voice-model-select"><span>合成音质</span></label>
                        <select
                          id="dh-voice-model-select"
                          className="dh-select"
                          value={voiceModel}
                          onChange={(event) => setVoiceModel(event.target.value)}
                          disabled={submitting || previewing}
                        >
                          {VOICE_MODEL_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {activePreview && (
                      <div className="dh-audio-preview">
                        <div className="dh-audio-preview-top">
                          <span>克隆配音试听已生成（生成视频将直接复用本段音频）</span>
                          <span>实际时长 {formatDuration(activePreview.durationSeconds)} · 预计视频 {activePreview.estimatedVideoCredits} 积分</span>
                        </div>
                        <audio controls src={activePreview.audioUrl} preload="metadata"/>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="dh-field">
                    <span className="dh-field-label">
                      <span>口播配音文件</span>
                      <span className="dh-field-hint">支持音频或视频（自动提取人声，不保留原视频），最长 3 分钟</span>
                    </span>
                    <input
                      ref={directAudioInputRef}
                      type="file"
                      hidden
                      accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.webm,.mp4,.mov,.m4v,.mkv,.avi"
                      onChange={(event) => handleSelectAudioFile(event, 'direct')}
                    />
                    <div className="dh-audio-actions">
                      <button
                        type="button"
                        className="dh-ghost-btn"
                        onClick={() => directAudioInputRef.current?.click()}
                        disabled={submitting || extractingDirectAudio || directRecorder.recording}
                      >
                        <Icon name="upload" size={14}/>
                        {extractingDirectAudio ? '正在从视频提取人声…' : '上传音频 / 视频'}
                      </button>
                      <button
                        type="button"
                        className={`dh-ghost-btn dh-record-btn ${directRecorder.recording ? 'is-recording' : ''}`}
                        onClick={directRecorder.toggle}
                        disabled={submitting || extractingDirectAudio}
                      >
                        <Icon name={directRecorder.recording ? 'x' : 'spark'} size={14}/>
                        {directRecorder.recording ? `停止录音 ${formatClock(directRecorder.seconds)}` : '麦克风直接录制口播'}
                      </button>
                    </div>
                    {directAudio && (
                      <div className="dh-audio-preview">
                        <div className="dh-audio-preview-top">
                          <span>{directAudio.name}{directAudio.extractedFromVideo ? ' · 已丢弃原视频仅留音源' : ''}</span>
                          <span>{directAudio.duration ? `时长 ${formatDuration(directAudio.duration)}` : '已就绪'}</span>
                        </div>
                        <audio controls src={directAudio.dataUrl} preload="metadata"/>
                      </div>
                    )}
                  </div>
                )}

                <div className="dh-field" style={{ marginTop: 12 }}>
                  <label htmlFor="dh-motion-prompt">
                    <span>表情与动作描述（选填）</span>
                    <span className="dh-field-hint">留空则默认自然微笑稳重口播</span>
                  </label>
                  <input
                    id="dh-motion-prompt"
                    className="dh-input"
                    maxLength={500}
                    value={motionPrompt}
                    onChange={(event) => setMotionPrompt(event.target.value)}
                    placeholder="例如：自然微笑面对镜头讲解，轻微点头，不要过多手部动作"
                    disabled={submitting}
                  />
                </div>

                {studioError && <div className="dh-alert is-error" role="alert">{studioError}</div>}
                {studioNotice && <div className="dh-alert is-info" role="status">{studioNotice}</div>}

                <div className="dh-submit-bar">
                  <div className="dh-cost-note">
                    按输入音频实际时长计费：{pricing.videoCreditsPerSecond} 积分 / 秒
                    {estimatedVideoCredits > 0 ? `（本次预计约 ${estimatedVideoCredits} 积分）` : ''}
                    <br/>
                    数字人对口型预计需 8–10 分钟，失败自动全额退回积分。
                  </div>
                  <div className="dh-submit-actions">
                    {audioSource === 'tts' && (
                      <button
                        type="button"
                        className="dh-ghost-btn"
                        onClick={handlePreviewSpeech}
                        disabled={!selectedAvatar || selectedAvatar.status !== 'ready' || !script.trim() || previewing || submitting}
                      >
                        {previewing ? '合成配音中…' : `试听配音（${pricing.speechCredits} 积分）`}
                      </button>
                    )}
                    <button
                      type="button"
                      className="dh-primary-btn"
                      onClick={handleGenerateVideo}
                      disabled={
                        !selectedAvatar
                        || submitting
                        || previewing
                        || extractingDirectAudio
                        || (audioSource === 'tts' && (selectedAvatar.status !== 'ready' || !script.trim()))
                        || (audioSource === 'upload' && !directAudio?.dataUrl)
                      }
                    >
                      <Icon name="video" size={15}/>
                      {submitting
                        ? '正在提交口播任务…'
                        : estimatedVideoCredits > 0
                          ? `生成口播视频（约 ${estimatedVideoCredits} 积分）`
                          : '生成口播视频'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="dh-card">
                <div className="dh-card-head">
                  <div>
                    <h2>口播作品记录</h2>
                    <small>进行中的任务每 5 秒自动刷新进度</small>
                  </div>
                </div>

                {tasks.length === 0 ? (
                  <div className="dh-empty">
                    还没有生成过数字人口播视频。完成上方文案后点击「生成口播视频」即可开始。
                  </div>
                ) : (
                  <div className="dh-task-list">
                    {tasks.map((task) => {
                      const status = taskStatusMeta(task)
                      const elapsedSec = Math.max(0, Math.floor((nowTick - (task.createdAt || nowTick)) / 1000))
                      return (
                        <article key={task.id} className="dh-task-card">
                          <div className="dh-task-head">
                            <b>{task.avatarName}</b>
                            <span className={`dh-badge ${status.cls}`}>{status.text}</span>
                          </div>
                          <div className="dh-task-media">
                            {task.status === 'COMPLETED' && task.videoUrl ? (
                              <video controls playsInline poster={task.portraitUrl || undefined} src={task.videoUrl}/>
                            ) : (
                              <div className="dh-task-pending">
                                {task.portraitUrl && <img src={task.portraitUrl} alt={task.avatarName}/>}
                                <div className="dh-task-pending-inner">
                                  {ACTIVE_TASK_STATUSES.has(task.status) && <span className="dh-spinner" role="status" aria-label="生成中"/>}
                                  <b>{task.status === 'FAILED' ? '生成失败' : '正在生成数字人口播视频…'}</b>
                                  <span>
                                    {task.status === 'FAILED'
                                      ? (task.error || '请稍后重试')
                                      : `已用时 ${formatDuration(elapsedSec)} · 预计约 10 分钟`}
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>
                          {task.script && <p className="dh-task-script">{task.script}</p>}
                          <div className="dh-task-foot">
                            <span>
                              {task.audioDurationSeconds ? `音频 ${formatDuration(task.audioDurationSeconds)}` : '口播视频'}
                              {task.refunded ? ' · 积分已退回' : task.chargedCredits ? ` · ${task.chargedCredits} 积分` : ''}
                            </span>
                            <div className="dh-task-actions">
                              {task.status === 'COMPLETED' && task.videoUrl && (
                                <a
                                  className="dh-link-btn"
                                  href={task.videoUrl}
                                  download={`${task.avatarName || '数字人口播'}.mp4`}
                                >
                                  <Icon name="download" size={13}/>
                                  下载
                                </a>
                              )}
                              {task.status === 'FAILED' && task.script && (
                                <button
                                  type="button"
                                  className="dh-link-btn"
                                  onClick={() => {
                                    setAudioSource('tts')
                                    setScript(task.script)
                                    if (task.avatarId) setSelectedAvatarId(task.avatarId)
                                  }}
                                >
                                  <Icon name="redo" size={13}/>
                                  重写
                                </button>
                              )}
                              <button
                                type="button"
                                className="dh-icon-btn is-danger"
                                title="删除记录"
                                aria-label="删除口播任务"
                                onClick={() => handleDeleteTask(task)}
                              >
                                <Icon name="trash" size={14}/>
                              </button>
                            </div>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Clone New Digital Human Modal */}
      {cloneModalOpen && (
        <div
          className="dh-modal-scrim"
          onMouseDown={(event) => { if (event.target === event.currentTarget && !cloning) setCloneModalOpen(false) }}
        >
          <form className="dh-modal" role="dialog" aria-modal="true" aria-label="克隆新数字人" onSubmit={handleCreateAvatar}>
            <div className="dh-modal-head">
              <h3>克隆新数字人</h3>
              <button
                type="button"
                className="dh-icon-btn"
                aria-label="关闭弹窗"
                disabled={cloning}
                onClick={() => setCloneModalOpen(false)}
              >
                <Icon name="x" size={15}/>
              </button>
            </div>

            <div className="dh-tabs" role="tablist" aria-label="创建方式">
              <button
                type="button"
                role="tab"
                aria-selected={cloneInputMode === 'video'}
                className={cloneInputMode === 'video' ? 'active' : ''}
                onClick={() => { setCloneInputMode('video'); setCloneVoiceMode('clone'); setCloneError('') }}
                disabled={cloning || extractingCloneAudio}
              >
                上传视频（推荐）
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={cloneInputMode === 'manual'}
                className={cloneInputMode === 'manual' ? 'active' : ''}
                onClick={() => { setCloneInputMode('manual'); setCloneError('') }}
                disabled={cloning || extractingCloneAudio}
              >
                照片 + 声音
              </button>
            </div>

            {cloneInputMode === 'video' ? (
              <div className="dh-field">
                <input
                  ref={cloneVideoInputRef}
                  type="file"
                  hidden
                  accept="video/*,.mp4,.mov,.m4v,.mkv,.avi,.webm"
                  onChange={handleSelectCloneVideo}
                />
                {!cloneVideo ? (
                  <label
                    {...videoDropProps}
                    className={`dh-video-dropzone${draggingVideo ? ' is-dragging' : ''}`}
                    onClick={(event) => {
                      if (cloning || extractingCloneAudio) { event.preventDefault(); return }
                      event.preventDefault()
                      cloneVideoInputRef.current?.click()
                    }}
                  >
                    <span className="dh-video-drop-icon" aria-hidden="true">
                      <Icon name="upload" size={20}/>
                    </span>
                    <strong>点击或拖拽上传一段正面口播视频</strong>
                    <small>自动截取形象照并提取人声（10 秒 – 5 分钟），不保留原视频</small>
                  </label>
                ) : (
                  <div className="dh-video-extracted">
                    <div className="dh-portrait-pill">
                      <button
                        type="button"
                        className="dh-portrait-slot"
                        aria-label="预览提取的形象帧"
                        disabled={!clonePortrait?.dataUrl}
                        onClick={() => clonePortrait?.dataUrl && setPreviewImageUrl(clonePortrait.dataUrl)}
                      >
                        {clonePortrait?.dataUrl ? (
                          <img src={clonePortrait.dataUrl} alt="提取的人物形象帧"/>
                        ) : (
                          <span className="dh-spinner" role="status" aria-label="提取画面中"/>
                        )}
                      </button>
                      <div className="dh-portrait-meta">
                        <strong>{cloneVideo.name}</strong>
                        <small>
                          {extractingCloneAudio
                            ? '正在提取形象照和人声…'
                            : '已自动提取形象和人声 · 点击左侧头像可放大'}
                        </small>
                        {cloneVideo.duration > 0.5 && (
                          <div className="dh-frame-picker">
                            <span>换一帧</span>
                            <input
                              type="range"
                              className="dh-frame-slider"
                              min={0}
                              max={Math.max(0.1, Number((cloneVideo.duration - 0.1).toFixed(1)))}
                              step={0.1}
                              value={Math.min(cloneVideo.frameTime || 0, Math.max(0.1, cloneVideo.duration - 0.1))}
                              disabled={cloning}
                              onChange={(event) => void handleChangeVideoFrame(Number(event.target.value))}
                            />
                            <span>{formatClock(cloneVideo.frameTime)}</span>
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        className="dh-portrait-replace"
                        style={{ border: 0, background: 'transparent', padding: 0, alignSelf: 'flex-start' }}
                        disabled={cloning || extractingCloneAudio}
                        onClick={() => cloneVideoInputRef.current?.click()}
                      >
                        更换
                      </button>
                    </div>
                    {cloneAudio && (
                      <div className="dh-audio-preview">
                        <div className="dh-audio-preview-top">
                          <span>已提取人声 · 原视频不入库</span>
                          <span>{cloneAudio.duration ? `时长 ${formatDuration(cloneAudio.duration)}` : '已就绪'}</span>
                        </div>
                        <audio controls src={cloneAudio.dataUrl} preload="metadata"/>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="dh-field">
                  <span className="dh-field-label">
                    <span>正面清晰照片</span>
                    <span className="dh-field-hint">支持 JPG / PNG / WebP</span>
                  </span>
                  <input
                    ref={portraitInputRef}
                    type="file"
                    hidden
                    accept="image/png,image/jpeg,image/webp,image/*"
                    onChange={handleSelectPortrait}
                  />
                  {clonePortrait?.dataUrl ? (
                    <div {...portraitDropProps} className={`dh-portrait-pill${draggingPortrait ? ' is-dragging' : ''}`}>
                      <button
                        type="button"
                        className="dh-portrait-slot"
                        aria-label="预览已上传的人物正面照"
                        onClick={() => setPreviewImageUrl(clonePortrait.dataUrl)}
                      >
                        <img src={clonePortrait.dataUrl} alt="已上传的人物正面照"/>
                      </button>
                      <div className="dh-portrait-meta">
                        <strong>已上传正面形象照</strong>
                        <small>点击预览 · 支持拖拽或点击更换</small>
                        <button
                          type="button"
                          className="dh-portrait-replace"
                          style={{ border: 0, background: 'transparent', padding: 0 }}
                          disabled={cloning}
                          onClick={() => portraitInputRef.current?.click()}
                        >
                          重新选择照片
                        </button>
                      </div>
                      <button
                        type="button"
                        className="dh-portrait-remove"
                        aria-label="移除正面照"
                        title="移除正面照"
                        disabled={cloning}
                        onClick={() => { setClonePortrait(null); setCloneError('') }}
                      >
                        ×
                      </button>
                    </div>
                  ) : (
                    <label
                      {...portraitDropProps}
                      className={`dh-portrait-dropzone${draggingPortrait ? ' is-dragging' : ''}`}
                      onClick={(event) => {
                        if (cloning) { event.preventDefault(); return }
                        event.preventDefault()
                        portraitInputRef.current?.click()
                      }}
                    >
                      <span className="dh-portrait-slot" aria-hidden="true">＋</span>
                      <span className="dh-portrait-meta">
                        <strong>上传人物正面照</strong>
                        <small>点击选择或拖拽正面照（建议正脸平视、五官无遮挡）</small>
                      </span>
                    </label>
                  )}
                </div>

                <div className="dh-field">
                  <span className="dh-field-label">
                    <span>声音来源</span>
                  </span>
                  <div className="dh-tabs" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={cloneVoiceMode === 'clone'}
                      className={cloneVoiceMode === 'clone' ? 'active' : ''}
                      onClick={() => setCloneVoiceMode('clone')}
                      disabled={cloning}
                    >
                      声音克隆（推荐）
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={cloneVoiceMode === 'preset'}
                      className={cloneVoiceMode === 'preset' ? 'active' : ''}
                      onClick={() => setCloneVoiceMode('preset')}
                      disabled={cloning}
                    >
                      内置中文音色
                    </button>
                  </div>
                </div>

                {cloneVoiceMode === 'clone' ? (
                  <div className="dh-field">
                    <span className="dh-field-label">
                      <span>人声克隆样本</span>
                      <span className="dh-field-hint">10 秒 – 5 分钟</span>
                    </span>
                    <input
                      ref={sampleAudioInputRef}
                      type="file"
                      hidden
                      accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.webm,.mp4,.mov,.m4v,.mkv,.avi"
                      onChange={(event) => handleSelectAudioFile(event, 'clone')}
                    />
                    <div className="dh-audio-actions">
                      <button
                        type="button"
                        className="dh-ghost-btn"
                        onClick={() => sampleAudioInputRef.current?.click()}
                        disabled={cloning || extractingCloneAudio || cloneRecorder.recording}
                      >
                        <Icon name="upload" size={14}/>
                        {extractingCloneAudio ? '正在从视频提取人声…' : '上传音频 / 视频'}
                      </button>
                      <button
                        type="button"
                        className={`dh-ghost-btn dh-record-btn ${cloneRecorder.recording ? 'is-recording' : ''}`}
                        onClick={cloneRecorder.toggle}
                        disabled={cloning || extractingCloneAudio}
                      >
                        <Icon name={cloneRecorder.recording ? 'x' : 'spark'} size={14}/>
                        {cloneRecorder.recording ? `停止录音 ${formatClock(cloneRecorder.seconds)}` : '麦克风现场录制'}
                      </button>
                    </div>
                    {cloneAudio && (
                      <div className="dh-audio-preview">
                        <div className="dh-audio-preview-top">
                          <span>{cloneAudio.name}{cloneAudio.extractedFromVideo ? ' · 已丢弃原视频仅留音源' : ''}</span>
                          <span>{cloneAudio.duration ? `时长 ${formatDuration(cloneAudio.duration)}` : '已就绪'}</span>
                        </div>
                        <audio controls src={cloneAudio.dataUrl} preload="metadata"/>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="dh-field">
                    <label htmlFor="dh-preset-voice">
                      <span>选择内置中文音色</span>
                      <span className="dh-field-hint">创建不扣积分</span>
                    </label>
                    <select
                      id="dh-preset-voice"
                      className="dh-select"
                      value={clonePresetVoiceId}
                      onChange={(event) => setClonePresetVoiceId(event.target.value)}
                      disabled={cloning}
                    >
                      {presetVoices.map((voice) => (
                        <option key={voice.id} value={voice.id}>{voice.label} · {voice.desc}</option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            )}

            <div className="dh-field">
              <label htmlFor="dh-avatar-name">
                <span>名称（选填）</span>
                <span className="dh-field-hint">留空自动命名</span>
              </label>
              <input
                id="dh-avatar-name"
                className="dh-input"
                maxLength={40}
                value={cloneName}
                onChange={(event) => setCloneName(event.target.value)}
                placeholder="例如：郑老师（不填会自动生成）"
                disabled={cloning}
              />
            </div>

            {cloneVoiceMode === 'clone' && (
              <div className="dh-field">
                <label htmlFor="dh-clone-model">
                  <span>音色模型</span>
                </label>
                <select
                  id="dh-clone-model"
                  className="dh-select"
                  value={cloneVoiceModel}
                  onChange={(event) => setCloneVoiceModel(event.target.value)}
                  disabled={cloning}
                >
                  {VOICE_MODEL_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
            )}

            <label className="dh-checkbox-row">
              <input
                type="checkbox"
                checked={cloneVisibility === 'team'}
                onChange={(event) => setCloneVisibility(event.target.checked ? 'team' : 'private')}
                disabled={cloning}
              />
              <span>
                <b>同步共享到团队数字人库</b>
                <small>勾选后，团队其他成员可以直接选用该数字人制作口播，但不可编辑或删除。</small>
              </span>
            </label>

            {cloneError && <div className="dh-alert is-error" role="alert" style={{ marginTop: 0 }}>{cloneError}</div>}

            <div className="dh-modal-foot">
              <button
                type="button"
                className="dh-ghost-btn"
                disabled={cloning}
                onClick={() => setCloneModalOpen(false)}
              >
                取消
              </button>
              <button type="submit" className="dh-primary-btn" disabled={cloning || extractingCloneAudio || cloneRecorder.recording}>
                {cloning
                  ? '正在上传并克隆音色，请稍候…'
                  : cloneVoiceMode === 'clone'
                    ? `一键克隆并入库（${pricing.cloneCredits} 积分）`
                    : '保存到数字人库（免费）'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Digital Human Modal */}
      {editingAvatar && (
        <div
          className="dh-modal-scrim"
          onMouseDown={(event) => { if (event.target === event.currentTarget && !savingEdit) setEditingAvatar(null) }}
        >
          <form className="dh-modal" role="dialog" aria-modal="true" aria-label="编辑数字人" onSubmit={handleSaveEdit}>
            <div className="dh-modal-head">
              <h3>编辑数字人信息</h3>
              <button
                type="button"
                className="dh-icon-btn"
                aria-label="关闭弹窗"
                disabled={savingEdit}
                onClick={() => setEditingAvatar(null)}
              >
                <Icon name="x" size={15}/>
              </button>
            </div>
            <div className="dh-field">
              <label htmlFor="dh-edit-name"><span>数字人名称</span></label>
              <input
                id="dh-edit-name"
                className="dh-input"
                maxLength={40}
                value={editingAvatar.name}
                onChange={(event) => setEditingAvatar((cur) => ({ ...cur, name: event.target.value }))}
                disabled={savingEdit}
              />
            </div>
            <div className="dh-field">
              <label htmlFor="dh-edit-desc"><span>角色 / 适用场景备注</span></label>
              <input
                id="dh-edit-desc"
                className="dh-input"
                maxLength={80}
                value={editingAvatar.description}
                onChange={(event) => setEditingAvatar((cur) => ({ ...cur, description: event.target.value }))}
                disabled={savingEdit}
              />
            </div>
            <label className="dh-checkbox-row">
              <input
                type="checkbox"
                checked={editingAvatar.visibility === 'team'}
                onChange={(event) => setEditingAvatar((cur) => ({ ...cur, visibility: event.target.checked ? 'team' : 'private' }))}
                disabled={savingEdit}
              />
              <span>
                <b>共享到团队数字人库</b>
                <small>开启后团队所有登录成员均可直接选用此数字人制作口播。</small>
              </span>
            </label>
            {editError && <div className="dh-alert is-error" role="alert" style={{ marginTop: 0 }}>{editError}</div>}
            <div className="dh-modal-foot">
              <button type="button" className="dh-ghost-btn" disabled={savingEdit} onClick={() => setEditingAvatar(null)}>
                取消
              </button>
              <button type="submit" className="dh-primary-btn" disabled={savingEdit}>
                {savingEdit ? '保存中…' : '保存修改'}
              </button>
            </div>
          </form>
        </div>
      )}
      {previewImageUrl && <ImagePreview url={previewImageUrl} onClose={() => setPreviewImageUrl('')}/>}
    </section>
  )
}
