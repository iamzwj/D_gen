import './autoGrowTextareas.js'
import { Component, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import GlobalBackground from './GlobalBackground.jsx'
import { applyAccentTheme, readAccentTheme } from './accentThemes.js'
import './styles.css'
import { installMediaDragDownload } from './mediaDragDownload.js'

class SafeBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    if (this.state.hasError) return this.props.fallback ?? null
    return this.props.children
  }
}

document.title = 'D-Gen'
installMediaDragDownload(document)
applyAccentTheme(readAccentTheme())

// Keep the browser's broken-image glyph out of every image surface; individual
// views can still display their own loading and error states around the image.
document.addEventListener('error', (event) => {
  if (event.target instanceof HTMLImageElement) event.target.classList.add('image-unavailable')
}, true)
document.addEventListener('load', (event) => {
  if (event.target instanceof HTMLImageElement) event.target.classList.remove('image-unavailable')
}, true)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SafeBoundary fallback={<div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#0e1015', color: '#f5f5f5', padding: 24, textAlign: 'center' }}><div><h2 style={{ margin: '0 0 8px' }}>页面遇到异常</h2><p style={{ margin: '0 0 16px', color: '#a0a6b3' }}>请刷新页面重试。</p><button type="button" onClick={() => window.location.reload()} style={{ padding: '8px 18px', borderRadius: 10, border: '1px solid rgba(255,255,255,.2)', background: '#1c202a', color: '#fff', cursor: 'pointer' }}>重新加载</button></div></div>}>
      <App />
    </SafeBoundary>
    <SafeBoundary fallback={null}>
      <GlobalBackground />
    </SafeBoundary>
  </StrictMode>,
)
