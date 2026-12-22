export function isCollarOrangePixel(r, g, b, a) {
  return a >= 180 && r >= 145 && r - g >= 18 && g - b >= 26 && r - b >= 62
}

export function detectCollarEmblemAnchor(pixels, width, height, faceBox, gender = '') {
  if (gender === 'male' || !faceBox || !width || !height) return null
  const fw = faceBox.width
  const fh = faceBox.height
  if (fw < 12 || fh < 12) return null

  const faceCenterX = faceBox.x + fw / 2
  const rx0 = Math.max(0, Math.round(faceCenterX - fw * 0.78))
  const rx1 = Math.min(width - 1, Math.round(faceCenterX + fw * 0.78))
  const ry0 = Math.max(0, Math.round(faceBox.y + fh * 1.08))
  const ry1 = Math.min(height - 1, Math.round(faceBox.y + fh * 2.55))
  const roiW = rx1 - rx0 + 1
  const roiH = ry1 - ry0 + 1
  if (roiW < 8 || roiH < 8) return null

  const mask = new Uint8Array(roiW * roiH)
  let totalHits = 0
  for (let y = 0; y < roiH; y++) {
    const imgY = ry0 + y
    for (let x = 0; x < roiW; x++) {
      const off = (imgY * width + (rx0 + x)) * 4
      if (isCollarOrangePixel(pixels[off], pixels[off + 1], pixels[off + 2], pixels[off + 3])) {
        mask[y * roiW + x] = 1
        totalHits++
      }
    }
  }
  const minPixels = Math.max(24, Math.round(fw * fh * 0.015))
  if (totalHits < minPixels) return null

  // Find the largest 4-connected warm-orange component (ignores tiny skin/hair specks).
  const visited = new Uint8Array(roiW * roiH)
  const queue = new Int32Array(roiW * roiH)
  let best = null
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || visited[i]) continue
    let head = 0
    let tail = 0
    visited[i] = 1
    queue[tail++] = i
    let minX = roiW, maxX = -1, minY = roiH, maxY = -1
    const coords = []
    while (head < tail) {
      const idx = queue[head++]
      const x = idx % roiW
      const y = (idx - x) / roiW
      coords.push(x, y)
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
      if (x > 0 && mask[idx - 1] && !visited[idx - 1]) { visited[idx - 1] = 1; queue[tail++] = idx - 1 }
      if (x + 1 < roiW && mask[idx + 1] && !visited[idx + 1]) { visited[idx + 1] = 1; queue[tail++] = idx + 1 }
      if (y > 0 && mask[idx - roiW] && !visited[idx - roiW]) { visited[idx - roiW] = 1; queue[tail++] = idx - roiW }
      if (y + 1 < roiH && mask[idx + roiW] && !visited[idx + roiW]) { visited[idx + roiW] = 1; queue[tail++] = idx + roiW }
    }
    const count = tail
    if (!best || count > best.count) {
      best = { count, minX, maxX, minY, maxY, coords }
    }
  }
  if (!best || best.count < minPixels) return null

  const collarW = best.maxX - best.minX + 1
  const collarH = best.maxY - best.minY + 1
  const aspect = collarH / collarW

  // Reject narrow tall male ties.
  if (aspect > 2.25) return null
  if (best.maxY >= roiH - 3 && collarW < fw * 0.48) return null
  if (collarW < fw * 0.34 || collarW > fw * 1.45) return null

  // Compute median X in the upper 28% of the collar flower where the two blades cross.
  const topCutoff = best.minY + Math.max(2, collarH * 0.28)
  const topXs = []
  for (let i = 0; i < best.coords.length; i += 2) {
    if (best.coords[i + 1] <= topCutoff) topXs.push(best.coords[i])
  }
  topXs.sort((a, b) => a - b)
  const medianLocalX = topXs.length ? topXs[topXs.length >> 1] : (best.minX + best.maxX) / 2

  const cx = rx0 + medianLocalX
  const cy = ry0 + best.minY + collarH * 0.19
  const diameter = Math.max(10, Math.round(Math.min(collarW * 0.25, fw * 0.24)))

  return {
    cx,
    cy,
    diameter,
    bounds: [rx0 + best.minX, ry0 + best.minY, collarW, collarH],
  }
}

export function stampCollarEmblems(ctx, width, height, faceBoxes, emblemImage, genders = []) {
  if (!ctx || !emblemImage || !Array.isArray(faceBoxes) || !faceBoxes.length) return 0
  const pixels = ctx.getImageData(0, 0, width, height).data
  const sortedFaces = [...faceBoxes].sort((a, b) => a.x - b.x)
  let stamped = 0
  for (let i = 0; i < sortedFaces.length; i++) {
    const anchor = detectCollarEmblemAnchor(pixels, width, height, sortedFaces[i], genders[i] || '')
    if (!anchor) continue
    const { cx, cy, diameter } = anchor
    const radius = diameter / 2
    // Crop the inner 84% circle of pulin-collar-emblem-reference.png to exclude corner fabric.
    const sx = emblemImage.width * 0.08
    const sy = emblemImage.height * 0.08
    const sw = emblemImage.width * 0.84
    const sh = emblemImage.height * 0.84
    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.shadowColor = 'rgba(55, 32, 12, 0.28)'
    ctx.shadowBlur = Math.max(1, diameter * 0.08)
    ctx.shadowOffsetY = Math.max(0.5, diameter * 0.04)
    ctx.beginPath()
    ctx.arc(cx, cy, radius, 0, Math.PI * 2)
    ctx.fillStyle = '#e8e2cc'
    ctx.fill()
    ctx.restore()

    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.beginPath()
    ctx.arc(cx, cy, radius, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(emblemImage, sx, sy, sw, sh, cx - radius, cy - radius, diameter, diameter)
    ctx.restore()
    stamped++
  }
  return stamped
}
