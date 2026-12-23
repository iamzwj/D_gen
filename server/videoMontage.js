import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import fs from 'node:fs/promises'
import path from 'node:path'

const exec = promisify(execFile)

const MOTIONS = ['zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'pan_up', 'pan_down']
const TRANSITIONS = ['fade', 'dissolve', 'slideleft', 'slideright', 'wipeleft', 'smoothleft']
const ASPECT_RATIOS = {
  '16:9': [16, 9],
  '9:16': [9, 16],
  '1:1': [1, 1],
  '4:3': [4, 3],
  '3:4': [3, 4],
  '21:9': [21, 9],
}

export function montageDimensions(aspectRatio = '16:9', resolution = '720p') {
  const [rw, rh] = ASPECT_RATIOS[aspectRatio] || [16, 9]
  const baseShort = resolution === '1080p' ? 1080 : resolution === '480p' ? 480 : 720
  let width
  let height
  if (rw >= rh) {
    height = baseShort
    width = Math.round((baseShort * rw) / rh)
  } else {
    width = baseShort
    height = Math.round((baseShort * rh) / rw)
  }
  return [width + (width % 2), height + (height % 2)]
}

export function normalizeMontagePlan(rawPlan, imageCount, totalDuration) {
  const count = Math.max(2, Math.min(20, Number(imageCount) || 2))
  const target = Math.max(4, Math.min(45, Number(totalDuration) || count * 3))
  const transition = TRANSITIONS.includes(rawPlan?.transition) ? rawPlan.transition : 'fade'
  const transitionSec = Math.min(0.6, Math.max(0.3, target / (count * 4)))
  const rawTotalClipSec = target + (count - 1) * transitionSec

  const rawClips = Array.isArray(rawPlan?.clips) ? rawPlan.clips : []
  const weights = Array.from({ length: count }, (_, idx) => {
    const match = rawClips.find((c) => Number(c?.index) === idx + 1) || rawClips[idx]
    const w = Number(match?.duration)
    return Number.isFinite(w) && w > 0.5 ? w : 1
  })
  const weightSum = weights.reduce((a, b) => a + b, 0) || count

  const clips = weights.map((w, idx) => {
    const match = rawClips.find((c) => Number(c?.index) === idx + 1) || rawClips[idx]
    const motion = MOTIONS.includes(match?.motion) ? match.motion : MOTIONS[idx % MOTIONS.length]
    const dur = Math.max(1.5, Number(((w / weightSum) * rawTotalClipSec).toFixed(2)))
    return { index: idx + 1, duration: dur, motion }
  })

  // Adjust final clip slightly so total rendered duration hits target cleanly.
  const actualTotal = clips.reduce((s, c) => s + c.duration, 0) - (count - 1) * transitionSec
  clips[clips.length - 1].duration = Math.max(1.5, Number((clips[clips.length - 1].duration + (target - actualTotal)).toFixed(2)))

  return { transition, transitionSec: Number(transitionSec.toFixed(2)), clips }
}

export async function planImageMontage({ prompt, imageCount, totalDuration, complete }) {
  if (typeof complete === 'function') {
    try {
      const response = await complete({
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              `你是短视频混剪导演。用户上传了 ${imageCount} 张图片，目标成片时长 ${totalDuration} 秒。根据描述规划每张图的展示时长与运镜。只返回 JSON：{"transition":"fade|dissolve|slideleft|slideright|wipeleft|smoothleft","clips":[{"index":1,"duration":3.0,"motion":"zoom_in|zoom_out|pan_left|pan_right|pan_up|pan_down"}]}。clips 必须严格包含 1..${imageCount} 全部图片，不可遗漏或调换顺序。`,
          },
          { role: 'user', content: String(prompt || '').slice(0, 2000) },
        ],
      })
      const raw = String(response?.choices?.[0]?.message?.content || '')
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '')
      const parsed = JSON.parse(raw)
      return normalizeMontagePlan(parsed, imageCount, totalDuration)
    } catch {
      // Fall back to deterministic rhythm plan.
    }
  }
  return normalizeMontagePlan(null, imageCount, totalDuration)
}

export async function buildAiMontagePrompt({ prompt, imageCount, totalDuration, complete }) {
  const fallback = `将上传的 ${imageCount} 张参考图片按图1到图${imageCount}的顺序，在 ${totalDuration} 秒内制作成流畅的动态演示视频，画面衔接自然、节奏清晰。演示要求：${String(prompt || '').trim()}`
  if (typeof complete !== 'function') return fallback
  try {
    const response = await complete({
      messages: [
        {
          role: 'system',
          content:
            `你是 AI 视频分镜提示词专家。用户上传了 ${imageCount} 张图片（按顺序编号为图1至图${imageCount}），希望生成一段 ${totalDuration} 秒的动态演示混剪视频。请将用户描述整理成一段清晰、有序、包含时间段（如 0-3s 图1... 3-6s 转场至图2...）和运镜动作的中文视频生成提示词，确保覆盖全部 ${imageCount} 张图片，不遗漏不乱序。只输出整理后的纯文本提示词，不超过 800 字。`,
        },
        { role: 'user', content: String(prompt || '').slice(0, 2000) },
      ],
    })
    const text = String(response?.choices?.[0]?.message?.content || '').trim()
    return text ? text.slice(0, 2000) : fallback
  } catch {
    return fallback
  }
}

function zoompanExpr(motion, frames, width, height) {
  const n = Math.max(15, frames)
  const prog = `on/${Math.max(1, n - 1)}`
  switch (motion) {
    case 'zoom_out':
      return `z='1.12-0.12*(${prog})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`
    case 'pan_left':
      return `z='1.10':x='(iw-iw/zoom)*(1-(${prog}))':y='ih/2-(ih/zoom/2)'`
    case 'pan_right':
      return `z='1.10':x='(iw-iw/zoom)*(${prog})':y='ih/2-(ih/zoom/2)'`
    case 'pan_up':
      return `z='1.10':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*(1-(${prog}))'`
    case 'pan_down':
      return `z='1.10':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*(${prog})'`
    case 'zoom_in':
    default:
      return `z='1.0+0.12*(${prog})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`
  }
}

export async function renderImageMontage({ imagePaths, outputPath, width, height, plan, fps = 30 }) {
  if (!Array.isArray(imagePaths) || imagePaths.length < 2) {
    throw new Error('图片混剪至少需要 2 张图片')
  }
  const workDir = `${outputPath}.work`
  await fs.mkdir(workDir, { recursive: true })
  try {
    const segPaths = []
    for (let i = 0; i < imagePaths.length; i++) {
      const clip = plan.clips[i] || { duration: 3, motion: MOTIONS[i % MOTIONS.length] }
      const frames = Math.max(30, Math.round(clip.duration * fps))
      const segPath = path.join(workDir, `seg-${i}.mp4`)
      const sw = width * 2
      const sh = height * 2
      const zp = zoompanExpr(clip.motion, frames, width, height)
      const vf = [
        `scale=${sw}:${sh}:force_original_aspect_ratio=decrease`,
        `pad=${sw}:${sh}:(ow-iw)/2:(oh-ih)/2:color=#0e1015`,
        'setsar=1',
        `zoompan=${zp}:d=${frames}:s=${width}x${height}:fps=${fps}`,
        'format=yuv420p',
      ].join(',')
      await exec('ffmpeg', [
        '-v', 'error', '-y',
        '-loop', '1', '-i', imagePaths[i],
        '-vf', vf,
        '-t', String(clip.duration),
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '20',
        '-an',
        segPath,
      ], { timeout: 120_000 })
      segPaths.push({ path: segPath, duration: clip.duration })
    }

    const args = ['-v', 'error', '-y']
    for (const seg of segPaths) args.push('-i', seg.path)

    const filterParts = []
    let prevLabel = '0:v'
    let offset = 0
    for (let i = 1; i < segPaths.length; i++) {
      offset = Number((offset + segPaths[i - 1].duration - plan.transitionSec).toFixed(3))
      const outLabel = i === segPaths.length - 1 ? 'vout' : `v${i}`
      filterParts.push(`[${prevLabel}][${i}:v]xfade=transition=${plan.transition}:duration=${plan.transitionSec}:offset=${Math.max(0.1, offset)}[${outLabel}]`)
      prevLabel = outLabel
    }

    await exec('ffmpeg', [
      ...args,
      '-filter_complex', filterParts.join(';'),
      '-map', '[vout]',
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '20',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      outputPath,
    ], { timeout: 180_000 })
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {})
  }
}
