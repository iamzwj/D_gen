function median(values) {
  if (!values.length) return 0
  values.sort((a, b) => a - b)
  const mid = values.length >> 1
  return values.length % 2 ? values[mid] : Math.round((values[mid - 1] + values[mid]) / 2)
}

function sampleBorderKey(data, key, width, height, dominant, others) {
  const buckets = [[], [], []]
  const [o0, o1] = others
  const add = (x, y) => {
    const off = (y * width + x) * 4
    if (data[off + 3] < 200) return
    const dom = data[off + dominant]
    const maxOther = Math.max(data[off + o0], data[off + o1])
    if (dom - maxOther < 30 || dom < 90) return
    buckets[0].push(data[off])
    buckets[1].push(data[off + 1])
    buckets[2].push(data[off + 2])
  }
  const stepX = Math.max(1, Math.floor(width / 120))
  const stepY = Math.max(1, Math.floor(height / 120))
  for (let x = 0; x < width; x += stepX) {
    add(x, 0)
    add(x, height - 1)
  }
  for (let y = 0; y < height; y += stepY) {
    add(0, y)
    add(width - 1, y)
  }
  if (buckets[0].length < 16) return key
  return [median(buckets[0]), median(buckets[1]), median(buckets[2])]
}

function computeChromaAlpha(r, g, b, key, dominant, others, saturated) {
  const rgb = [r, g, b]
  const dist = Math.hypot(r - key[0], g - key[1], b - key[2])
  if (!saturated) {
    return Math.max(0, Math.min(1, (dist - 46) / (140 - 46)))
  }
  const [o0, o1] = others
  const dom = rgb[dominant]
  const maxOther = Math.max(rgb[o0], rgb[o1])
  const excess = dom - maxOther
  const keyMaxOther = Math.max(key[o0], key[o1])
  if (dist <= 52) return 0
  if (excess >= 72 && dom >= key[dominant] * 0.42 && maxOther <= keyMaxOther + 80) return 0
  if (excess <= 12 && dist >= 135) return 1
  const excessAlpha = Math.max(0, Math.min(1, 1 - (excess - 12) / (68 - 12)))
  const distAlpha = Math.max(0, Math.min(1, (dist - 52) / (135 - 52)))
  return Math.min(excessAlpha, distAlpha)
}

// Remove the screen color without dividing RGB by tiny alpha values, which
// otherwise amplifies complementary channels (e.g. R & B -> magenta halo on green screen).
export function cleanChromaPixels(data, key, width = 0, height = 0) {
  const dominant = key.indexOf(Math.max(...key))
  const others = [0, 1, 2].filter((channel) => channel !== dominant)
  const saturated = key[dominant] - Math.max(...others.map((channel) => key[channel])) > 100
  const hasGrid = width > 2 && height > 2 && data.length === width * height * 4
  const effectiveKey = hasGrid && saturated ? sampleBorderKey(data, key, width, height, dominant, others) : key

  let exteriorMask = null
  if (hasGrid) {
    const total = width * height
    const candidate = new Uint8Array(total)
    for (let i = 0; i < total; i++) {
      const off = i * 4
      if (data[off + 3] === 0) { candidate[i] = 1; continue }
      const alpha = computeChromaAlpha(data[off], data[off + 1], data[off + 2], effectiveKey, dominant, others, saturated)
      if (alpha < 0.99) candidate[i] = 1
    }
    exteriorMask = new Uint8Array(total)
    const queue = new Int32Array(total)
    let head = 0
    let tail = 0
    const enqueue = (idx) => {
      if (candidate[idx] && !exteriorMask[idx]) {
        exteriorMask[idx] = 1
        queue[tail++] = idx
      }
    }
    for (let x = 0; x < width; x++) {
      enqueue(x)
      enqueue((height - 1) * width + x)
    }
    for (let y = 0; y < height; y++) {
      enqueue(y * width)
      enqueue(y * width + (width - 1))
    }
    while (head < tail) {
      const idx = queue[head++]
      const x = idx % width
      const y = (idx - x) / width
      if (x > 0) enqueue(idx - 1)
      if (x + 1 < width) enqueue(idx + 1)
      if (y > 0) enqueue(idx - width)
      if (y + 1 < height) enqueue(idx + width)
    }
    // Expand the exterior mask by 1 pixel so soft anti-aliased fringe pixels are also despilled.
    const expanded = new Uint8Array(exteriorMask)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x
        if (exteriorMask[idx]) continue
        if ((x > 0 && exteriorMask[idx - 1]) || (x + 1 < width && exteriorMask[idx + 1]) || (y > 0 && exteriorMask[idx - width]) || (y + 1 < height && exteriorMask[idx + width])) {
          expanded[idx] = 2
        }
      }
    }
    exteriorMask = expanded
  }

  for (let offset = 0, idx = 0; offset < data.length; offset += 4, idx++) {
    if (data[offset + 3] === 0) continue
    const inExterior = !exteriorMask || exteriorMask[idx] === 1
    const inFringe = exteriorMask && exteriorMask[idx] === 2
    if (inExterior) {
      const alpha = computeChromaAlpha(data[offset], data[offset + 1], data[offset + 2], effectiveKey, dominant, others, saturated)
      if (alpha === 0) {
        data.fill(0, offset, offset + 4)
        continue
      }
      if (alpha < 1) {
        data[offset + 3] = Math.round(data[offset + 3] * alpha)
      }
    }
    // Suppress screen spill without boosting complementary channels into magenta/purple.
    if (saturated) {
      const [o0, o1] = others
      const maxOther = Math.max(data[offset + o0], data[offset + o1])
      const avgOther = Math.round((data[offset + o0] + data[offset + o1]) / 2)
      const cap = (data[offset + 3] < 255 || inFringe) ? avgOther : maxOther
      if (data[offset + dominant] > cap) {
        data[offset + dominant] = cap
      }
    }
  }

  // Clean 1px stray low-alpha edge specks next to fully transparent background.
  if (hasGrid) {
    const clearList = []
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = y * width + x
        const a = data[idx * 4 + 3]
        if (a === 0 || a >= 85) continue
        const touchesBg =
          (x > 0 && data[(idx - 1) * 4 + 3] === 0) ||
          (x + 1 < width && data[(idx + 1) * 4 + 3] === 0) ||
          (y > 0 && data[(idx - width) * 4 + 3] === 0) ||
          (y + 1 < height && data[(idx + width) * 4 + 3] === 0)
        if (touchesBg) clearList.push(idx)
      }
    }
    for (const idx of clearList) data.fill(0, idx * 4, idx * 4 + 4)
  }

  return data
}
