import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  SERVER_STATUS_SCHEDULE,
  collectServerSnapshot,
  createServerStatusMonitor,
  serverStatusSlot,
} from '../server/serverStatus.js'

test('serverStatusSlot triggers strictly at 09:00 Asia/Shanghai', () => {
  assert.equal(SERVER_STATUS_SCHEDULE, '09:00')
  // 01:00 UTC === 09:00 Asia/Shanghai
  assert.equal(serverStatusSlot(new Date('2026-12-28T01:00:15Z')), '2026-12-28 09:00')
  // 00:59 UTC === 08:59 Asia/Shanghai
  assert.equal(serverStatusSlot(new Date('2026-12-28T00:59:59Z')), null)
  // 09:00 UTC === 17:00 Asia/Shanghai
  assert.equal(serverStatusSlot(new Date('2026-12-28T09:00:00Z')), null)
})

test('collectServerSnapshot returns host, cpu, memory, and disk info', async () => {
  const snap = await collectServerSnapshot({ dataDir: os.tmpdir(), source: 'manual' })
  assert.equal(snap.source, 'manual')
  assert.ok(snap.host.hostname)
  assert.ok(snap.cpu.cores >= 1)
  assert.ok(snap.memory.totalBytes > 0)
  assert.ok(snap.memory.usedPercent >= 0 && snap.memory.usedPercent <= 100)
  assert.ok(Array.isArray(snap.disks))
})

test('createServerStatusMonitor captures initial, scheduled once per 09:00 slot, and persists', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dgen-server-status-'))
  let clock = new Date('2026-12-28T00:55:00Z') // 08:55 CST
  let collectCount = 0
  try {
    const monitor = createServerStatusMonitor({
      dataDir,
      now: () => clock,
      collect: async ({ now, source, slot }) => {
        collectCount += 1
        return {
          capturedAt: now.toISOString(),
          dateKey: '2026-12-28',
          slot: slot || 'startup',
          source,
          memory: { totalBytes: 100, usedBytes: 40, freeBytes: 60, usedPercent: 40 },
          cpu: { cores: 2, load1m: 0.2, load5m: 0.1, load15m: 0.05 },
          disks: [],
          host: { hostname: 'test-host' },
        }
      },
    })

    await monitor.ensureInitial()
    assert.equal(collectCount, 1)
    assert.equal(monitor.read().latest.source, 'startup')

    // Before 09:00 CST -> skipped
    await monitor.checkSchedule()
    assert.equal(collectCount, 1)

    // At 09:00 CST -> runs once
    clock = new Date('2026-12-28T01:00:10Z')
    await monitor.checkSchedule()
    assert.equal(collectCount, 2)
    assert.equal(monitor.read().latest.source, 'scheduled')

    // Still 09:00 CST -> does not duplicate
    clock = new Date('2026-12-28T01:00:45Z')
    await monitor.checkSchedule()
    assert.equal(collectCount, 2)

    // Persisted on disk
    assert.equal(fs.existsSync(path.join(dataDir, 'server-status.json')), true)
  } finally {
    fs.rmSync(dataDir, { recursive: true, force: true })
  }
})
