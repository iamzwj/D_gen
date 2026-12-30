import { CloudCardAdmin } from './CloudCards.jsx'
import usePreviewZoom from './usePreviewZoom.js'
import { ACCOUNT_IDENTITY_LABELS } from '../shared/accountIdentity.js'
import { userError } from './userErrors.js'
import { lazy, Suspense, Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { getAdminOverview, getModelMarket, getServerStatus, refreshServerStatus } from './api.js'
import { Icon } from './icons.jsx'
import './adminStudio.css'

const FeatureHeatmap = lazy(()=>import('./FeatureHeatmap.jsx'))

function displayTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '时间未知'
  return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(date)
}

function AdminImageGrid({ images, onSelect }) {
  const gridRef = useRef(null)

  useLayoutEffect(() => {
    const grid = gridRef.current
    const firstTile = grid.firstElementChild
    function fitRows() {
      const { rowGap, paddingBlockStart, paddingBlockEnd } = getComputedStyle(grid)
      const height = firstTile.getBoundingClientRect().height * 5 + parseFloat(rowGap) * 4
      grid.style.maxBlockSize = `${height + parseFloat(paddingBlockStart) + parseFloat(paddingBlockEnd)}px`
    }
    const observer = new ResizeObserver(fitRows)
    observer.observe(grid)
    observer.observe(firstTile)
    fitRows()
    return () => observer.disconnect()
  }, [])

  return <div className="admin-image-grid" ref={gridRef} tabIndex={0} role="region" aria-label="生成图片">
    {images.map(image => <button type="button" key={image.id} onClick={() => onSelect(image)} title="查看图片详细信息">
      <img src={image.thumbnailUrl || image.url} alt="生成图片" loading="lazy"/>
    </button>)}
  </div>
}

function ImageDetails({ item, onClose }) {
  const previewZoom = usePreviewZoom(item?.url || '', { keyboard: Boolean(item) })
  useEffect(() => {
    if (!item) return undefined
    const onKeyDown = (event) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [item, onClose])
  if (!item) return null
  return <div className="admin-image-modal-scrim" role="presentation" onMouseDown={() => { if (!previewZoom.shouldIgnoreBackdropClick()) onClose() }}>
    <section className="admin-image-modal glass-strong" role="dialog" aria-modal="true" aria-label="图片详细信息" onMouseDown={(event) => event.stopPropagation()}>
      <button className="admin-modal-close" type="button" onClick={onClose} aria-label="关闭"><Icon name="x" size={18}/></button>
      <div ref={previewZoom.containerRef} className="admin-image-preview-stage">
        <img src={item.url} alt="生成图片" style={previewZoom.imageStyle} {...previewZoom.imageHandlers}/>
        <div className="admin-image-zoom" onClick={(event) => event.stopPropagation()}>
          <button type="button" aria-label="缩小图片" disabled={!previewZoom.canZoomOut} onClick={previewZoom.zoomOut}>−</button>
          <button type="button" aria-label="重置图片缩放" onClick={previewZoom.resetZoom}>{Math.round(previewZoom.zoom * 100)}%</button>
          <button type="button" aria-label="放大图片" disabled={!previewZoom.canZoomIn} onClick={previewZoom.zoomIn}>＋</button>
        </div>
      </div>
      <div className="admin-image-details">
        <div><span>生成时间</span><b>{displayTime(item.createdAt)}</b></div>
        <div><span>模型</span><b>{item.model || '—'}</b></div>
        <div><span>分辨率</span><b>{item.resolution || '—'}</b></div>
        <div><span>画面比例</span><b>{item.aspectRatio || '—'}</b></div>
        <label><span>提示词</span><p>{item.prompt || '—'}</p></label>
      </div>
    </section>
  </div>
}

const modelCategories = [['image', '图片'], ['video', '视频'], ['text', '大语言']]
const modelStatuses = { available: '可用', failed: '巡检失败', timeout: '等待超时' }

function ModelMarket() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [previous, setPrevious] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    let timer
    async function refresh() {
      try {
        setData(await getModelMarket(controller.signal))
        setError('')
      } catch (requestError) {
        if (!controller.signal.aborted) setError(userError(requestError.message) || '模型巡检加载失败')
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 30_000)
      }
    }
    void refresh()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [])

  const showPrevious = previous && data?.reports.length > 1
  const report = data?.reports[showPrevious ? 1 : 0]
  return <section className="model-market" aria-labelledby="model-market-title">
    <header>
      <div><h2 id="model-market-title">模型广场</h2><p>每天 {data?.schedule.join('、') || '09:00、13:30'}（北京时间）巡检并发布结果</p></div>
      {data?.reports.length > 1 && <button type="button" onClick={() => setPrevious(!previous)}>{showPrevious ? '查看最新结果' : '查看上次结果'}</button>}
    </header>
    {error && <p className="admin-error" role="alert">{error}</p>}
    <p role="status">{[data?.running ? '本轮巡检中' : data?.interrupted ? '最近一轮巡检中断' : '', report ? `${report.slot} 批次 · ${displayTime(report.checkedAt)} 发布` : data ? '等待首轮巡检结果' : '加载巡检记录…'].filter(Boolean).join(' · ')}</p>
    {data && <div className="model-market-grid">{['GRSAI', 'MAIzi'].map((provider) => (
      <section className="model-market-provider" key={provider}>
        <h3>{provider}</h3>
        {modelCategories.map(([category, label]) => {
          const models = data.models.filter((item) => item.provider === provider && item.category === category)
          return <div className="model-market-category" key={category}>
            <h4>{label}</h4>
            {models.length ? <ul>{models.map(({ model, label: name }) => {
              const result = report?.results.find((item) => item.model === model && item.provider === provider)
              return <li key={model}>
                <span>{name || model}{name && name !== model && <small>{model}</small>}</span>
                <span className={`model-market-status ${result?.status || ''}`}>{modelStatuses[result?.status] || '待检测'}</span>
              </li>
            })}</ul> : <p>当前无接入模型</p>}
          </div>
        })}
      </section>
    ))}</div>}
  </section>
}

function formatBytes(bytes) {
  const value = Number(bytes)
  if (!Number.isFinite(value) || value < 0) return '—'
  if (value >= 1024 ** 3) return `${(value / (1024 ** 3)).toFixed(value >= 10 * 1024 ** 3 ? 1 : 2)} GB`
  if (value >= 1024 ** 2) return `${(value / (1024 ** 2)).toFixed(1)} MB`
  if (value >= 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${Math.round(value)} B`
}

function formatUptime(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const mins = Math.floor((total % 3600) / 60)
  if (days > 0) return `${days} 天 ${hours} 小时`
  if (hours > 0) return `${hours} 小时 ${mins} 分钟`
  return `${mins} 分钟`
}

function usageTone(percent) {
  const value = Number(percent) || 0
  if (value >= 85) return 'is-danger'
  if (value >= 70) return 'is-warn'
  return 'is-ok'
}

const SNAPSHOT_SOURCE_LABELS = {
  scheduled: '每日定时',
  manual: '手动刷新',
  startup: '首次采集',
}

function ServerStatusPanel() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    getServerStatus(controller.signal)
      .then((res) => setData(res))
      .catch((err) => {
        if (!controller.signal.aborted) setError(userError(err.message) || '无法加载服务器状态')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  async function handleRefresh() {
    if (refreshing) return
    setRefreshing(true)
    setError('')
    try {
      const next = await refreshServerStatus()
      setData(next)
    } catch (err) {
      setError(userError(err.message) || '刷新服务器状态失败')
    } finally {
      setRefreshing(false)
    }
  }

  const latest = data?.latest
  const history = Array.isArray(data?.history) ? data.history : []
  const primaryDisk = latest?.disks?.[0] || null
  const cpuLoadRatio = latest?.cpu?.cores
    ? Math.min(100, Math.round(((latest.cpu.load1m || 0) / latest.cpu.cores) * 100))
    : 0

  return <section className="server-status" aria-labelledby="server-status-title">
    <header className="server-status-head">
      <div>
        <h2 id="server-status-title">服务器状态</h2>
        <p>
          每天 {data?.schedule || '09:00'}（北京时间）自动更新快照
          {latest ? ` · 最近采集：${displayTime(latest.capturedAt)}（${SNAPSHOT_SOURCE_LABELS[latest.source] || '定时'}）` : ''}
        </p>
      </div>
      <button type="button" className="admin-refresh-btn" onClick={() => void handleRefresh()} disabled={refreshing || loading}>
        <Icon name="redo" size={13}/>
        <span>{refreshing ? '采集中…' : '立即采集'}</span>
      </button>
    </header>

    {error && <div className="admin-error" role="alert">{error}</div>}
    {loading && !latest ? <div className="admin-loading"><i/><span>正在加载服务器状态…</span></div> : !latest ? <div className="admin-images-empty">暂无服务器状态快照</div> : <>
      <div className="admin-kpi-grid server-kpi-grid">
        <section className="admin-kpi-card">
          <header className="admin-kpi-head">
            <h2>内存占用</h2>
            <span className={`server-status-pill ${usageTone(latest.memory?.usedPercent)}`}>{latest.memory?.usedPercent ?? 0}%</span>
          </header>
          <div className="admin-kpi-hero">
            <strong>{formatBytes(latest.memory?.usedBytes)}</strong>
            <span>/ {formatBytes(latest.memory?.totalBytes)}</span>
          </div>
          <div className={`admin-progress server-progress ${usageTone(latest.memory?.usedPercent)}`} aria-label={`内存占用 ${latest.memory?.usedPercent ?? 0}%`}>
            <span style={{ width: `${Math.min(100, Math.max(0, latest.memory?.usedPercent || 0))}%` }}/>
          </div>
          <footer className="admin-kpi-meta">
            <span>可用 <b>{formatBytes(latest.memory?.freeBytes)}</b></span>
            <span>Node RSS <b>{formatBytes(latest.memory?.processRssBytes)}</b></span>
          </footer>
        </section>

        <section className="admin-kpi-card">
          <header className="admin-kpi-head">
            <h2>磁盘容量</h2>
            {primaryDisk && <span className={`server-status-pill ${usageTone(primaryDisk.usedPercent)}`}>{primaryDisk.usedPercent}%</span>}
          </header>
          {primaryDisk ? <>
            <div className="admin-kpi-hero">
              <strong>{formatBytes(primaryDisk.usedBytes)}</strong>
              <span>/ {formatBytes(primaryDisk.totalBytes)}</span>
            </div>
            <div className={`admin-progress server-progress ${usageTone(primaryDisk.usedPercent)}`} aria-label={`磁盘占用 ${primaryDisk.usedPercent}%`}>
              <span style={{ width: `${Math.min(100, Math.max(0, primaryDisk.usedPercent || 0))}%` }}/>
            </div>
            <footer className="admin-kpi-meta">
              <span>剩余 <b>{formatBytes(primaryDisk.freeBytes)}</b></span>
              <span>挂载 <b>{primaryDisk.path}</b></span>
            </footer>
          </> : <div className="admin-images-empty">当前环境暂未提供磁盘容量数据</div>}
        </section>

        <section className="admin-kpi-card">
          <header className="admin-kpi-head">
            <h2>CPU 与负载</h2>
            <span className={`server-status-pill ${usageTone(cpuLoadRatio)}`}>{latest.cpu?.cores ?? 1} 核</span>
          </header>
          <div className="admin-kpi-hero">
            <strong>{Number(latest.cpu?.load1m ?? 0).toFixed(2)}</strong>
            <span>1 分钟负载</span>
          </div>
          <div className="admin-kpi-subgrid is-two">
            <div>
              <span>5 分钟</span>
              <b>{Number(latest.cpu?.load5m ?? 0).toFixed(2)}</b>
            </div>
            <div>
              <span>15 分钟</span>
              <b>{Number(latest.cpu?.load15m ?? 0).toFixed(2)}</b>
            </div>
          </div>
        </section>
      </div>

      <section className="admin-feature-card server-host-card">
        <header className="admin-feature-head">
          <h2>主机与运行环境</h2>
        </header>
        <div className="server-host-grid">
          <div><span>主机名</span><b>{latest.host?.hostname || '—'}</b></div>
          <div><span>操作系统</span><b>{[latest.host?.type, latest.host?.release].filter(Boolean).join(' ') || '—'}</b></div>
          <div><span>架构</span><b>{latest.host?.arch || '—'}</b></div>
          <div><span>Node.js</span><b>{latest.host?.nodeVersion || '—'}</b></div>
          <div><span>系统运行</span><b>{formatUptime(latest.host?.uptimeSeconds)}</b></div>
          <div><span>服务运行</span><b>{formatUptime(latest.host?.processUptimeSeconds)}</b></div>
          <div><span>CPU 型号</span><b className="server-cpu-model" title={latest.cpu?.model}>{latest.cpu?.model || '—'}</b></div>
          <div><span>堆内存</span><b>{formatBytes(latest.memory?.processHeapUsedBytes)} / {formatBytes(latest.memory?.processHeapTotalBytes)}</b></div>
        </div>
      </section>

      {latest.disks?.length > 1 && (
        <section className="admin-feature-card">
          <header className="admin-feature-head"><h2>挂载磁盘明细</h2></header>
          <div className="admin-identity-list glass-strong">
            <table>
              <thead><tr><th scope="col">挂载点</th><th scope="col">已用</th><th scope="col">剩余</th><th scope="col">总容量</th><th scope="col" className="admin-col-num">使用率</th></tr></thead>
              <tbody>{latest.disks.map((disk) => (
                <tr key={disk.path}>
                  <td>{disk.path}</td>
                  <td>{formatBytes(disk.usedBytes)}</td>
                  <td>{formatBytes(disk.freeBytes)}</td>
                  <td>{formatBytes(disk.totalBytes)}</td>
                  <td className="admin-col-num">{disk.usedPercent}%</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}

      {history.length > 0 && (
        <section className="admin-feature-card">
          <header className="admin-feature-head"><h2>近期每日快照</h2></header>
          <div className="admin-identity-list glass-strong">
            <table>
              <thead>
                <tr>
                  <th scope="col">采集时间</th>
                  <th scope="col">来源</th>
                  <th scope="col">内存占用</th>
                  <th scope="col">磁盘占用</th>
                  <th scope="col" className="admin-col-num">负载 (1m/5m/15m)</th>
                </tr>
              </thead>
              <tbody>{history.map((item, idx) => {
                const disk = item.disks?.[0]
                return <tr key={`${item.capturedAt}-${idx}`}>
                  <td>{displayTime(item.capturedAt)}</td>
                  <td>{SNAPSHOT_SOURCE_LABELS[item.source] || '定时'}</td>
                  <td>{formatBytes(item.memory?.usedBytes)} ({item.memory?.usedPercent ?? 0}%)</td>
                  <td>{disk ? `${formatBytes(disk.usedBytes)} (${disk.usedPercent}%)` : '—'}</td>
                  <td className="admin-col-num">{Number(item.cpu?.load1m ?? 0).toFixed(2)} / {Number(item.cpu?.load5m ?? 0).toFixed(2)} / {Number(item.cpu?.load15m ?? 0).toFixed(2)}</td>
                </tr>
              })}</tbody>
            </table>
          </div>
        </section>
      )}
    </>}
  </section>
}

export default function AdminStudio() {
  const [section, setSection] = useState('accounts')
  const [overview, setOverview] = useState(null)
  const [selectedImage, setSelectedImage] = useState(null)
  const [expandedUsers, setExpandedUsers] = useState(() => new Set())
  const [identitiesExpanded, setIdentitiesExpanded] = useState(false)
  const [sortBySpent, setSortBySpent] = useState('desc') // null | 'desc' | 'asc'
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  async function refresh() {
    setLoading(true); setError('')
    try { setOverview(await getAdminOverview()) } catch (requestError) { setError(userError(requestError.message) || '后台数据加载失败') }
    finally { setLoading(false) }
  }

  useEffect(() => { void refresh() }, [])

  const imagesByUser = useMemo(() => {
    const grouped = new Map()
    for (const image of overview?.images || []) {
      const list = grouped.get(image.userId) || []
      list.push(image)
      grouped.set(image.userId, list)
    }
    return grouped
  }, [overview])

  const users = overview?.users || []
  const sortedUsers = useMemo(() => {
    if (!sortBySpent) return users
    return [...users].sort((a, b) => {
      const diff = (Number(b.totalSpentCredits ?? b.spentCredits) || 0) - (Number(a.totalSpentCredits ?? a.spentCredits) || 0)
      if (diff !== 0) return sortBySpent === 'desc' ? diff : -diff
      return (imagesByUser.get(b.id)?.length || 0) - (imagesByUser.get(a.id)?.length || 0)
    })
  }, [users, sortBySpent, imagesByUser])
  const toggleSortBySpent = () => setSortBySpent((cur) => (cur === 'desc' ? 'asc' : 'desc'))
  const metrics = overview?.metrics || {}
  const number = (value) => value == null ? '—' : new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 }).format(value)
  const percent = (value) => value == null ? '—' : `${value.toFixed(2)}%`
  const yuan = (value) => value == null ? '—' : `¥${Number(value).toFixed(2)}`
  const featureStats = metrics.featureStats || {}
  const toolMetrics = Array.isArray(featureStats.tools)
    ? featureStats.tools.map((tool) => ({ label: tool.label, value: Number(tool.count ?? 0) }))
    : []
  const coreMetrics = [
    { label: '累计生图', value: Number(metrics.totalImages ?? 0) },
    { label: '对话', value: Number(featureStats.chat ?? 0) },
    { label: '生成 HTML', value: Number(featureStats.html ?? 0) },
    { label: '视频创作', value: Number(featureStats.video ?? 0) },
    { label: '合规审核', value: Number(featureStats.compliance ?? 0) },
  ]
  const allFeatures = [...coreMetrics, ...toolMetrics]
  const regRate = Number.isFinite(Number(metrics.registrationRate))
    ? Math.min(100, Math.max(0, Number(metrics.registrationRate)))
    : 0

  return <section className="workspace admin-workspace">
    <div className="admin-page">
      <header className="admin-heading"><div><span>ADMINISTRATION</span><h1>后台管理</h1></div></header>
      <div className="admin-toolbar">
        <nav className="admin-sections" aria-label="后台管理功能">
          <button type="button" aria-pressed={section === 'accounts'} onClick={() => setSection('accounts')}>账号概览</button>
          <button type="button" aria-pressed={section === 'heat'} onClick={() => setSection('heat')}>功能点击热力图</button>
          <button type="button" aria-pressed={section === 'models'} onClick={() => setSection('models')}>模型广场</button>
          <button type="button" aria-pressed={section === 'cloud-cards'} onClick={() => setSection('cloud-cards')}>卡密管理</button>
          <button type="button" aria-pressed={section === 'server'} onClick={() => setSection('server')}>服务器状态</button>
        </nav>
        {section === 'accounts' && overview && (
          <button type="button" className="admin-refresh-btn" onClick={() => void refresh()} disabled={loading}>
            <Icon name="redo" size={13}/>
            <span>{loading ? '刷新中…' : '刷新数据'}</span>
          </button>
        )}
      </div>
      {section === 'heat' ? <Suspense fallback={<div>加载中…</div>}><FeatureHeatmap/></Suspense> : section === 'models' ? <ModelMarket/> : section === 'cloud-cards' ? <CloudCardAdmin/> : section === 'server' ? <ServerStatusPanel/> : error ? <div className="admin-error" role="alert">{error}</div> : loading && !overview ? <div className="admin-loading"><i/><span>正在加载后台数据…</span></div> : <>
        <div className="admin-kpi-grid">
          <section className="admin-kpi-card">
            <header className="admin-kpi-head">
              <h2>账号注册</h2>
            </header>
            <div className="admin-kpi-hero">
              <strong>{number(metrics.registeredUsers ?? users.length)}</strong>
              <span>注册用户</span>
            </div>
            <div className="admin-progress" aria-label={`白名单注册率 ${percent(metrics.registrationRate)}`}>
              <span style={{ width: `${regRate}%` }}/>
            </div>
            <footer className="admin-kpi-meta">
              <span>白名单 <b>{number(metrics.whitelistCount)}</b></span>
              <span>注册率 <b>{percent(metrics.registrationRate)}</b></span>
            </footer>
          </section>

          <section className="admin-kpi-card">
            <header className="admin-kpi-head">
              <h2>用户活跃</h2>
            </header>
            <div className="admin-kpi-hero">
              <strong>{number(metrics.dailyActive)}</strong>
              <span>今日活跃</span>
            </div>
            <div className="admin-kpi-subgrid">
              <div><span>本月</span><b>{number(metrics.monthlyActive)}</b></div>
              <div><span>累计</span><b>{number(metrics.totalActive)}</b></div>
              <div><span>7 日均</span><b>{number(metrics.weeklyAverage)}</b></div>
            </div>
          </section>

          <section className="admin-kpi-card">
            <header className="admin-kpi-head">
              <h2>积分消耗</h2>
              <span className="admin-kpi-tag">粗略成本 {yuan(metrics.estimatedCostYuan)}</span>
            </header>
            <div className="admin-kpi-hero">
              <strong>{number(metrics.totalSpentCredits)}</strong>
              <span>总消耗积分</span>
            </div>
            <div className="admin-kpi-subgrid is-two">
              <div>
                <span>营销部</span>
                <b>{number(metrics.marketingSpentCredits ?? 0)}</b>
                <small>{yuan(metrics.marketingCostYuan ?? 0)}</small>
              </div>
              <div>
                <span>非营销部</span>
                <b>{number(metrics.nonMarketingSpentCredits ?? 0)}</b>
                <small>{yuan(metrics.nonMarketingCostYuan ?? 0)}</small>
              </div>
            </div>
          </section>
        </div>

        <section className="admin-feature-card">
          <header className="admin-feature-head">
            <h2>功能使用</h2>
          </header>
          <div className="admin-feature-grid">
            {allFeatures.map((item) => (
              <div key={item.label} className={`admin-feature-tile${item.value === 0 ? ' is-zero' : ''}`}>
                <span>{item.label}</span>
                <b>{number(item.value)}</b>
              </div>
            ))}
          </div>
        </section>
        <h2 className="admin-users-heading">用户与生成记录 <span>{users.length} 位用户</span></h2>
        <div className="admin-user-list admin-user-table glass-strong" tabIndex={0} role="region" aria-label="用户与生成记录">
          <table>
            <thead>
              <tr>
                <th scope="col">邮箱</th>
                <th scope="col">注册时间</th>
                <th scope="col">
                  <button
                    type="button"
                    className={`admin-sort-btn${sortBySpent ? ' is-active' : ''}`}
                    onClick={toggleSortBySpent}
                    title="按积分消耗排序"
                  >
                    <span>生成记录</span>
                    <span className="admin-sort-indicator" aria-hidden="true">
                      {sortBySpent === 'desc' ? '↓' : sortBySpent === 'asc' ? '↑' : '↕'}
                    </span>
                  </button>
                </th>
                <th scope="col" className="admin-col-num">剩余积分</th>
              </tr>
            </thead>
            <tbody>
              {sortedUsers.map((user) => {
                const images = imagesByUser.get(user.id) || []
                const spentCredits = Number(user.totalSpentCredits ?? user.spentCredits) || 0
                const expanded = expandedUsers.has(user.id)
                const toggleUser = () => setExpandedUsers((current) => {
                  const next = new Set(current)
                  if (next.has(user.id)) next.delete(user.id)
                  else next.add(user.id)
                  return next
                })
                return <Fragment key={user.id}>
                  <tr className={`admin-user-row${expanded ? ' expanded' : ''}`} onClick={toggleUser}>
                    <td>
                      <button
                        className="admin-user-toggle"
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={`admin-images-${user.id}`}
                        onClick={(event) => { event.stopPropagation(); toggleUser() }}
                      >
                        <span className="admin-user-chevron" aria-hidden="true">{expanded ? '⌄' : '›'}</span>
                        <b>{user.email}</b>
                      </button>
                    </td>
                    <td className="admin-user-muted">{displayTime(user.createdAt)}</td>
                    <td className="admin-user-muted">
                      {[
                        `${images.length} 张`,
                        user.videoCount > 0 ? `${user.videoCount} 视频` : '',
                        user.digitalHumanCount > 0 ? `${user.digitalHumanCount} 数字人` : '',
                        user.chatCount > 0 ? `${user.chatCount} 对话` : '',
                      ].filter(Boolean).join(' · ')}
                      {spentCredits > 0 ? <span className="admin-spent-inline"> · 消耗 {number(spentCredits)} 分</span> : ''}
                    </td>
                    <td className="admin-col-num"><strong className="admin-user-credits">{user.credits ?? 0}</strong></td>
                  </tr>
                  {expanded && <tr className="admin-user-detail-row" id={`admin-images-${user.id}`}>
                    <td colSpan={4}>
                      {images.length ? <AdminImageGrid images={images} onSelect={setSelectedImage}/> : <div className="admin-images-empty">该账户暂未生成图片</div>}
                    </td>
                  </tr>}
                </Fragment>
              })}
            </tbody>
          </table>
        </div>
        <h2 className="admin-users-heading">
          <button
            type="button"
            className="admin-user-toggle"
            aria-expanded={identitiesExpanded}
            aria-controls="admin-identity-panel"
            onClick={() => setIdentitiesExpanded((open) => !open)}
          >
            <span className="admin-user-chevron" aria-hidden="true">{identitiesExpanded ? '⌄' : '›'}</span>
            <span>账号身份</span>
            <span style={{ fontWeight: 400 }}>{overview.accountIdentities?.length || 0} 个 · 点击{identitiesExpanded ? '收起' : '展开'}</span>
          </button>
        </h2>
        {identitiesExpanded && (
          <div id="admin-identity-panel" className="admin-identity-list glass-strong" tabIndex={0} role="region" aria-label="账号身份">
            <table><thead><tr><th scope="col">邮箱</th><th scope="col">身份</th><th scope="col">账号类型</th></tr></thead>
              <tbody>{overview.accountIdentities?.map(({ email, identity, test, enabled }) => <tr key={email}><td>{email}</td><td>{ACCOUNT_IDENTITY_LABELS[identity]}</td><td>{test ? (enabled ? '测试账号' : '测试环境专用') : '白名单'}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </>}
    </div>
    <ImageDetails item={selectedImage} onClose={() => setSelectedImage(null)}/>
  </section>
}
