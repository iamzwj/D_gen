export const MAX_REFERENCE_IMAGE_BYTES = Math.round(1.2 * 1024 * 1024)
export const MAX_UPLOAD_RAW_IMAGE_BYTES = 30 * 1024 * 1024

const IMAGE_FILE_PATTERN = /\.(png|jpe?g|webp|gif|heic|heif|avif|bmp|tiff?)$/i
const DIRECT_UPLOAD_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const DEFAULT_MAX_EDGE = 2048
const DEFAULT_PASS_THROUGH_BYTES = 400 * 1024
const MIN_CANVAS_EDGE = 1280
const WEBP_QUALITY_STEPS = [0.92, 0.88, 0.82, 0.76]
const JPEG_QUALITY_STEPS = [0.90, 0.86, 0.80, 0.74]
const HARD_MAX_BYTES = 8 * 1024 * 1024

export function isSupportedImageFile(file) {
  return Boolean(file) && (file.type?.startsWith('image/') || IMAGE_FILE_PATTERN.test(file.name || ''))
}

function replaceFileExtension(name, extension) {
  const base = String(name || 'reference-image').replace(/\.[^/.]+$/, '') || 'reference-image'
  return `${base}.${extension}`
}

function canvasBlob(canvas, mimeType, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('浏览器无法压缩这张图片')), mimeType, quality)
  })
}

async function decodeImage(file) {
  if ('createImageBitmap' in window) {
    const bitmap = await createImageBitmap(file)
    return { image: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() }
  }

  const url = URL.createObjectURL(file)
  try {
    const image = await new Promise((resolve, reject) => {
      const element = new Image()
      element.onload = () => resolve(element)
      element.onerror = () => reject(new Error('浏览器无法读取这张图片'))
      element.src = url
    })
    return { image, width: image.naturalWidth, height: image.naturalHeight, close: () => URL.revokeObjectURL(url) }
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}

function dimensionsWithinLimit(width, height, maxEdge, scale = 1) {
  const initialScale = Math.min(1, maxEdge / Math.max(width, height)) * scale
  return {
    width: Math.max(1, Math.round(width * initialScale)),
    height: Math.max(1, Math.round(height * initialScale)),
  }
}

function prefersAlphaWebp(file) {
  const mime = String(file?.type || '').toLowerCase()
  const name = String(file?.name || '').toLowerCase()
  return mime === 'image/png' || mime === 'image/webp' || /\.(png|webp)$/i.test(name)
}

/**
 * High-definition client-side image compression for all uploads and AI references.
 * Preserves sharp detail up to 2048px while shrinking raw PNGs and camera photos to ~300KB–1.2MB.
 */
export async function compressImageForUpload(file, options = MAX_REFERENCE_IMAGE_BYTES) {
  const cfg = typeof options === 'number'
    ? { maxBytes: options, maxEdge: DEFAULT_MAX_EDGE, passThroughBytes: Math.min(DEFAULT_PASS_THROUGH_BYTES, options) }
    : {
        maxBytes: options?.maxBytes ?? MAX_REFERENCE_IMAGE_BYTES,
        maxEdge: options?.maxEdge ?? DEFAULT_MAX_EDGE,
        passThroughBytes: options?.passThroughBytes ?? DEFAULT_PASS_THROUGH_BYTES,
      }

  const fileMime = String(file?.type || '').toLowerCase()
  const fileName = file?.name || 'reference-image.jpg'
  if (fileMime === 'image/gif' && file.size <= 4 * 1024 * 1024) return file

  let decoded
  let smallest = null
  try {
    decoded = await decodeImage(file)
    const needsResize = Math.max(decoded.width, decoded.height) > cfg.maxEdge
    if (!needsResize && DIRECT_UPLOAD_MIMES.has(fileMime) && file.size <= cfg.passThroughBytes) {
      return file
    }

    const useWebp = prefersAlphaWebp(file)
    const canvas = document.createElement('canvas')
    let scale = 1

    while (true) {
      const { width, height } = dimensionsWithinLimit(decoded.width, decoded.height, cfg.maxEdge, scale)
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d', { alpha: useWebp })
      if (!context) throw new Error('浏览器无法压缩这张图片')
      if (useWebp) {
        context.clearRect(0, 0, width, height)
      } else {
        context.fillStyle = '#ffffff'
        context.fillRect(0, 0, width, height)
      }
      context.drawImage(decoded.image, 0, 0, width, height)

      let encodedMime = useWebp ? 'image/webp' : 'image/jpeg'
      let qualitySteps = useWebp ? WEBP_QUALITY_STEPS : JPEG_QUALITY_STEPS
      if (useWebp) {
        const probe = await canvasBlob(canvas, 'image/webp', qualitySteps[0])
        if (probe.type !== 'image/webp') {
          context.fillStyle = '#ffffff'
          context.fillRect(0, 0, width, height)
          context.drawImage(decoded.image, 0, 0, width, height)
          encodedMime = 'image/jpeg'
          qualitySteps = JPEG_QUALITY_STEPS
        } else {
          if (!smallest || probe.size < smallest.size) smallest = { blob: probe, mime: 'image/webp' }
          if (probe.size <= cfg.maxBytes) {
            if (!needsResize && DIRECT_UPLOAD_MIMES.has(fileMime) && probe.size >= file.size) return file
            return new File([probe], replaceFileExtension(fileName, 'webp'), { type: 'image/webp' })
          }
          qualitySteps = qualitySteps.slice(1)
        }
      }

      const extension = encodedMime === 'image/webp' ? 'webp' : 'jpg'
      for (const quality of qualitySteps) {
        const blob = await canvasBlob(canvas, encodedMime, quality)
        if (!smallest || blob.size < smallest.size) smallest = { blob, mime: encodedMime }
        if (blob.size <= cfg.maxBytes) {
          if (!needsResize && DIRECT_UPLOAD_MIMES.has(fileMime) && blob.size >= file.size) return file
          return new File([blob], replaceFileExtension(fileName, extension), { type: encodedMime })
        }
      }

      if (Math.max(width, height) <= MIN_CANVAS_EDGE) break
      scale *= 0.82
    }

    if (smallest && smallest.blob.size <= Math.max(cfg.maxBytes, HARD_MAX_BYTES)) {
      const extension = smallest.mime === 'image/webp' ? 'webp' : 'jpg'
      if (!needsResize && DIRECT_UPLOAD_MIMES.has(fileMime) && smallest.blob.size >= file.size && file.size <= HARD_MAX_BYTES) return file
      return new File([smallest.blob], replaceFileExtension(fileName, extension), { type: smallest.mime })
    }
  } catch {
    if (DIRECT_UPLOAD_MIMES.has(fileMime) && file.size <= HARD_MAX_BYTES) return file
    throw new Error(`无法自动压缩“${fileName}”，请换用 PNG、JPG 或 WebP 图片`)
  } finally {
    decoded?.close()
  }

  throw new Error(`无法将“${fileName}”压缩到上传限制以内`)
}
