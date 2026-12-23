import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { composeBrandLogo } from '../server/knowledge/compose.js'
import { reviewLogo, validateLogoReview } from '../server/knowledge/logoReview.js'

test('replace two overlapping header marks once, preserve all pixels outside the detected region', async () => {
  const logo = await sharp({ create: { width: 200, height: 60, channels: 4, background: '#10ac91' } }).png().toBuffer()
  const old = await sharp({ create: { width: 220, height: 64, channels: 3, background: '#226644' } }).png().toBuffer()
  const plate = await sharp({ create: { width: 215, height: 70, channels: 3, background: 'white' } }).composite([{ input: await sharp(logo).resize(190, 57).toBuffer(), left: 10, top: 7 }]).png().toBuffer()
  const source = await sharp({ create: { width: 1000, height: 1500, channels: 3, background: '#ddd' } }).composite([{ input: old, left: 40, top: 40 }, { input: plate, left: 24, top: 60 }]).png().toBuffer()
  const { buffer, placement } = await composeBrandLogo(source, logo, { boxes: [{ left: 40, top: 40, width: 220, height: 64 }, { left: 24, top: 60, width: 215, height: 70 }] })
  assert.equal(placement.left, 55); assert.equal(placement.top, 55); assert.ok(placement.clearedRegion); assert.equal(placement.backdrop, null)
  const a = await sharp(source).removeAlpha().raw().toBuffer(), b = await sharp(buffer).removeAlpha().raw().toBuffer(), r = placement.clearedRegion
  for (let y = 0; y < 1500; y++) for (let x = 0; x < 1000; x++) if (!(x >= r.left && x < r.left + r.width && y >= r.top && y < r.top + r.height)) { const n = (y * 1000 + x) * 3; assert.equal(a[n], b[n]); assert.equal(a[n + 1], b[n + 1]); assert.equal(a[n + 2], b[n + 2]) }
  const residual = await sharp(buffer).extract(r).removeAlpha().raw().toBuffer()
  for (let i = 0; i < residual.length; i += 3) assert.ok(residual[i] === 221 || residual[i] === 16, 'only the background and single confirmed Logo remain')
})
test('no logo uses transparent source without a white rectangle; complex background and unsafe boxes refuse blind overlay', async () => {
  const logo = await sharp({ create: { width: 100, height: 40, channels: 4, background: '#10ac91' } }).png().toBuffer()
  const base = await sharp({ create: { width: 800, height: 1200, channels: 3, background: '#ddd' } }).png().toBuffer()
  const composed = await composeBrandLogo(base, logo)
  assert.equal(composed.placement.backdrop, null); assert.equal(composed.placement.clearedRegion, null)
  await assert.rejects(composeBrandLogo(base, logo, { boxes: [{ left: 0, top: 400, width: 100, height: 50 }] }), /安全处理区域/)
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1200"><defs><linearGradient id="g"><stop stop-color="black"/><stop offset="1" stop-color="white"/></linearGradient></defs><rect width="800" height="1200" fill="url(#g)"/></svg>')
  await assert.rejects(composeBrandLogo(await sharp(svg).png().toBuffer(), logo, { boxes: [{ left: 100, top: 40, width: 220, height: 70 }] }), /复杂画面/)
})
test('Logo review validates boxes and uses high-quality fallback rather than blocking on one model failure', async () => {
  const image = await sharp({ create: { width: 1000, height: 1500, channels: 3, background: '#ddd' } }).png().toBuffer()
  const patterned = await sharp(image).composite([{ input: await sharp({ create: { width: 80, height: 30, channels: 3, background: 'black' } }).png().toBuffer(), left: 40, top: 60 }]).png().toBuffer()
  const models = []
  const review = await reviewLogo(patterned, image, '测试品牌', { request: async (body) => { models.push(body.model); assert.equal(body.messages[0].content.filter((part) => part.type === 'image_url').length, 3); assert.match(body.messages[0].content[0].text, /相对于图2/); assert.equal(body.reasoning_effort, 'low'); if (models.length === 1) throw new Error('timeout'); return { choices: [{ message: { content: JSON.stringify({ boxes: [[100, 100, 500, 400]], uncertain: false }) } }] } } })
  assert.deepEqual(models, ['gemini-3.5-flash', 'gemini-3.7-flash']); assert.equal(review.boxes[0].left, 36)
  assert.throws(() => validateLogoReview({ boxes: [], uncertain: true }), /无法确认/)
  assert.throws(() => validateLogoReview({ boxes: [[1, 2, 0, 4]], uncertain: false }), /无效位置/)
})

test('a canceled Logo check never launches a fallback request', async () => {
  const image = await sharp({ create: { width: 100, height: 100, channels: 3, background: '#ddd' } }).png().toBuffer()
  const patterned = await sharp(image).composite([{ input: await sharp({ create: { width: 10, height: 5, channels: 3, background: 'black' } }).png().toBuffer(), left: 5, top: 5 }]).png().toBuffer()
  const controller = new AbortController(); let calls = 0
  await assert.rejects(reviewLogo(patterned, image, '测试品牌', { signal: controller.signal, request: async () => { calls++; controller.abort(); throw new Error('canceled') } }), /canceled/)
  assert.equal(calls, 1)
})

test('a clean corner skips vision even when a large brand headline is on the right; placement uses a smaller mark with equal pixel margins', async () => {
  const title = await sharp({ create: { width: 480, height: 120, channels: 3, background: '#10ac91' } }).png().toBuffer()
  const image = await sharp({ create: { width: 1000, height: 1800, channels: 3, background: '#eee' } }).composite([{ input: title, left: 420, top: 180 }]).png().toBuffer()
  const logo = await sharp({ create: { width: 400, height: 100, channels: 4, background: '#10ac91' } }).png().toBuffer()
  const review = await reviewLogo(image, logo, '测试品牌', { request: async () => { throw new Error('must not call a model for an empty corner') } })
  assert.equal(review.model, 'uniform-background-check'); assert.deepEqual(review.boxes, [])
  const result = await composeBrandLogo(image, logo, review)
  assert.equal(result.placement.left, 55); assert.equal(result.placement.top, 55); assert.equal(result.placement.width, 180)
  const before = await sharp(image).extract({ left: 420, top: 180, width: 480, height: 120 }).removeAlpha().raw().toBuffer()
  const after = await sharp(result.buffer).extract({ left: 420, top: 180, width: 480, height: 120 }).removeAlpha().raw().toBuffer()
  assert.ok(after.equals(before), "headline pixels must remain unchanged")
})

test('moving an old mark uses equal margins measured from visible pixels, strips only transparent padding and preserves the poster', async () => {
  const logo = await sharp({ create: { width: 300, height: 120, channels: 4, background: '#00000000' } }).composite([{ input: await sharp({ create: { width: 200, height: 60, channels: 4, background: '#10ac91' } }).png().toBuffer(), left: 70, top: 20 }]).png().toBuffer()
  for (const [width, height] of [[1000, 1800], [1800, 1000], [1000, 1000]]) {
    const old = { left: Math.floor(width * .22), top: Math.floor(height * .075), width: 160, height: 45 }
    const source = await sharp({ create: { width, height, channels: 3, background: '#ddd' } }).composite([{ input: await sharp({ create: { width: old.width, height: old.height, channels: 3, background: '#336644' } }).png().toBuffer(), left: old.left, top: old.top }]).png().toBuffer()
    const result = await composeBrandLogo(source, logo, { boxes: [old] }), m = Math.floor(width * .055)
    assert.equal(result.placement.left, m); assert.equal(result.placement.top, m)
    const { data, info } = await sharp(result.buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    let visibleLeft = width, visibleTop = height
    const r = result.placement.clearedRegion, p = result.placement
    const before = await sharp(source).removeAlpha().raw().toBuffer()
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = (y * width + x) * info.channels
      if (data[i] < 40 && data[i + 1] > 150 && data[i + 2] > 100) { visibleLeft = Math.min(visibleLeft, x); visibleTop = Math.min(visibleTop, y) }
      if (!(x >= r.left && x < r.left + r.width && y >= r.top && y < r.top + r.height) && !(x >= p.left && x < p.left + p.width && y >= p.top && y < p.top + p.height)) assert.ok(data.subarray(i, i + 3).equals(before.subarray(i, i + 3)))
    }
    assert.equal(visibleLeft, m); assert.equal(visibleTop, m)
  }
})
test('repositioning never covers text at the equal-margin anchor', async () => {
  const logo = await sharp({ create: { width: 200, height: 60, channels: 4, background: '#10ac91' } }).png().toBuffer()
  const old = { left: 300, top: 100, width: 150, height: 45 }
  const source = await sharp({ create: { width: 1000, height: 1800, channels: 3, background: '#ddd' } }).composite([{ input: logo, left: 55, top: 60 }, { input: await sharp(logo).resize(150, 45).png().toBuffer(), left: old.left, top: old.top }]).png().toBuffer()
  await assert.rejects(composeBrandLogo(source, logo, { boxes: [old] }), /等距Logo位置包含文字/)
})

test('Logo review respects filtered candidate models instead of retrying cooled-down primary models', async () => {
  const image = await sharp({ create: { width: 400, height: 400, channels: 3, background: '#ddd' } }).png().toBuffer()
  const patterned = await sharp(image).composite([{ input: await sharp({ create: { width: 40, height: 20, channels: 3, background: 'black' } }).png().toBuffer(), left: 20, top: 20 }]).png().toBuffer()
  const tried = []
  const review = await reviewLogo(patterned, image, '测试品牌', {
    models: ['gemini-3.7-flash', 'gemini-4-hydrogen'],
    request: async (body) => {
      tried.push(body.model)
      const imgs = body.messages[0].content.filter((part) => part.type === 'image_url')
      assert.equal(imgs.length, 3)
      assert.ok(imgs.every((part) => part.image_url.url.startsWith('data:image/jpeg;base64,')))
      return { choices: [{ message: { content: JSON.stringify({ boxes: [], uncertain: false }) } }] }
    },
  })
  assert.deepEqual(tried, ['gemini-3.7-flash'])
  assert.equal(review.model, 'gemini-3.7-flash')
})

test('colored logo on same-hue teal/green gradient auto-switches to official white reversed logo cleanly', async () => {
  const tealSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0ea888"/><stop offset="1" stop-color="#22d3a8"/></linearGradient></defs><rect width="900" height="1200" fill="url(#g)"/></svg>')
  const tealBg = await sharp(tealSvg).png().toBuffer()
  const coloredLogo = await sharp({ create: { width: 160, height: 50, channels: 4, background: '#00b38a' } }).png().toBuffer()
  const whiteLogo = await sharp({ create: { width: 160, height: 50, channels: 4, background: '#ffffff' } }).png().toBuffer()
  const result = await composeBrandLogo(tealBg, coloredLogo, { boxes: [], alternateLogo: whiteLogo })
  assert.equal(result.placement.switchedToAlternate, true)
  assert.equal(result.placement.backdrop, null)
  const crop = await sharp(result.buffer).extract({ left: result.placement.left + 10, top: result.placement.top + 10, width: 10, height: 10 }).removeAlpha().raw().toBuffer()
  assert.ok(crop[0] > 240 && crop[1] > 240 && crop[2] > 240, 'switched white logo should be crisp white on teal background')
})

test('natural outdoor foliage or textured top-left background still composites logo cleanly without failing', async () => {
  const foliageSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><rect width="900" height="1200" fill="#d8efff"/><circle cx="70" cy="60" r="28" fill="#5fb848"/><circle cx="120" cy="75" r="24" fill="#7acc5a"/><circle cx="165" cy="55" r="22" fill="#4aa13a"/></svg>')
  const img = await sharp(foliageSvg).png().toBuffer()
  const logo = await sharp({ create: { width: 160, height: 50, channels: 4, background: '#00b38a' } }).png().toBuffer()
  const whiteLogo = await sharp({ create: { width: 160, height: 50, channels: 4, background: '#ffffff' } }).png().toBuffer()
  const result = await composeBrandLogo(img, logo, { boxes: [], alternateLogo: whiteLogo })
  assert.ok(result.buffer.length > 0)
  assert.equal(result.placement.left, Math.floor(900 * 0.055))
  assert.equal(result.placement.top, Math.floor(900 * 0.055))
})

test('bright sky background with low-contrast color/white logos switches to white logo on a compact dark pill', async () => {
  const skySvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="941" height="1672"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9ecae8"/><stop offset="1" stop-color="#dff0fb"/></linearGradient></defs><rect width="941" height="1672" fill="url(#sky)"/></svg>')
  const skyBg = await sharp(skySvg).png().toBuffer()
  const vankeColor = await sharp({ create: { width: 320, height: 100, channels: 4, background: '#94b860' } }).png().toBuffer()
  const vankeWhite = await sharp({ create: { width: 320, height: 100, channels: 4, background: '#ffffff' } }).png().toBuffer()
  const result = await composeBrandLogo(skyBg, vankeColor, { boxes: [], alternateLogo: vankeWhite })
  assert.equal(result.placement.switchedToAlternate, true)
  assert.equal(result.placement.backdrop, '#24222a')
})

test('mottled dark foliage + bright sky in top-left adds compact dark pill behind white logo', async () => {
  const mixedSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="941" height="1672"><rect width="941" height="1672" fill="#b9e2fa"/><circle cx="65" cy="65" r="55" fill="#3a6b24"/><circle cx="115" cy="48" r="28" fill="#5b9636"/></svg>')
  const mixedBg = await sharp(mixedSvg).png().toBuffer()
  const vankeColor = await sharp({ create: { width: 320, height: 100, channels: 4, background: '#94b860' } }).png().toBuffer()
  const vankeWhite = await sharp({ create: { width: 320, height: 100, channels: 4, background: '#ffffff' } }).png().toBuffer()
  const result = await composeBrandLogo(mixedBg, vankeColor, { boxes: [], alternateLogo: vankeWhite })
  assert.equal(result.placement.switchedToAlternate, true)
  assert.equal(result.placement.backdrop, '#24222a')
})
