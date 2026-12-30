import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './icons.jsx'
import { knowledgeDownload, knowledgeRequest } from './knowledgeApi.js'
import './uploadPlusMenu.css'

const TYPE_LABELS = { all: '全部素材', ip: 'IP 形象', logo: '品牌 Logo' }

function PickerThumb({ asset }) {
  const [url, setUrl] = useState('')
  const sourcePath = asset.file ? `${asset.file}?thumb=1` : ''
  useEffect(() => {
    if (!sourcePath) return
    const controller = new AbortController()
    let objectUrl = ''
    knowledgeDownload(sourcePath, '', true, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) { URL.revokeObjectURL(result); return }
        objectUrl = result
        setUrl(result)
      })
      .catch(() => {})
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [sourcePath])
  return url ? <img src={url} alt={asset.name} loading="lazy" decoding="async" /> : <span className="upm-thumb-placeholder" />
}

function MaterialPickerModal({ maxSelect, onClose, onConfirm }) {
  const [catalog, setCatalog] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [type, setType] = useState('all')
  const [brand, setBrand] = useState('all')
  const [query, setQuery] = useState('')
  const [selectedIds, setSelectedIds] = useState([])

  useEffect(() => {
    const controller = new AbortController()
    knowledgeRequest('/material-library', undefined, 'GET', { signal: controller.signal })
      .then(({ assets }) => setCatalog((assets || []).filter((item) => item.file)))
      .catch((err) => { if (!controller.signal.aborted) setError(err.message || '素材库读取失败，请确认已登录') })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const brands = useMemo(() => (
    [...new Set((catalog || []).filter((asset) => asset.type === 'logo' && asset.brand).map((asset) => asset.brand))]
  ), [catalog])

  const visibleAssets = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (catalog || []).filter((asset) => {
      if (type !== 'all' && asset.type !== type) return false
      if (brand !== 'all' && asset.type === 'logo' && asset.brand !== brand) return false
      if (!q) return true
      return `${asset.name || ''} ${asset.kind || ''} ${asset.brand || ''} ${asset.variant || ''} ${asset.note || ''}`.toLowerCase().includes(q)
    })
  }, [catalog, type, brand, query])

  function toggleAsset(id) {
    setSelectedIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id)
      if (maxSelect > 0 && current.length >= maxSelect) return current
      return [...current, id]
    })
  }

  async function confirmSelection() {
    if (!selectedIds.length || busy) return
    setBusy(true)
    setError('')
    try {
      const chosen = (catalog || []).filter((asset) => selectedIds.includes(asset.id))
      const files = await Promise.all(chosen.map(async (asset) => {
        const blobUrl = await knowledgeDownload(asset.file, '', true)
        try {
          const response = await fetch(blobUrl)
          const blob = await response.blob()
          const ext = blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/webp' ? 'webp' : 'png'
          const baseName = String(asset.name || asset.id || 'material').replace(/[\\/:*?"<>|]/g, '_')
          const fileName = baseName.toLowerCase().endsWith(`.${ext}`) ? baseName : `${baseName}.${ext}`
          return new File([blob], fileName, { type: blob.type || 'image/png' })
        } finally {
          URL.revokeObjectURL(blobUrl)
        }
      }))
      await onConfirm(files)
      onClose()
    } catch (err) {
      setError(err.message || '素材导入失败，请重试')
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div className="upm-modal-backdrop" role="dialog" aria-modal="true" aria-label="从素材库选择" onClick={onClose}>
      <div className="upm-modal" onClick={(event) => event.stopPropagation()}>
        <header className="upm-modal-head">
          <div>
            <h2>从素材库选择</h2>
            <p>最多还能添加 {maxSelect} 项 · 选中后自动导入原图</p>
          </div>
          <button type="button" className="upm-close-btn" onClick={onClose} aria-label="关闭素材库选择">
            <Icon name="x" size={18} />
          </button>
        </header>

        <div className="upm-modal-toolbar">
          <div className="upm-tabs" role="tablist" aria-label="素材类别">
            {Object.entries(TYPE_LABELS).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={type === value}
                className={type === value ? 'active' : ''}
                onClick={() => { setType(value); if (value === 'ip') setBrand('all') }}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="upm-search">
            <Icon name="search" size={15} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索品牌、IP 或名称"
              aria-label="搜索素材"
            />
          </label>
        </div>

        {type !== 'ip' && brands.length > 0 && (
          <div className="upm-brand-row">
            <button type="button" className={brand === 'all' ? 'active' : ''} onClick={() => setBrand('all')}>全部品牌</button>
            {brands.map((item) => (
              <button key={item} type="button" className={brand === item ? 'active' : ''} onClick={() => setBrand(item)}>{item}</button>
            ))}
          </div>
        )}

        {error && <div className="upm-error" role="alert">{error}</div>}

        <div className="upm-grid-wrap">
          {!catalog && !error ? (
            <div className="upm-empty">正在读取素材库…</div>
          ) : !visibleAssets.length ? (
            <div className="upm-empty">没有找到匹配的可用素材</div>
          ) : (
            <div className="upm-grid">
              {visibleAssets.map((asset) => {
                const selected = selectedIds.includes(asset.id)
                const atLimit = !selected && maxSelect > 0 && selectedIds.length >= maxSelect
                return (
                  <button
                    key={asset.id}
                    type="button"
                    disabled={atLimit}
                    className={`upm-card${selected ? ' is-selected' : ''}${asset.variant === '反白' ? ' is-reversed' : ''}`}
                    onClick={() => toggleAsset(asset.id)}
                  >
                    <span className="upm-card-thumb">
                      <PickerThumb asset={asset} />
                      {selected && <span className="upm-check" aria-hidden="true"><Icon name="check" size={13} /></span>}
                    </span>
                    <span className="upm-card-meta">
                      <b>{asset.name}</b>
                      <small>{asset.type === 'logo' ? `${asset.brand || ''} · ${asset.variant || 'Logo'}` : (asset.kind || 'IP 形象')}</small>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <footer className="upm-modal-foot">
          <span>已选 <b>{selectedIds.length}</b> 项</span>
          <div>
            <button type="button" className="upm-btn-secondary" onClick={onClose} disabled={busy}>取消</button>
            <button
              type="button"
              className="upm-btn-primary"
              disabled={!selectedIds.length || busy}
              onClick={confirmSelection}
            >
              {busy ? '正在导入…' : `添加所选 (${selectedIds.length})`}
            </button>
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  )
}

export default function UploadPlusMenu({
  onUploadLocal,
  onPickFiles,
  disabled = false,
  remaining = 6,
  uploadLabel = '上传本地文件',
  title = '上传或从素材库选择',
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const wrapRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event) => {
      if (!wrapRef.current?.contains(event.target)) setMenuOpen(false)
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  return (
    <div className="upm-wrap" ref={wrapRef}>
      <button
        className="tool-button reference-add"
        type="button"
        title={title}
        aria-label={title}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        disabled={disabled}
        onClick={() => setMenuOpen((open) => !open)}
      >
        <Icon name="plus" size={18} />
      </button>

      {menuOpen && (
        <div className="upm-popover" role="menu">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false)
              onUploadLocal?.()
            }}
          >
            <Icon name="upload" size={15} />
            <span>{uploadLabel}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false)
              setPickerOpen(true)
            }}
          >
            <Icon name="library" size={15} />
            <span>从素材库选择</span>
          </button>
        </div>
      )}

      {pickerOpen && (
        <MaterialPickerModal
          maxSelect={Math.max(1, remaining)}
          onClose={() => setPickerOpen(false)}
          onConfirm={onPickFiles}
        />
      )}
    </div>
  )
}
