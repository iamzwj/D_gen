import { useEffect } from 'react'

const ZOOM_KEYS = new Set(['+', '=', '-', '_', '0'])
const ZOOM_CODES = new Set(['Equal', 'Minus', 'Digit0', 'NumpadAdd', 'NumpadSubtract', 'Numpad0'])

export function isBrowserZoomShortcut(event) {
  if (!event || !(event.ctrlKey || event.metaKey)) return false
  return ZOOM_KEYS.has(event.key) || ZOOM_CODES.has(event.code)
}

export default function useToolZoomLock(enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined
    const wheel = (event) => {
      if (event.ctrlKey || event.metaKey) event.preventDefault()
    }
    const gesture = (event) => event.preventDefault()
    const touchMove = (event) => {
      if (event.touches && event.touches.length > 1) event.preventDefault()
    }
    const key = (event) => {
      if (isBrowserZoomShortcut(event)) event.preventDefault()
    }
    window.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', key)
    document.addEventListener('touchmove', touchMove, { passive: false })
    for (const name of ['gesturestart', 'gesturechange', 'gestureend']) {
      document.addEventListener(name, gesture, { passive: false })
    }
    return () => {
      window.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', key)
      document.removeEventListener('touchmove', touchMove)
      for (const name of ['gesturestart', 'gesturechange', 'gestureend']) {
        document.removeEventListener(name, gesture)
      }
    }
  }, [enabled])
}
