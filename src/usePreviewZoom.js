import { useCallback, useEffect, useRef, useState } from 'react'

export const PREVIEW_MIN_ZOOM = 1
export const PREVIEW_MAX_ZOOM = 5
export const PREVIEW_ZOOM_STEP = 0.25

export function clampPreviewZoom(value, min = PREVIEW_MIN_ZOOM, max = PREVIEW_MAX_ZOOM) {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, value))
}

export function zoomFromWheelDelta(currentZoom, deltaY, { ctrlKey = false, deltaMode = 0, min = PREVIEW_MIN_ZOOM, max = PREVIEW_MAX_ZOOM } = {}) {
  const base = clampPreviewZoom(currentZoom, min, max)
  if (!Number.isFinite(deltaY) || deltaY === 0) return base
  const pixelDelta = deltaMode === 1 ? deltaY * 32 : deltaMode === 2 ? deltaY * 240 : deltaY
  const clampedDelta = Math.max(-240, Math.min(240, pixelDelta))
  const sensitivity = ctrlKey ? 0.01 : 0.0025
  return clampPreviewZoom(base * Math.exp(-clampedDelta * sensitivity), min, max)
}

export function touchDistance(touches) {
  if (!touches || touches.length < 2) return 0
  const dx = touches[0].clientX - touches[1].clientX
  const dy = touches[0].clientY - touches[1].clientY
  return Math.hypot(dx, dy)
}

export default function usePreviewZoom(resetKey, { keyboard = true, min = PREVIEW_MIN_ZOOM, max = PREVIEW_MAX_ZOOM, step = PREVIEW_ZOOM_STEP } = {}) {
  const containerRef = useRef(null)
  const [zoom, setZoomState] = useState(min)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)

  const zoomRef = useRef(min)
  const offsetRef = useRef({ x: 0, y: 0 })
  const dragRef = useRef(null)
  const suppressedClickAtRef = useRef(0)

  zoomRef.current = zoom
  offsetRef.current = offset

  const applyZoom = useCallback((nextValue) => {
    setZoomState((current) => {
      const resolved = typeof nextValue === 'function' ? nextValue(current) : nextValue
      const clamped = clampPreviewZoom(resolved, min, max)
      zoomRef.current = clamped
      if (clamped <= min) {
        offsetRef.current = { x: 0, y: 0 }
        setOffset({ x: 0, y: 0 })
      }
      return clamped
    })
  }, [max, min])

  const resetZoom = useCallback(() => {
    zoomRef.current = min
    offsetRef.current = { x: 0, y: 0 }
    setZoomState(min)
    setOffset({ x: 0, y: 0 })
    setDragging(false)
    dragRef.current = null
  }, [min])

  const zoomIn = useCallback(() => {
    applyZoom((current) => Math.round((current + step) * 100) / 100)
  }, [applyZoom, step])

  const zoomOut = useCallback(() => {
    applyZoom((current) => Math.round((current - step) * 100) / 100)
  }, [applyZoom, step])

  const toggleZoom = useCallback(() => {
    if (zoomRef.current > min) resetZoom()
    else applyZoom(Math.min(max, 2))
  }, [applyZoom, max, min, resetZoom])

  useEffect(() => {
    resetZoom()
  }, [resetKey, resetZoom])

  useEffect(() => {
    const element = containerRef.current
    if (!element) return undefined

    let gestureBaseZoom = null
    let pinchStartDistance = 0
    let pinchBaseZoom = min

    const onWheel = (event) => {
      event.preventDefault()
      event.stopPropagation()
      applyZoom((current) => zoomFromWheelDelta(current, event.deltaY, {
        ctrlKey: event.ctrlKey || event.metaKey,
        deltaMode: event.deltaMode,
        min,
        max,
      }))
    }

    const onGestureStart = (event) => {
      event.preventDefault()
      event.stopPropagation()
      gestureBaseZoom = zoomRef.current
    }

    const onGestureChange = (event) => {
      event.preventDefault()
      event.stopPropagation()
      const base = gestureBaseZoom ?? zoomRef.current
      if (typeof event.scale === 'number' && Number.isFinite(event.scale)) {
        applyZoom(base * event.scale)
      }
    }

    const onGestureEnd = (event) => {
      event.preventDefault()
      event.stopPropagation()
      gestureBaseZoom = null
    }

    const onTouchStart = (event) => {
      if (event.touches.length === 2) {
        pinchStartDistance = touchDistance(event.touches)
        pinchBaseZoom = zoomRef.current
        dragRef.current = null
        setDragging(false)
      }
    }

    const onTouchMove = (event) => {
      if (event.touches.length === 2 && pinchStartDistance > 0) {
        event.preventDefault()
        event.stopPropagation()
        const distance = touchDistance(event.touches)
        if (distance > 0) applyZoom(pinchBaseZoom * (distance / pinchStartDistance))
      }
    }

    const onTouchEnd = (event) => {
      if (event.touches.length < 2) {
        pinchStartDistance = 0
      }
    }

    element.addEventListener('wheel', onWheel, { passive: false })
    element.addEventListener('gesturestart', onGestureStart, { passive: false })
    element.addEventListener('gesturechange', onGestureChange, { passive: false })
    element.addEventListener('gestureend', onGestureEnd, { passive: false })
    element.addEventListener('touchstart', onTouchStart, { passive: true })
    element.addEventListener('touchmove', onTouchMove, { passive: false })
    element.addEventListener('touchend', onTouchEnd, { passive: true })
    element.addEventListener('touchcancel', onTouchEnd, { passive: true })

    return () => {
      element.removeEventListener('wheel', onWheel)
      element.removeEventListener('gesturestart', onGestureStart)
      element.removeEventListener('gesturechange', onGestureChange)
      element.removeEventListener('gestureend', onGestureEnd)
      element.removeEventListener('touchstart', onTouchStart)
      element.removeEventListener('touchmove', onTouchMove)
      element.removeEventListener('touchend', onTouchEnd)
      element.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [applyZoom, max, min])

  useEffect(() => {
    if (!keyboard) return undefined
    const onKeyDown = (event) => {
      const target = event.target
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if (event.key === '+' || event.key === '=' || event.code === 'NumpadAdd') {
        event.preventDefault()
        zoomIn()
      } else if (event.key === '-' || event.key === '_' || event.code === 'NumpadSubtract') {
        event.preventDefault()
        zoomOut()
      } else if (event.key === '0' || event.code === 'Numpad0') {
        event.preventDefault()
        resetZoom()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [keyboard, resetZoom, zoomIn, zoomOut])

  const onPointerDown = useCallback((event) => {
    if (event.button !== 0 || zoomRef.current <= min) return
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: offsetRef.current.x,
      originY: offsetRef.current.y,
      moved: false,
    }
    setDragging(true)
  }, [min])

  const onPointerMove = useCallback((event) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (Math.hypot(dx, dy) > 3) drag.moved = true
    const next = { x: drag.originX + dx, y: drag.originY + dy }
    offsetRef.current = next
    setOffset(next)
  }, [])

  const finishDrag = useCallback((event) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    if (drag.moved) suppressedClickAtRef.current = Date.now()
    dragRef.current = null
    setDragging(false)
    event.currentTarget.releasePointerCapture?.(event.pointerId)
  }, [])

  const shouldIgnoreBackdropClick = useCallback(() => Date.now() - suppressedClickAtRef.current < 260, [])

  const imageStyle = {
    transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
    transformOrigin: 'center',
    cursor: zoom > min ? (dragging ? 'grabbing' : 'grab') : 'zoom-in',
    transition: dragging ? 'none' : 'transform .08s ease-out',
    userSelect: 'none',
    WebkitUserDrag: 'none',
    touchAction: 'none',
  }

  const imageHandlers = {
    draggable: false,
    onPointerDown,
    onPointerMove,
    onPointerUp: finishDrag,
    onPointerCancel: finishDrag,
    onDoubleClick: (event) => {
      event.stopPropagation()
      toggleZoom()
    },
    onClick: (event) => event.stopPropagation(),
  }

  return {
    containerRef,
    zoom,
    offset,
    dragging,
    canZoomOut: zoom > min + 0.001,
    canZoomIn: zoom < max - 0.001,
    zoomIn,
    zoomOut,
    resetZoom,
    toggleZoom,
    imageStyle,
    imageHandlers,
    shouldIgnoreBackdropClick,
  }
}
