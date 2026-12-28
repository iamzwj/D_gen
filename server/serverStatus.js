import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const SERVER_STATUS_SCHEDULE = '09:00'
const MAX_SNAPSHOTS = 14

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
} = {}) {
  const filePath = path.join(dataDir, 'server-status.json')
  let state = { lastSlot: null, snapshots: [] }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    if (parsed && Array.isArray(parsed.snapshots)) {
      state = { lastSlot: parsed.lastSlot || null, snapshots: parsed.snapshots }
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
        lastSlot: slot || state.lastSlot,
        snapshots,
      })
      return snapshot
    } finally {
      running = false
    }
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
    read,
  }
}

export function installServerStatus(app, { dataDir, requireAdmin }) {
  const monitor = createServerStatusMonitor({
    dataDir,
    collect: (ctx) => collectServerSnapshot(ctx),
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

  const tick = () => {
    monitor.checkSchedule().catch((error) => console.error('服务器状态定时采集失败', error.message))
  }
  setImmediate(() => {
    monitor.ensureInitial().catch((error) => console.error('服务器状态初始采集失败', error.message))
  }).unref()
  setInterval(tick, 30_000).unref()

  return monitor
}
