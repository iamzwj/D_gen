import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const SERVER_STATUS_SCHEDULE = '09:00'
export const DISK_ALERT_THRESHOLD_PERCENT = 80
export const DISK_ALERT_RECIPIENT = 'zhangwj159@onewo.com'
const DISK_ALERT_COOLDOWN_MS = 24 * 60 * 60_000
const DISK_ALERT_CHECK_INTERVAL_MS = 30 * 60_000
const ONE_TIME_TEST_RECEIPT = 'diskAlertTest20261230'
const MAX_SNAPSHOTS = 14

function formatBytes(bytes) {
  const value = Math.max(0, Number(bytes) || 0)
  if (value >= 1024 ** 3) return `${(value / (1024 ** 3)).toFixed(1)} GB`
  if (value >= 1024 ** 2) return `${(value / (1024 ** 2)).toFixed(1)} MB`
  return `${Math.round(value / 1024)} KB`
}

function buildDiskAlertEmail(snapshot, { isTest = false, threshold = DISK_ALERT_THRESHOLD_PERCENT } = {}) {
  const hostname = snapshot?.host?.hostname || 'D-Gen 生产服务器'
  const time = snapshot?.capturedAt ? new Date(snapshot.capturedAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) : new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })
  const disks = Array.isArray(snapshot?.disks) ? snapshot.disks : []
  const maxPercent = disks.reduce((max, d) => Math.max(max, Number(d?.usedPercent) || 0), 0)
  const rows = disks.map((d) => {
    const pct = Number(d?.usedPercent) || 0
    const warn = pct >= threshold
    return `<tr>
      <td style="padding:8px 12px;border:1px solid #e5e7eb">${d?.path || '/'}</td>
      <td style="padding:8px 12px;border:1px solid #e5e7eb;font-weight:${warn ? 700 : 400};color:${warn ? '#dc2626' : '#111827'}">${pct}%</td>
      <td style="padding:8px 12px;border:1px solid #e5e7eb">${formatBytes(d?.usedBytes)} / ${formatBytes(d?.totalBytes)}</td>
      <td style="padding:8px 12px;border:1px solid #e5e7eb">剩余 ${formatBytes(d?.freeBytes)}</td>
    </tr>`
  }).join('')
  const subject = isTest
    ? `[测试] D-Gen 服务器磁盘告警通知已启用（当前 ${maxPercent}%）`
    : `[告警] D-Gen 服务器磁盘用量已达 ${maxPercent}%（超过 ${threshold}%）`
  const heading = isTest
    ? 'D-Gen 服务器磁盘告警测试邮件'
    : `D-Gen 服务器磁盘用量告警（超过 ${threshold}%）`
  const intro = isTest
    ? `这是一封测试邮件：当服务器任一磁盘用量超过 <b>${threshold}%</b> 时，系统会自动向本邮箱发送告警通知（24 小时内最多提醒一次）。以下为当前磁盘实时状态：`
    : `检测到服务器磁盘用量已超过 <b>${threshold}%</b>，请及时清理过期文件或扩容磁盘。`
  const html = `<div style="font-family:-apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;color:#111827;line-height:1.6">
    <h2 style="margin:0 0 12px">${heading}</h2>
    <p style="margin:0 0 12px">${intro}</p>
    <p style="margin:0 0 8px;color:#4b5563;font-size:13px">主机：${hostname} · 采样时间：${time}</p>
    <table style="border-collapse:collapse;font-size:13px;width:100%;max-width:560px">
      <thead>
        <tr style="background:#f3f4f6">
          <th style="padding:8px 12px;border:1px solid #e5e7eb;text-align:left">挂载点</th>
          <th style="padding:8px 12px;border:1px solid #e5e7eb;text-align:left">使用率</th>
          <th style="padding:8px 12px;border:1px solid #e5e7eb;text-align:left">已用 / 总量</th>
          <th style="padding:8px 12px;border:1px solid #e5e7eb;text-align:left">可用空间</th>
        </tr>
      </thead>
      <tbody>${rows || '<tr><td colspan="4" style="padding:8px 12px;border:1px solid #e5e7eb">未读取到磁盘信息</td></tr>'}</tbody>
    </table>
  </div>`
  return { subject, html, maxPercent }
}

const beijingClock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

function beijingParts(date = new Date()) {
  return Object.fromEntries(beijingClock.formatToParts(date).map(({ type, value }) => [type, value]))
}

export function serverStatusSlot(now = new Date()) {
  const parts = beijingParts(now)
  const time = `${parts.hour}:${parts.minute}`
  if (time !== SERVER_STATUS_SCHEDULE) return null
  return `${parts.year}-${parts.month}-${parts.day} ${time}`
}

export function beijingDateKey(now = new Date()) {
  const parts = beijingParts(now)
  return `${parts.year}-${parts.month}-${parts.day}`
}

async function readDiskStat(targetPath) {
  if (typeof fs.promises.statfs !== 'function') return null
  try {
    const stat = await fs.promises.statfs(targetPath)
    const blockSize = Number(stat.bsize) || 4096
    const totalBytes = Math.max(0, Number(stat.blocks) * blockSize)
    const freeBytes = Math.max(0, Number(stat.bavail ?? stat.bfree) * blockSize)
    const usedBytes = Math.max(0, totalBytes - freeBytes)
    const usedPercent = totalBytes > 0 ? Number(((usedBytes / totalBytes) * 100).toFixed(1)) : 0
    return {
      path: targetPath,
      totalBytes,
      usedBytes,
      freeBytes,
      usedPercent,
    }
  } catch {
    return null
  }
}

export async function collectServerSnapshot({
  dataDir = process.cwd(),
  now = new Date(),
  source = 'scheduled',
  slot = null,
} = {}) {
  const totalMemoryBytes = Math.max(0, os.totalmem())
  const freeMemoryBytes = Math.max(0, os.freemem())
  const usedMemoryBytes = Math.max(0, totalMemoryBytes - freeMemoryBytes)
  const memoryUsedPercent = totalMemoryBytes > 0 ? Number(((usedMemoryBytes / totalMemoryBytes) * 100).toFixed(1)) : 0

  const cpus = os.cpus() || []
  const load = os.loadavg()
  const processMem = process.memoryUsage()

  const rootDisk = await readDiskStat('/')
  const resolvedDataDir = path.resolve(dataDir)
  const dataDisk = resolvedDataDir !== '/' ? await readDiskStat(resolvedDataDir) : rootDisk
  const disks = []
  if (rootDisk) disks.push(rootDisk)
  if (dataDisk && (!rootDisk || dataDisk.totalBytes !== rootDisk.totalBytes || dataDisk.freeBytes !== rootDisk.freeBytes)) {
    disks.push({ ...dataDisk, path: '数据目录' })
  }

  return {
    capturedAt: now.toISOString(),
    dateKey: beijingDateKey(now),
    slot: slot || `${beijingDateKey(now)} ${beijingParts(now).hour}:${beijingParts(now).minute}`,
    source,
    host: {
      hostname: os.hostname(),
      platform: os.platform(),
      type: os.type(),
      release: os.release(),
      arch: os.arch(),
      nodeVersion: process.version,
      uptimeSeconds: Math.floor(os.uptime()),
      processUptimeSeconds: Math.floor(process.uptime()),
    },
    cpu: {
      cores: cpus.length || 1,
      model: cpus[0]?.model ? String(cpus[0].model).trim() : '未知 CPU',
      load1m: Number((load[0] || 0).toFixed(2)),
      load5m: Number((load[1] || 0).toFixed(2)),
      load15m: Number((load[2] || 0).toFixed(2)),
    },
    memory: {
      totalBytes: totalMemoryBytes,
      usedBytes: usedMemoryBytes,
      freeBytes: freeMemoryBytes,
      usedPercent: memoryUsedPercent,
      processRssBytes: Math.max(0, processMem.rss || 0),
      processHeapUsedBytes: Math.max(0, processMem.heapUsed || 0),
      processHeapTotalBytes: Math.max(0, processMem.heapTotal || 0),
    },
    disks,
  }
}

export function createServerStatusMonitor({
  dataDir,
  collect = () => collectServerSnapshot({ dataDir, now: now() }),
  now = () => new Date(),
  sendEmail = null,
  alertRecipient = DISK_ALERT_RECIPIENT,
  alertThreshold = DISK_ALERT_THRESHOLD_PERCENT,
} = {}) {
  const filePath = path.join(dataDir, 'server-status.json')
  let state = { lastSlot: null, lastDiskAlertAt: null, lastDiskAlertPercent: null, receipts: {}, snapshots: [] }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    if (parsed && Array.isArray(parsed.snapshots)) {
      state = {
        lastSlot: parsed.lastSlot || null,
        lastDiskAlertAt: parsed.lastDiskAlertAt || null,
        lastDiskAlertPercent: parsed.lastDiskAlertPercent ?? null,
        receipts: parsed.receipts && typeof parsed.receipts === 'object' ? parsed.receipts : {},
        snapshots: parsed.snapshots,
      }
    }
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('读取服务器状态记录失败', error.message)
  }

  let running = false

  function save(next) {
    fs.mkdirSync(dataDir, { recursive: true })
    const tempPath = `${filePath}.${Date.now()}.tmp`
    fs.writeFileSync(tempPath, JSON.stringify(next), { mode: 0o600 })
    fs.renameSync(tempPath, filePath)
    state = next
  }

  async function capture({ source = 'manual', slot = null } = {}) {
    if (running) return state.snapshots[0] || null
    running = true
    try {
      const snapshot = await collect({ dataDir, now: now(), source, slot })
      const snapshots = [
        snapshot,
        ...(state.snapshots || []).filter((item) => item?.dateKey !== snapshot.dateKey || source === 'scheduled' && item.slot !== snapshot.slot),
      ].slice(0, MAX_SNAPSHOTS)
      save({
        ...state,
        lastSlot: slot || state.lastSlot,
        snapshots,
      })
      await maybeSendDiskAlert(snapshot)
      return snapshot
    } finally {
      running = false
    }
  }

  async function maybeSendDiskAlert(snapshot, { forceTest = false } = {}) {
    if (typeof sendEmail !== 'function' || !snapshot) return { sent: false, reason: 'no-mailer' }
    const disks = Array.isArray(snapshot.disks) ? snapshot.disks : []
    const maxPercent = disks.reduce((max, d) => Math.max(max, Number(d?.usedPercent) || 0), 0)
    if (!forceTest && maxPercent < alertThreshold) return { sent: false, reason: 'below-threshold', maxPercent }
    const nowMs = now().getTime()
    if (!forceTest && state.lastDiskAlertAt && nowMs - new Date(state.lastDiskAlertAt).getTime() < DISK_ALERT_COOLDOWN_MS) {
      return { sent: false, reason: 'cooldown', maxPercent }
    }
    const { subject, html } = buildDiskAlertEmail(snapshot, { isTest: forceTest, threshold: alertThreshold })
    const ok = await sendEmail({ to: alertRecipient, subject, html })
    if (!ok) return { sent: false, reason: 'smtp-not-configured', maxPercent }
    if (!forceTest) {
      save({
        ...state,
        lastDiskAlertAt: new Date(nowMs).toISOString(),
        lastDiskAlertPercent: maxPercent,
      })
    }
    return { sent: true, to: alertRecipient, maxPercent, isTest: forceTest }
  }

  async function sendOneTimeTestEmail() {
    if (typeof sendEmail !== 'function') return { sent: false, reason: 'no-mailer' }
    if (state.receipts?.[ONE_TIME_TEST_RECEIPT]) return { sent: false, reason: 'already-sent' }
    const snapshot = await collect({ dataDir, now: now(), source: 'disk-alert-test', slot: null })
    const result = await maybeSendDiskAlert(snapshot, { forceTest: true })
    if (result.sent) {
      save({
        ...state,
        receipts: { ...(state.receipts || {}), [ONE_TIME_TEST_RECEIPT]: now().toISOString() },
      })
      console.log('disk-alert-test-email-sent', { to: alertRecipient, maxPercent: result.maxPercent })
    }
    return result
  }

  async function checkDiskAlert() {
    const snapshot = await collect({ dataDir, now: now(), source: 'disk-check', slot: null })
    return maybeSendDiskAlert(snapshot)
  }

  async function ensureInitial() {
    if (state.snapshots.length > 0) return state.snapshots[0]
    return capture({ source: 'startup' })
  }

  async function checkSchedule() {
    const current = now()
    const slot = serverStatusSlot(current)
    if (!slot || state.lastSlot === slot || running) return null
    return capture({ source: 'scheduled', slot })
  }

  function read() {
    const snapshots = state.snapshots || []
    return {
      schedule: SERVER_STATUS_SCHEDULE,
      timezone: 'Asia/Shanghai',
      latest: snapshots[0] || null,
      history: snapshots.slice(0, 7),
      running,
    }
  }

  return {
    capture,
    ensureInitial,
    checkSchedule,
    checkDiskAlert,
    maybeSendDiskAlert,
    sendOneTimeTestEmail,
    read,
  }
}

export function installServerStatus(app, { dataDir, requireAdmin, sendEmail = null }) {
  const monitor = createServerStatusMonitor({
    dataDir,
    collect: (ctx) => collectServerSnapshot(ctx),
    sendEmail,
  })

  app.get('/api/admin/server-status', requireAdmin, async (_req, res, next) => {
    try {
      if (!monitor.read().latest) await monitor.ensureInitial()
      res.set('Cache-Control', 'no-store').json(monitor.read())
    } catch (error) {
      next(error)
    }
  })

  app.post('/api/admin/server-status/refresh', requireAdmin, async (_req, res, next) => {
    try {
      await monitor.capture({ source: 'manual' })
      res.set('Cache-Control', 'no-store').json(monitor.read())
    } catch (error) {
      next(error)
    }
  })

  app.post('/api/admin/server-status/test-disk-alert', requireAdmin, async (_req, res, next) => {
    try {
      const snapshot = await collectServerSnapshot({ dataDir, now: new Date(), source: 'manual-test' })
      const result = await monitor.maybeSendDiskAlert(snapshot, { forceTest: true })
      res.set('Cache-Control', 'no-store').json(result)
    } catch (error) {
      next(error)
    }
  })

  const tick = () => {
    monitor.checkSchedule().catch((error) => console.error('服务器状态定时采集失败', error.message))
  }
  const diskTick = () => {
    monitor.checkDiskAlert().catch((error) => console.error('磁盘告警检查失败', error.message))
  }
  setImmediate(() => {
    monitor.ensureInitial().catch((error) => console.error('服务器状态初始采集失败', error.message))
    monitor.sendOneTimeTestEmail().catch((error) => console.error('磁盘告警测试邮件发送失败', error.message))
  }).unref()
  setInterval(tick, 30_000).unref()
  setInterval(diskTick, DISK_ALERT_CHECK_INTERVAL_MS).unref()

  return monitor
}
