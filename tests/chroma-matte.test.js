import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanChromaPixels } from '../server/chromaMatte.js'

test('screen removal preserves alpha and neutral subjects without green or magenta halos', () => {
  const pixels = Uint8Array.from([
    0, 255, 0, 255,
    30, 90, 30, 255,
    220, 150, 100, 255,
    255, 255, 255, 255,
    20, 20, 20, 255,
  ])
  cleanChromaPixels(pixels, [0, 255, 0])
  assert.equal(pixels[3], 0)
  assert.ok(pixels[5] <= Math.max(pixels[4], pixels[6]))
  // Edge pixel must never explode R/B into purplish-red/magenta.
  assert.ok(pixels[4] <= 35 && pixels[6] <= 35)
  assert.deepEqual([...pixels.slice(8)], [220, 150, 100, 255, 255, 255, 255, 255, 20, 20, 20, 255])
})

test('anti-aliased green screen edges never produce purplish-red magenta fringing', () => {
  // Typical AI green-screen edge pixels (blended dark pants / hair with compressed green screen).
  const samples = [
    [40, 175, 45, 255],
    [30, 150, 35, 255],
    [40, 95, 42, 255],
    [55, 110, 58, 255],
  ]
  const pixels = Uint8Array.from(samples.flat())
  cleanChromaPixels(pixels, [0, 255, 0])
  for (let i = 0; i < samples.length; i++) {
    const [r, g, b, a] = pixels.slice(i * 4, i * 4 + 4)
    if (a === 0) continue
    // Never amplify R or B above original values, and never drop G far below R & B (magenta cast).
    assert.ok(r <= samples[i][0], `R amplified: ${r} > ${samples[i][0]}`)
    assert.ok(b <= samples[i][2], `B amplified: ${b} > ${samples[i][2]}`)
    assert.ok(Math.min(r, b) - g <= 6, `Magenta fringe detected: rgb(${r},${g},${b})`)
  }
})

test('2D border sampling and exterior flood-fill remove compressed green screen cleanly', () => {
  const w = 10, h = 10
  const data = new Uint8Array(w * h * 4)
  // Fill with slightly noisy compressed green screen (32, 224, 38)
  for (let i = 0; i < w * h; i++) {
    data.set([32, 224, 38, 255], i * 4)
  }
  // Draw a 4x4 dark subject in the center (x=3..6, y=3..6) with a 1px anti-aliased edge
  for (let y = 3; y <= 6; y++) {
    for (let x = 3; x <= 6; x++) {
      data.set([28, 28, 30, 255], (y * w + x) * 4)
    }
  }
  // Anti-aliased edge pixel at (2, 4)
  data.set([35, 105, 38, 255], (4 * w + 2) * 4)

  cleanChromaPixels(data, [0, 255, 0], w, h)
  // Corner background must be completely transparent
  assert.equal(data[3], 0)
  // Interior subject must stay opaque and neutral
  const centerOff = (4 * w + 4) * 4
  assert.deepEqual([...data.slice(centerOff, centerOff + 4)], [28, 28, 30, 255])
  // Edge pixel must not turn purple/magenta
  const edgeOff = (4 * w + 2) * 4
  const [er, eg, eb, ea] = data.slice(edgeOff, edgeOff + 4)
  if (ea > 0) assert.ok(Math.min(er, eb) - eg <= 6)
})

test('existing transparent pixels remain transparent', () => {
  const p = Uint8Array.from([20, 40, 20, 0])
  cleanChromaPixels(p, [0, 255, 0])
  assert.equal(p[3], 0)
})
