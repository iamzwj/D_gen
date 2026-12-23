import { useEffect, useMemo, useRef, useState } from 'react'
import {
  countGeneration,
  createDigitalHumanAvatar,
  createDigitalHumanTask,
  deleteDigitalHumanAvatar,
  deleteDigitalHumanTask,
  fileToDataUrl,
  getDigitalHumanTask,
  listDigitalHumanAvatars,
  listDigitalHumanTasks,
  previewDigitalHumanSpeech,
} from './api.js'
import { compressImageForUpload, isSupportedImageFile } from './imageUpload.js'
import { Icon } from './icons.jsx'
import { userError } from './userErrors.js'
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
          onRecorded({ name: `现场录音_${formatClock(duration || seconds)}.webm`, dataUrl, duration })
        } catch (err) {
          onError(userError(err.message) || '录音读取失败，请重试')
        }
      }
      recorder.start()
      setSeconds(0)
      setRecording(true)
      timerRef.current = window.setInterval(() => setSeconds((v) => v + 1), 1000)
    } catch {
      onError('无法访问麦克风，请允许浏览器麦克风权限或直接上传音频文件')
    }
  }

  return { recording, seconds, toggle }
}

export default function DigitalHumanStudio({ user, onUserUpdate, onLogin }) {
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
  const [showCloneForm, setShowCloneForm] = useState(false)

  // Clone form state
  const [cloneName, setCloneName] = useState('')
  const [clonePortrait, setClonePortrait] = useState(null) // { name, dataUrl }
  const [cloneVoiceMode, setCloneVoiceMode] = useState('clone') // 'clone' | 'preset'
  const [cloneVoiceModel, setCloneVoiceModel] = useState('speech-2.8-hd')
  const [cloneAudio, setCloneAudio] = useState(null) // { name, dataUrl, duration }
  const [clonePresetVoiceId, setClonePresetVoiceId] = useState('Chinese (Mandarin)_News_Anchor')
  const [cloning, setCloning] = useState(false)
  const [cloneError, setCloneError] = useState('')

  // Broadcast creation state
  const [audioSource, setAudioSource] = useState('tts') // 'tts' | 'upload'
  const [script, setScript] = useState('')
  const [speed, setSpeed] = useState(1.0)
  const [voiceModel, setVoiceModel] = useState('speech-2.8-hd')
  const [motionPrompt, setMotionPrompt] = useState('')
  const [directAudio, setDirectAudio] = useState(null) // { name, dataUrl, duration }
  const [preview, setPreview] = useState(null) // { previewId, audioUrl, durationSeconds, estimatedVideoCredits, signature }
  const [previewing, setPreviewing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [studioError, setStudioError] = useState('')
  const [studioNotice, setStudioNotice] = useState('')
  const [nowTick, setNowTick] = useState(() => Date.now())

  const portraitInputRef = useRef(null)
  const sampleAudioInputRef = useRef(null)
  const directAudioInputRef = useRef(null)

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

  useEffect(() => {
    if (!user) {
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
        } else {
          setShowCloneForm(true)
        }
      })
      .catch((error) => {
        if (active) setStudioError(userError(error.message))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [user, onUserUpdate])

  const selectedAvatar = useMemo(
    () => avatars.find((item) => item.id === selectedAvatarId) || null,
    [avatars, selectedAvatarId],
  )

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

  useEffect(() => {
    if (!runningTaskIds.length) return undefined
    let cancelled = false
    const timer = window.setTimeout(async () => {
      for (const id of runningTaskIds) {
        if (cancelled) return
        try {
          const result = await getDigitalHumanTask(id)
          if (cancelled) return
          if (result.user && onUserUpdate) onUserUpdate(result.user)
          if (result.task) {
            setTasks((current) => current.map((item) => item.id === id ? result.task : item))
          }
        } catch {
          // Transient polling error; retry on next tick.
        }
      }
    }, 5000)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [runningTaskIds, tasks, onUserUpdate])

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

  async function handleSelectPortrait(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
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

  async function handleSelectAudioFile(event, target) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 30 * 1024 * 1024) {
      const msg = '音频文件超过 30MB，请压缩或裁剪后上传'
      if (target === 'clone') setCloneError(msg)
      else setStudioError(msg)
      return
    }
    try {
      const dataUrl = await fileToDataUrl(file)
      const duration = await readAudioDuration(dataUrl)
      const item = { name: file.name, dataUrl, duration }
      if (target === 'clone') {
        setCloneAudio(item)
        setCloneError('')
      } else {
        setDirectAudio(item)
        setStudioError('')
      }
    } catch (error) {
      const msg = userError(error.message) || '音频读取失败，请重试'
      if (target === 'clone') setCloneError(msg)
      else setStudioError(msg)
    }
  }

  async function handleCreateAvatar(event) {
    event.preventDefault()
    if (cloning) return
    const name = cloneName.trim()
    if (!name) { setCloneError('请先给数字人起个名字'); return }
    if (!clonePortrait?.dataUrl) { setCloneError('请先上传一张人物正面清晰照片'); return }
    if (cloneVoiceMode === 'clone') {
      if (!cloneAudio?.dataUrl) { setCloneError('请上传或录制 10 秒以上的清晰人声音频'); return }
      if (cloneAudio.duration && cloneAudio.duration < 10) {
        setCloneError(`当前音频约 ${Math.floor(cloneAudio.duration)} 秒，音色克隆至少需要 10 秒清晰人声`)
        return
      }
    }
    setCloning(true)
    setCloneError('')
    try {
      countGeneration('digital-human-clone')
      const result = await createDigitalHumanAvatar({
        name,
        portrait: clonePortrait.dataUrl,
        voiceMode: cloneVoiceMode,
        voiceModel: cloneVoiceModel,
        ...(cloneVoiceMode === 'clone'
          ? { sampleAudio: cloneAudio.dataUrl }
          : { presetVoiceId: clonePresetVoiceId }),
      })
      if (result.user && onUserUpdate) onUserUpdate(result.user)
      if (result.avatar) {
        setAvatars((current) => [result.avatar, ...current])
        setSelectedAvatarId(result.avatar.id)
      }
      setCloneName('')
      setClonePortrait(null)
      setCloneAudio(null)
      setShowCloneForm(false)
      setStudioNotice(
        result.avatar?.status === 'creating'
          ? '数字人形象已保存，音色正在云端完成最后训练（约 10–30 秒），就绪后即可直接口播。'
          : '数字人形象与声音已克隆完成！现在可以在右侧输入文案试听或生成口播视频。',
      )
    } catch (error) {
      setCloneError(userError(error.message))
    } finally {
      setCloning(false)
    }
  }

  async function handleDeleteAvatar(avatar, event) {
    event.stopPropagation()
    if (!window.confirm(`确定删除数字人「${avatar.name}」吗？已生成的历史视频不会被删除。`)) return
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
      countGeneration('digital-human-video')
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
          <h2 style={{ margin: '0 0 8px' }}>登录后使用数字人口播</h2>
          <p style={{ margin: '0 0 18px', color: 'var(--dp-secondary)', fontSize: 13.5, lineHeight: 1.6 }}>
            上传人物正面照与 10 秒以上清晰人声，即可克隆专属数字人形象与声音，并输入文案一键生成对口型口播视频。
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
      <div className="dh-grid">
        {/* Left column: Digital Human Avatar Library & Cloning */}
        <div className="dh-card">
          <div className="dh-card-head">
            <div>
              <h2>我的数字人</h2>
              <small>上传正面照与人声音频，一次克隆反复口播</small>
            </div>
            <button
              type="button"
              className={showCloneForm ? 'dh-ghost-btn' : 'dh-primary-btn'}
              onClick={() => { setShowCloneForm((v) => !v); setCloneError('') }}
            >
              <Icon name={showCloneForm ? 'x' : 'plus'} size={15}/>
              {showCloneForm ? '收起' : '克隆数字人'}
            </button>
          </div>

          {showCloneForm && (
            <form className="dh-clone-form" onSubmit={handleCreateAvatar}>
              <div className="dh-field">
                <label htmlFor="dh-avatar-name">
                  <span>1. 数字人名称</span>
                  <span className="dh-field-hint">最多 40 字</span>
                </label>
                <input
                  id="dh-avatar-name"
                  className="dh-input"
                  maxLength={40}
                  value={cloneName}
                  onChange={(event) => setCloneName(event.target.value)}
                  placeholder="例如：张经理口播、品牌主理人"
                  disabled={cloning}
                />
              </div>

              <div className="dh-field">
                <span className="dh-field-label">
                  <span>2. 正面清晰照片</span>
                  <span className="dh-field-hint">支持 JPG / PNG / WebP</span>
                </span>
                <input
                  ref={portraitInputRef}
                  type="file"
                  hidden
                  accept="image/png,image/jpeg,image/webp,image/*"
                  onChange={handleSelectPortrait}
                />
                <div
                  className="dh-upload-box"
                  role="button"
                  tabIndex={0}
                  onClick={() => !cloning && portraitInputRef.current?.click()}
                  onKeyDown={(event) => { if ((event.key === 'Enter' || event.key === ' ') && !cloning) { event.preventDefault(); portraitInputRef.current?.click() } }}
                >
                  {clonePortrait?.dataUrl ? (
                    <img className="dh-portrait-thumb" src={clonePortrait.dataUrl} alt="数字人正面照预览"/>
                  ) : (
                    <div className="dh-portrait-placeholder"><Icon name="person" size={24}/></div>
                  )}
                  <div className="dh-upload-meta">
                    <b>{clonePortrait ? clonePortrait.name : '点击上传人物正面照'}</b>
                    <span>建议正脸平视、五官无遮挡、光线均匀的半身或特写照片，上传时自动高清压缩。</span>
                  </div>
                </div>
              </div>

              <div className="dh-field">
                <span className="dh-field-label">
                  <span>3. 声音来源</span>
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
                    <span className="dh-field-hint">10 秒 – 5 分钟清晰无伴奏人声</span>
                  </span>
                  <input
                    ref={sampleAudioInputRef}
                    type="file"
                    hidden
                    accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.webm"
                    onChange={(event) => handleSelectAudioFile(event, 'clone')}
                  />
                  <div className="dh-audio-actions">
                    <button
                      type="button"
                      className="dh-ghost-btn"
                      onClick={() => sampleAudioInputRef.current?.click()}
                      disabled={cloning || cloneRecorder.recording}
                    >
                      <Icon name="upload" size={14}/>
                      上传音频文件
                    </button>
                    <button
                      type="button"
                      className={`dh-ghost-btn dh-record-btn ${cloneRecorder.recording ? 'is-recording' : ''}`}
                      onClick={cloneRecorder.toggle}
                      disabled={cloning}
                    >
                      <Icon name={cloneRecorder.recording ? 'x' : 'spark'} size={14}/>
                      {cloneRecorder.recording ? `停止录音 ${formatClock(cloneRecorder.seconds)}` : '麦克风现场录制'}
                    </button>
                  </div>
                  {cloneAudio && (
                    <div className="dh-audio-preview">
                      <div className="dh-audio-preview-top">
                        <span>{cloneAudio.name}</span>
                        <span>{cloneAudio.duration ? `时长 ${formatDuration(cloneAudio.duration)}` : '已就绪'}</span>
                      </div>
                      <audio controls src={cloneAudio.dataUrl} preload="metadata"/>
                    </div>
                  )}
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

              {cloneError && <div className="dh-alert is-error" role="alert">{cloneError}</div>}

              <button type="submit" className="dh-primary-btn" disabled={cloning || cloneRecorder.recording}>
                {cloning
                  ? '正在上传并克隆音色，请稍候…'
                  : cloneVoiceMode === 'clone'
                    ? `一键克隆数字人（${pricing.cloneCredits} 积分）`
                    : '保存数字人形象（免费）'}
              </button>
            </form>
          )}

          {loading ? (
            <div className="dh-empty">正在加载数字人形象库…</div>
          ) : avatars.length === 0 ? (
            <div className="dh-empty">
              还没有保存的数字人。<br/>
              在上方上传一张正面照片和一段 10 秒以上清晰人声，即可克隆专属数字人。
            </div>
          ) : (
            <div className="dh-avatar-list">
              {avatars.map((avatar) => {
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
                        <span>{avatar.voiceModel === 'speech-2.8-turbo' ? '极速音色' : '高清音色'}</span>
                        {avatar.sampleDurationSeconds ? <span>· 样本 {formatDuration(avatar.sampleDurationSeconds)}</span> : null}
                      </div>
                      <div className="dh-avatar-actions" onClick={(event) => event.stopPropagation()}>
                        {avatar.sampleAudioUrl && (
                          <audio controls src={avatar.sampleAudioUrl} preload="none"/>
                        )}
                        <button
                          type="button"
                          className="dh-icon-btn"
                          title="删除数字人"
                          aria-label={`删除数字人 ${avatar.name}`}
                          onClick={(event) => handleDeleteAvatar(avatar, event)}
                        >
                          <Icon name="trash" size={14}/>
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Right column: Oral Broadcast Composer + Task History */}
        <div className="dh-main-stack">
          <div className="dh-card">
            <div className="dh-card-head">
              <div>
                <h2>口播视频制作</h2>
                <small>选择左侧数字人，输入口播文案或直接上传配音，自动对口型生成视频</small>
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
                    </span>
                  </div>
                </div>
                <span className={`dh-badge ${avatarStatusMeta(selectedAvatar).cls}`}>
                  {avatarStatusMeta(selectedAvatar).text}
                </span>
              </div>
            ) : (
              <div className="dh-empty" style={{ marginBottom: 14 }}>
                请先在左侧选择或克隆一个数字人形象。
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
                  <span className="dh-field-hint">支持 MP3 / WAV / M4A 或现场录音，最长 3 分钟</span>
                </span>
                <input
                  ref={directAudioInputRef}
                  type="file"
                  hidden
                  accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.webm"
                  onChange={(event) => handleSelectAudioFile(event, 'direct')}
                />
                <div className="dh-audio-actions">
                  <button
                    type="button"
                    className="dh-ghost-btn"
                    onClick={() => directAudioInputRef.current?.click()}
                    disabled={submitting || directRecorder.recording}
                  >
                    <Icon name="upload" size={14}/>
                    上传配音音频
                  </button>
                  <button
                    type="button"
                    className={`dh-ghost-btn dh-record-btn ${directRecorder.recording ? 'is-recording' : ''}`}
                    onClick={directRecorder.toggle}
                    disabled={submitting}
                  >
                    <Icon name={directRecorder.recording ? 'x' : 'spark'} size={14}/>
                    {directRecorder.recording ? `停止录音 ${formatClock(directRecorder.seconds)}` : '麦克风直接录制口播'}
                  </button>
                </div>
                {directAudio && (
                  <div className="dh-audio-preview">
                    <div className="dh-audio-preview-top">
                      <span>{directAudio.name}</span>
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
                            className="dh-icon-btn"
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
    </section>
  )
}
