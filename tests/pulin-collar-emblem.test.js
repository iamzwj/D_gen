import test from 'node:test'
import assert from 'node:assert/strict'
import { detectCollarEmblemAnchor, isCollarOrangePixel, stampCollarEmblems } from '../src/pulinCollarEmblem.js'

test('isCollarOrangePixel distinguishes wheat-orange collar from neck skin and white shirt', () => {
  assert.equal(isCollarOrangePixel(213, 155, 108, 255), true)
  assert.equal(isCollarOrangePixel(185, 139, 97, 255), true)
  // Neck skin (low G-B and R-B)
  assert.equal(isCollarOrangePixel(224, 180, 167, 255), false)
  // White shirt & black suit
  assert.equal(isCollarOrangePixel(245, 245, 245, 255), false)
  assert.equal(isCollarOrangePixel(25, 25, 25, 255), false)
})

test('detectCollarEmblemAnchor finds top center of female V-shaped collar flower at button scale', () => {
  const w = 300, h = 400
  const pixels = new Uint8Array(w * h * 4)
  // White shirt background
  for (let i = 0; i < w * h; i++) pixels.set([245, 245, 245, 255], i * 4)
  // Face box at x=110..190, y=40..120 (80x80)
  const face = { x: 110, y: 40, width: 80, height: 80 }
  // Draw a female collar flower below chin: y=145..225 (80px tall), x=122..178 (56px wide)
  for (let y = 145; y <= 225; y++) {
    const progress = (y - 145) / 80
    const halfW = Math.round(14 + progress * 14)
    for (let x = 150 - halfW; x <= 150 + halfW; x++) {
      pixels.set([210, 152, 104, 255], (y * w + x) * 4)
    }
  }
  const anchor = detectCollarEmblemAnchor(pixels, w, h, face, 'female')
  assert.ok(anchor)
  assert.ok(Math.abs(anchor.cx - 150) <= 2)
  assert.ok(anchor.cy >= 155 && anchor.cy <= 165)
  // Diameter must be button-sized (~25% of collar width, <= 24% of face width)
  assert.ok(anchor.diameter >= 12 && anchor.diameter <= 20)
})

test('detectCollarEmblemAnchor ignores narrow tall male ties and explicit male gender', () => {
  const w = 300, h = 400
  const pixels = new Uint8Array(w * h * 4)
  for (let i = 0; i < w * h; i++) pixels.set([245, 245, 245, 255], i * 4)
  const face = { x: 110, y: 40, width: 80, height: 80 }
  // Narrow tall male tie: x=142..158 (16px wide), y=145..320 (175px tall)
  for (let y = 145; y <= 320; y++) {
    for (let x = 142; x <= 158; x++) {
      pixels.set([215, 155, 100, 255], (y * w + x) * 4)
    }
  }
  assert.equal(detectCollarEmblemAnchor(pixels, w, h, face, ''), null)
  assert.equal(detectCollarEmblemAnchor(pixels, w, h, face, 'male'), null)
})

test('stampCollarEmblems forces source-over composite mode so store fade cannot erase cutout', () => {
  const w = 300, h = 400
  const pixels = new Uint8Array(w * h * 4)
  for (let i = 0; i < w * h; i++) pixels.set([245, 245, 245, 255], i * 4)
  for (let y = 145; y <= 225; y++) {
    const halfW = Math.round(14 + ((y - 145) / 80) * 14)
    for (let x = 150 - halfW; x <= 150 + halfW; x++) {
      pixels.set([210, 152, 104, 255], (y * w + x) * 4)
    }
  }
  const ops = []
  const ctx = {
    globalCompositeOperation: 'destination-in',
    getImageData: () => ({ data: pixels }),
    save() {},
    restore() {},
    beginPath() {},
    arc() {},
    clip() {},
    fill() { ops.push(['fill', this.globalCompositeOperation]) },
    drawImage() { ops.push(['drawImage', this.globalCompositeOperation]) },
  }
  const count = stampCollarEmblems(ctx, w, h, [{ x: 110, y: 40, width: 80, height: 80 }], { width: 100, height: 100 }, ['female'])
  assert.equal(count, 1)
  assert.deepEqual(ops, [['fill', 'source-over'], ['drawImage', 'source-over']])
})
