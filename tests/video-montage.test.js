import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import sharp from 'sharp'
import { videoCreditCost, videoCreditsPerSecond } from '../shared/modelCredits.js'
import { montageDimensions, normalizeMontagePlan, planImageMontage, buildAiMontagePrompt, renderImageMontage } from '../server/videoMontage.js'

const exec = promisify(execFile)

test('image-montage costs a flat 1 credit regardless of duration or resolution', () => {
  assert.equal(videoCreditsPerSecond('image-montage', '720p'), 0)
  assert.equal(videoCreditCost('image-montage', '480p', 6), 1)
  assert.equal(videoCreditCost('image-montage', '1080p', 30), 1)
})

test('montageDimensions returns even dimensions for all supported aspect ratios', () => {
  assert.deepEqual(montageDimensions('16:9', '720p'), [1280, 720])
  assert.deepEqual(montageDimensions('9:16', '720p'), [720, 1280])
  assert.deepEqual(montageDimensions('1:1', '480p'), [480, 480])
  assert.deepEqual(montageDimensions('3:4', '1080p'), [1080, 1440])
})

test('planImageMontage falls back cleanly and preserves all images in order', async () => {
  const plan = await planImageMontage({
    prompt: '先快切再推进',
    imageCount: 3,
    totalDuration: 9,
    complete: async () => { throw new Error('upstream down') },
  })
  assert.equal(plan.clips.length, 3)
  assert.deepEqual(plan.clips.map((c) => c.index), [1, 2, 3])
  const total = plan.clips.reduce((s, c) => s + c.duration, 0) - 2 * plan.transitionSec
  assert.ok(Math.abs(total - 9) < 0.2, `expected ~9s, got ${total}`)
})

test('buildAiMontagePrompt falls back cleanly when LLM is unavailable', async () => {
  const text = await buildAiMontagePrompt({
    prompt: '展示社区焕新前后对比',
    imageCount: 3,
    totalDuration: 10,
    complete: async () => { throw new Error('offline') },
  })
  assert.match(text, /图1到图3/)
  assert.match(text, /10 秒/)
  assert.match(text, /展示社区焕新前后对比/)
})

test('renderImageMontage generates a valid H.264 MP4 with Ken Burns motion and transitions', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'montage-test-'))
  try {
    const img1 = path.join(dir, '1.png')
    const img2 = path.join(dir, '2.png')
    const out = path.join(dir, 'out.mp4')
    await sharp({ create: { width: 800, height: 600, channels: 3, background: '#155eef' } }).png().toFile(img1)
    await sharp({ create: { width: 800, height: 600, channels: 3, background: '#008b74' } }).png().toFile(img2)

    const plan = normalizeMontagePlan({ transition: 'fade', clips: [{ index: 1, duration: 2.5, motion: 'zoom_in' }, { index: 2, duration: 2.5, motion: 'pan_right' }] }, 2, 4)
    await renderImageMontage({ imagePaths: [img1, img2], outputPath: out, width: 640, height: 360, plan, fps: 24 })

    const { stdout } = await exec('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height', '-show_entries', 'format=duration', '-of', 'json', out])
    const meta = JSON.parse(stdout)
    assert.equal(meta.streams[0].codec_name, 'h264')
    assert.equal(meta.streams[0].width, 640)
    assert.equal(meta.streams[0].height, 360)
    assert.ok(Number(meta.format.duration) >= 3.5 && Number(meta.format.duration) <= 4.5)
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('image montage feature is gated to super admin on both frontend and backend', async () => {
  const [studioSrc, serverSrc] = await Promise.all([
    fs.readFile(new URL('../src/VideoStudio.jsx', import.meta.url), 'utf8'),
    fs.readFile(new URL('../server/index.js', import.meta.url), 'utf8'),
  ])
  assert.match(studioSrc, /canUseMontage = isSuperAdmin\(user\)/)
  assert.match(serverSrc, /if \(isMontageRequest && !isSuperAdmin\(req\.user\)\) return res\.status\(403\)/)
})
