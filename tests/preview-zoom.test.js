import test from 'node:test'
import assert from 'node:assert/strict'
import { clampPreviewZoom, touchDistance, zoomFromWheelDelta } from '../src/usePreviewZoom.js'
import { isBrowserZoomShortcut } from '../src/useToolZoomLock.js'

test('isBrowserZoomShortcut detects Ctrl/Meta zoom keys across standard and numpad keys', () => {
  assert.equal(isBrowserZoomShortcut({ ctrlKey: true, key: '+' }), true)
  assert.equal(isBrowserZoomShortcut({ metaKey: true, key: '=' }), true)
  assert.equal(isBrowserZoomShortcut({ metaKey: true, key: '-' }), true)
  assert.equal(isBrowserZoomShortcut({ ctrlKey: true, key: '_' }), true)
  assert.equal(isBrowserZoomShortcut({ metaKey: true, key: '0' }), true)
  assert.equal(isBrowserZoomShortcut({ ctrlKey: true, key: 'Unidentified', code: 'NumpadAdd' }), true)
  assert.equal(isBrowserZoomShortcut({ metaKey: true, key: 'Unidentified', code: 'NumpadSubtract' }), true)
  assert.equal(isBrowserZoomShortcut({ metaKey: true, key: 'Unidentified', code: 'Numpad0' }), true)
  assert.equal(isBrowserZoomShortcut({ key: '+' }), false)
  assert.equal(isBrowserZoomShortcut({ metaKey: true, key: 'c', code: 'KeyC' }), false)
})

test('clampPreviewZoom bounds zoom cleanly between 1x and 5x', () => {
  assert.equal(clampPreviewZoom(0.2), 1)
  assert.equal(clampPreviewZoom(2.5), 2.5)
  assert.equal(clampPreviewZoom(9), 5)
  assert.equal(clampPreviewZoom(Number.NaN), 1)
})

test('zoomFromWheelDelta supports mouse wheel and trackpad pinch zooming', () => {
  const wheelIn = zoomFromWheelDelta(1, -100, { ctrlKey: false })
  assert.ok(wheelIn > 1.2 && wheelIn < 1.4, `expected smooth wheel zoom-in, got ${wheelIn}`)
  const wheelOut = zoomFromWheelDelta(2, 100, { ctrlKey: false })
  assert.ok(wheelOut < 2 && wheelOut > 1.4, `expected smooth wheel zoom-out, got ${wheelOut}`)
  const pinchIn = zoomFromWheelDelta(1, -12, { ctrlKey: true })
  assert.ok(pinchIn > 1.1 && pinchIn < 1.25, `expected smooth trackpad pinch zoom-in, got ${pinchIn}`)
  assert.equal(zoomFromWheelDelta(1, 100, { ctrlKey: false }), 1)
  assert.equal(zoomFromWheelDelta(5, -200, { ctrlKey: true }), 5)
})

test('touchDistance computes Euclidean distance between two touch points', () => {
  assert.equal(touchDistance([{ clientX: 0, clientY: 0 }, { clientX: 3, clientY: 4 }]), 5)
  assert.equal(touchDistance([{ clientX: 0, clientY: 0 }]), 0)
})
