import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import sharp from 'sharp'
import { compressReferenceImage, compressVisionImage, compressImageDataUrl } from '../server/imageCompression.js'
import { analyzePage, VISION_MODEL } from '../server/knowledge/vision.js'

async function noisyPng(width, height, channels = 3) {
  const raw = crypto.randomBytes(width * height * channels)
  return sharp(raw, { raw: { width, height, channels } }).png({ compressionLevel: 1 }).toBuffer()
}

test('compressReferenceImage preserves small assets and HD-compresses large opaque and transparent images', async () => {
  const tiny = await sharp({ create: { width: 120, height: 80, channels: 4, background: { r: 16, g: 172, b: 145, alpha: 1 } } }).png().toBuffer()
  const tinyResult = await compressReferenceImage(tiny, 'image/png')
  assert.equal(tinyResult.compressed, false)
  assert.equal(tinyResult.mimeType, 'image/png')
  assert.deepEqual(tinyResult.buffer, tiny)

  const bigOpaque = await noisyPng(2600, 1800, 3)
  assert.ok(bigOpaque.length > 2_000_000)
  const opaqueResult = await compressReferenceImage(bigOpaque, 'image/png')
  assert.equal(opaqueResult.compressed, true)
  assert.equal(opaqueResult.mimeType, 'image/jpeg')
  assert.ok(opaqueResult.buffer.length <= 1_200 * 1024, `expected <= 1.2MB, got ${opaqueResult.buffer.length}`)
  const opaqueMeta = await sharp(opaqueResult.buffer).metadata()
  assert.ok(Math.max(opaqueMeta.width, opaqueMeta.height) <= 2048)

  const bigAlpha = await noisyPng(2400, 2400, 4)
  const alphaResult = await compressReferenceImage(bigAlpha, 'image/png')
  assert.equal(alphaResult.compressed, true)
  assert.equal(alphaResult.mimeType, 'image/webp')
  const alphaMeta = await sharp(alphaResult.buffer).metadata()
  assert.equal(alphaMeta.hasAlpha, true)
  assert.ok(Math.max(alphaMeta.width, alphaMeta.height) <= 2048)

  const videoRef = await compressReferenceImage(bigAlpha, 'image/png', { allowWebp: false })
  assert.equal(videoRef.compressed, true)
  assert.equal(videoRef.mimeType, 'image/jpeg')
})

test('compressVisionImage keeps small images, bounds large images, and supports preserveDimensions for PPT coordinates', async () => {
  const big = await noisyPng(2200, 1600, 3)
  const vision = await compressVisionImage(big, 'image/png')
  assert.equal(vision.compressed, true)
  assert.equal(vision.mimeType, 'image/jpeg')
  assert.ok(vision.buffer.length < big.length)
  const meta = await sharp(vision.buffer).metadata()
  assert.ok(Math.max(meta.width, meta.height) <= 1600)

  const slide = await noisyPng(1800, 1012, 3)
  const preserved = await compressVisionImage(slide, 'image/png', { preserveDimensions: true })
  assert.equal(preserved.compressed, true)
  assert.equal(preserved.mimeType, 'image/jpeg')
  const slideMeta = await sharp(preserved.buffer).metadata()
  assert.equal(slideMeta.width, 1800)
  assert.equal(slideMeta.height, 1012)
  assert.ok(preserved.buffer.length < slide.length / 4)
})

test('compressImageDataUrl compresses large inline data URLs and leaves remote HTTP URLs untouched', async () => {
  const url = 'https://example.com/poster.png'
  assert.equal(await compressImageDataUrl(url, 'reference'), url)
  const big = await noisyPng(2200, 1400, 3)
  const compressed = await compressImageDataUrl(`data:image/png;base64,${big.toString('base64')}`, 'vision')
  assert.match(compressed, /^data:image\/jpeg;base64,/)
  assert.ok(compressed.length < big.toString('base64').length / 3)
})

test('knowledge analyzePage compresses large rendered pages to JPEG before sending to vision models', async () => {
  const bigPage = await noisyPng(1800, 1200, 3)
  let captured = null
  const result = await analyzePage(bigPage, '品牌规范测试', {
    request: async (body) => {
      captured = body
      return {
        model: VISION_MODEL,
        choices: [{ message: { content: JSON.stringify({ text: 'ok', business: '', rules: [], assets: [], warnings: [] }) } }],
      }
    },
  })
  assert.equal(result.text, 'ok')
  assert.match(captured.messages[0].content[1].image_url.url, /^data:image\/jpeg;base64,/)
})
