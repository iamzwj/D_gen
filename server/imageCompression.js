import sharp from 'sharp'

const MAX_INPUT_PIXELS = 64_000_000
const DIRECT_RASTER_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp'])

const DEFAULT_REFERENCE_OPTIONS = {
  maxEdge: 2048,
  passThroughBytes: 600 * 1024,
  maxBytes: 1_200 * 1024,
  allowWebp: true,
  preserveAlpha: true,
}

const DEFAULT_VISION_OPTIONS = {
  maxEdge: 1600,
  passThroughBytes: 350 * 1024,
  maxBytes: 500 * 1024,
  preserveDimensions: false,
}

function normalizeMime(mimeType) {
  const value = String(mimeType || '').split(';')[0].trim().toLowerCase()
  if (value === 'image/jpg') return 'image/jpeg'
  return value || 'image/png'
}

export function parseImageDataUrl(value) {
  if (typeof value !== 'string' || !value.startsWith('data:image/')) return null
  const match = value.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/i)
  if (!match) return null
  return { mimeType: normalizeMime(match[1]), buffer: Buffer.from(match[2], 'base64') }
}

export function toImageDataUrl(buffer, mimeType = 'image/jpeg') {
  return `data:${normalizeMime(mimeType)};base64,${buffer.toString('base64')}`
}

async function encodeJpegLadder(input, { background, steps, preserveDimensions = false }) {
  let best = null
  for (const [edge, quality] of steps) {
    let pipeline = sharp(input, { failOn: 'none', limitInputPixels: MAX_INPUT_PIXELS }).rotate()
    if (!preserveDimensions && edge) {
      pipeline = pipeline.resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true })
    }
    const buffer = await pipeline
      .flatten({ background })
      .jpeg({ quality, mozjpeg: true })
      .toBuffer()
    best = buffer
    if (buffer.length <= steps.maxBytes) return buffer
  }
  return best
}

async function encodeWebpLadder(input, { steps }) {
  let best = null
  for (const [edge, quality] of steps) {
    let pipeline = sharp(input, { failOn: 'none', limitInputPixels: MAX_INPUT_PIXELS }).rotate()
    if (edge) {
      pipeline = pipeline.resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true })
    }
    const buffer = await pipeline
      .webp({ quality, effort: 4 })
      .toBuffer()
    best = buffer
    if (buffer.length <= steps.maxBytes) return buffer
  }
  return best
}

/**
 * High-definition reference image compression for uploads and image/video generation models.
 * Keeps up to 2048px sharp detail while cutting multi-megabyte raw PNGs/photos to ~300KB–1.2MB.
 */
export async function compressReferenceImage(buffer, mimeType = 'image/png', options = {}) {
  const cfg = { ...DEFAULT_REFERENCE_OPTIONS, ...options }
  const normalizedMime = normalizeMime(mimeType)
  if (!Buffer.isBuffer(buffer) || !buffer.length) return { buffer, mimeType: normalizedMime, compressed: false }
  try {
    const meta = await sharp(buffer, { failOn: 'none', limitInputPixels: MAX_INPUT_PIXELS }).metadata()
    if ((meta.pages || 1) > 1 && normalizedMime === 'image/gif' && buffer.length <= 4 * 1024 * 1024) {
      return { buffer, mimeType: 'image/gif', compressed: false }
    }
    const width = meta.width || 0
    const height = meta.height || 0
    const needsResize = width > cfg.maxEdge || height > cfg.maxEdge
    const needsRotate = Boolean(meta.orientation && meta.orientation !== 1)
    const allowedDirect = DIRECT_RASTER_MIMES.has(normalizedMime) && (cfg.allowWebp || normalizedMime !== 'image/webp')
    if (!needsResize && !needsRotate && allowedDirect && buffer.length <= cfg.passThroughBytes) {
      return { buffer, mimeType: normalizedMime, compressed: false }
    }

    if (cfg.preserveAlpha && meta.hasAlpha && cfg.allowWebp) {
      const steps = [
        [cfg.maxEdge, 90],
        [cfg.maxEdge, 84],
        [Math.min(cfg.maxEdge, 1600), 84],
        [Math.min(cfg.maxEdge, 1600), 76],
      ]
      steps.maxBytes = cfg.maxBytes
      const encoded = await encodeWebpLadder(buffer, { steps })
      if (encoded && (needsResize || needsRotate || !allowedDirect || encoded.length < buffer.length)) {
        return { buffer: encoded, mimeType: 'image/webp', compressed: true }
      }
    }

    const background = meta.hasAlpha ? '#cbd5e1' : '#ffffff'
    const steps = [
      [cfg.maxEdge, 90],
      [cfg.maxEdge, 84],
      [Math.min(cfg.maxEdge, 1600), 84],
      [Math.min(cfg.maxEdge, 1600), 78],
    ]
    steps.maxBytes = cfg.maxBytes
    const encoded = await encodeJpegLadder(buffer, { background, steps })
    if (encoded && (needsResize || needsRotate || !allowedDirect || encoded.length < buffer.length)) {
      return { buffer: encoded, mimeType: 'image/jpeg', compressed: true }
    }
    return { buffer, mimeType: normalizedMime, compressed: false }
  } catch {
    return { buffer, mimeType: normalizedMime, compressed: false }
  }
}

/**
 * High-definition vision/LLM image compression for multimodal chat, compliance,
 * brand manual analysis, and PPT reconstruction (prevents upstream gateway timeouts).
 */
export async function compressVisionImage(buffer, mimeType = 'image/png', options = {}) {
  const cfg = { ...DEFAULT_VISION_OPTIONS, ...options }
  const normalizedMime = normalizeMime(mimeType)
  if (!Buffer.isBuffer(buffer) || !buffer.length) return { buffer, mimeType: normalizedMime, compressed: false }
  try {
    const meta = await sharp(buffer, { failOn: 'none', limitInputPixels: MAX_INPUT_PIXELS }).metadata()
    const width = meta.width || 0
    const height = meta.height || 0
    const needsResize = !cfg.preserveDimensions && (width > cfg.maxEdge || height > cfg.maxEdge)
    const needsRotate = Boolean(meta.orientation && meta.orientation !== 1)
    if (!needsResize && !needsRotate && DIRECT_RASTER_MIMES.has(normalizedMime) && buffer.length <= cfg.passThroughBytes) {
      return { buffer, mimeType: normalizedMime, compressed: false }
    }
    const background = meta.hasAlpha ? '#cbd5e1' : '#ffffff'
    const steps = cfg.preserveDimensions
      ? [[null, 86], [null, 78], [null, 70]]
      : [[cfg.maxEdge, 85], [Math.min(cfg.maxEdge, 1280), 78], [Math.min(cfg.maxEdge, 1024), 74]]
    steps.maxBytes = cfg.maxBytes
    const encoded = await encodeJpegLadder(buffer, {
      background,
      steps,
      preserveDimensions: cfg.preserveDimensions,
    })
    if (encoded) return { buffer: encoded, mimeType: 'image/jpeg', compressed: true }
    return { buffer, mimeType: normalizedMime, compressed: false }
  } catch {
    return { buffer, mimeType: normalizedMime, compressed: false }
  }
}

export async function compressImageDataUrl(value, mode = 'reference', options = {}) {
  const parsed = parseImageDataUrl(value)
  if (!parsed) return value
  const result = mode === 'vision'
    ? await compressVisionImage(parsed.buffer, parsed.mimeType, options)
    : await compressReferenceImage(parsed.buffer, parsed.mimeType, options)
  if (!result.compressed) return value
  return toImageDataUrl(result.buffer, result.mimeType)
}
