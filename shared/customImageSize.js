// GRSAI may return the requested ratio at a different pixel size.
export const CUSTOM_IMAGE_SIZE = Object.freeze({ step: 16, minEdge: 480, maxEdge: 3840, maxRatio: 3, minPixels: 655360, maxPixels: 8294400 })
export const supportsCustomImageSize = (model) => ['gpt-image-2', 'gpt-image-2.5', 'gpt-image-2-vip'].includes(model)
export function parseCustomImageSize(value) {
  const match = /^(\d+)x(\d+)$/.exec(String(value || ''))
  return match ? { width: Number(match[1]), height: Number(match[2]) } : null
}
const up = (n) => Math.ceil(n / CUSTOM_IMAGE_SIZE.step) * CUSTOM_IMAGE_SIZE.step
const down = (n) => Math.floor(n / CUSTOM_IMAGE_SIZE.step) * CUSTOM_IMAGE_SIZE.step
export function customImageEdgeBounds(other) {
  const { minEdge, maxEdge, maxRatio, minPixels, maxPixels } = CUSTOM_IMAGE_SIZE
  return { min: up(Math.max(minEdge, other / maxRatio, minPixels / other)), max: down(Math.min(maxEdge, other * maxRatio, maxPixels / other)) }
}
export function validateCustomImageSize(model, value) {
  const size = parseCustomImageSize(value)
  if (!supportsCustomImageSize(model)) return '当前模型不支持自定义分辨率'
  if (!size) return '自定义分辨率格式应为宽x高'
  const { width, height } = size, { step, minEdge, maxEdge, maxRatio, minPixels, maxPixels } = CUSTOM_IMAGE_SIZE
  if (![width, height].every((n) => Number.isSafeInteger(n) && n >= minEdge && n <= maxEdge && n % step === 0)) return `宽高须为 ${step} 的倍数，且在 ${minEdge}–${maxEdge}px 之间`
  if (Math.max(width, height) > Math.min(width, height) * maxRatio) return '自定义比例须在 1:3～3:1 之间'
  if (width * height < minPixels || width * height > maxPixels) return `总像素须在 ${minPixels.toLocaleString('en-US')}～${maxPixels.toLocaleString('en-US')} 之间`
  return ''
}
// Commit the edited edge, then bring the other edge into its new legal interval.
export function normalizeCustomImageSize(width, height, edited = 'width') {
  const { minEdge, maxEdge, step } = CUSTOM_IMAGE_SIZE
  const round = (n) => Math.max(minEdge, Math.min(maxEdge, Math.round((Number(n) || minEdge) / step) * step))
  const fixed = round(edited === 'width' ? width : height)
  const bounds = customImageEdgeBounds(fixed)
  const other = Math.max(bounds.min, Math.min(bounds.max, round(edited === 'width' ? height : width)))
  return edited === 'width' ? { width: fixed, height: other } : { width: other, height: fixed }
}

// Scale both dimensions together before fitting them to the model's pixel grid.
export function fitCustomImageSize(width, height) {
  const { minEdge, maxEdge, minPixels, maxPixels, maxRatio, step } = CUSTOM_IMAGE_SIZE
  const dimension = (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : 1024
  const w = dimension(width), h = dimension(height)
  const ratio = Math.max(1 / maxRatio, Math.min(maxRatio, w / h))
  const scale = (w * h) ** 0.5
  const idealWidth = scale * Math.sqrt(ratio)
  const idealHeight = scale / Math.sqrt(ratio)
  const minScale = Math.max(minEdge / Math.min(idealWidth, idealHeight), Math.sqrt(minPixels) / scale)
  const maxScale = Math.min(maxEdge / Math.max(idealWidth, idealHeight), Math.sqrt(maxPixels) / scale)
  const factor = Math.max(minScale, Math.min(maxScale, 1))
  const targetWidth = idealWidth * factor, targetHeight = idealHeight * factor
  let best
  let bestScore = Infinity
  for (let candidateWidth = minEdge; candidateWidth <= maxEdge; candidateWidth += step) {
    const { min, max } = customImageEdgeBounds(candidateWidth)
    const lower = w < h ? Math.max(min, candidateWidth + step) : min
    const upper = w > h ? Math.min(max, candidateWidth - step) : max
    if (lower > upper) continue
    const nearest = (value) => Math.max(lower, Math.min(upper, value))
    for (const candidateHeight of [nearest(up(targetHeight)), nearest(down(targetHeight)), nearest(up(candidateWidth / ratio)), nearest(down(candidateWidth / ratio))]) {
      const sizeError = Math.hypot(Math.log(candidateWidth / targetWidth), Math.log(candidateHeight / targetHeight))
      const ratioError = Math.abs(Math.log(candidateWidth / candidateHeight / ratio))
      const score = sizeError + 2 * ratioError
      if (score < bestScore) {
        best = { width: candidateWidth, height: candidateHeight }
        bestScore = score
      }
    }
  }
  return best
}
