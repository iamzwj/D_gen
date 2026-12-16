import test from 'node:test'
import assert from 'node:assert/strict'
import { createFilmAgents } from '../server/filmAgents.js'
import { applyCommand } from '../server/filmState.js'
import { clearRejectedFilmSubmission, isStaleFilmTimeout } from '../server/filmGenerationRecovery.js'
import { validateFilmDurationAnalysis } from '../server/filmDurationAnalysis.js'

test('first LLM attempt in filmAgents never injects a fake cooldown validation error', async () => {
  const p = {
    id: 'p1',
    story: '一个小男孩在公园放风筝。',
    duration: 15,
    scriptRevision: 1,
    settings: { style: '写实' },
    resources: [],
    shots: [],
    tasks: [],
    events: [],
  }
  let firstSystemPrompt = ''
  const agents = createFilmAgents({
    save() {},
    check() {},
    async api(_url, body) {
      if (!firstSystemPrompt) firstSystemPrompt = body.messages[0].content
      return {
        choices: [{
          message: {
            content: JSON.stringify({
              summary: '公园放风筝',
              scenes: [{ id: 's1', time: '上午', location: '公园', action: '男孩放风筝' }],
            }),
          },
        }],
      }
    },
  })
  await agents.writer(p)
  assert.doesNotMatch(firstSystemPrompt, /上次校验问题|故障冷却/)
})

test('editing subtitleText preserves generated shot video and audio and only queues re-export', () => {
  const p = {
    schemaVersion: 2,
    status: 'succeeded',
    output: 'film-1.mp4',
    resources: [],
    shots: [{
      id: 's1',
      revision: 1,
      prompt: '上午；男孩放风筝',
      dialogue: '飞起来了',
      video: { file: 'shot-0.mp4' },
      audio: { file: 'audio-s1-v1.m4a', source: 'shot-0.mp4', hasAudio: true },
      history: [],
    }],
    tasks: [],
    events: [],
    appliedCommands: [],
  }
  applyCommand(p, { id: 'c1', type: 'edit', body: { id: 's1', patch: { subtitleText: '风筝飞起来了！' } } })
  assert.equal(p.shots[0].subtitleText, '风筝飞起来了！')
  assert.deepEqual(p.shots[0].video, { file: 'shot-0.mp4' })
  assert.equal(p.shots[0].audio.file, 'audio-s1-v1.m4a')
  assert.equal(p.output, null)
  assert.equal(p.status, 'queued')
})

test('simplePlan wardrobe resources support character-reference and add-outfit without a face resource', () => {
  const p = {
    schemaVersion: 2,
    referenceWorkflow: true,
    simpleFilmWorkflow: true,
    status: 'needs-input',
    characters: [{ id: 'c1', name: '小明', outfits: [{ id: 'o1', name: '日常', prompt: '蓝衬衫' }] }],
    resources: [{ id: 'c1-look-o1', sourceId: 'c1', outfitId: 'o1', category: 'characters', type: 'wardrobe', name: '小明 · 日常', revision: 1, history: [] }],
    shots: [],
    tasks: [],
    events: [],
    appliedCommands: [],
  }
  applyCommand(p, { id: 'c-ref', type: 'character-reference', body: { id: 'c1-look-o1', file: 'asset-character-1.png', name: '自定义小明' } })
  assert.equal(p.resources[0].output.file, 'asset-character-1.png')
  assert.equal(p.resources[0].approvedVersion, p.resources[0].revision)

  applyCommand(p, { id: 'c-outfit', type: 'add-outfit', body: { id: 'c1-look-o1', name: '雨衣', prompt: '黄色雨衣' } })
  const added = p.resources.find((r) => r.name === '雨衣')
  assert.ok(added)
  assert.deepEqual(added.dependencies, [])
})

test('uploading a custom first-frame image on a shot replaces frame and clears video', () => {
  const p = {
    schemaVersion: 2,
    status: 'succeeded',
    uploads: [{ file: 'asset-upload-1.png', kind: 'image' }],
    resources: [],
    shots: [{
      id: 's1',
      revision: 1,
      frame: { file: 'old-frame.png' },
      video: { file: 'old-video.mp4' },
      audio: { file: 'old-audio.m4a' },
      history: [],
    }],
    tasks: [],
    events: [],
    appliedCommands: [],
  }
  applyCommand(p, { id: 'c-up', type: 'upload', body: { id: 's1', file: 'asset-upload-1.png', kind: 'image', locked: false } })
  assert.equal(p.shots[0].frame.file, 'asset-upload-1.png')
  assert.equal(p.shots[0].video, null)
  assert.equal(p.shots[0].frameIntegrity.manual, true)
})

test('explicit HTTP rejection and 30-min video timeouts are cleanly retryable, and resume clears stuck replacement', () => {
  const slot = { id: 's1', revision: 1, videoError: '生成提交未确认：HTTP 400', videoSubmitting: true }
  const task = { id: 's1:video:v1', status: 'needs-input', submitting: true, explicitRejection: true, error: 'HTTP 400' }
  clearRejectedFilmSubmission(task, slot, 'video')
  assert.equal(task.submitting, false)
  assert.equal(slot.videoSubmitting, false)

  const staleVideoTask = { id: 's1:video:v1', providerId: 'vid-1', providerStatus: 'running', submittedAt: Date.now() - 35 * 60 * 1000 }
  assert.equal(isStaleFilmTimeout(staleVideoTask, slot, 'video'), true)

  const p = {
    schemaVersion: 2,
    status: 'failed',
    replacement: { id: 's1', kind: 'video' },
    resources: [],
    shots: [{ id: 's1', revision: 1, videoError: '超时', videoTask: 'vid-1' }],
    tasks: [staleVideoTask],
    events: [],
    appliedCommands: [],
  }
  applyCommand(p, { id: 'c-resume', type: 'resume', body: { all: false } })
  assert.equal(p.replacement, null)
  assert.equal(p.shots[0].videoError, null)
  assert.equal(staleVideoTask.resubmitStaleProvider, true)
})

test('validateFilmDurationAnalysis rejects recommendations over 60 seconds', () => {
  assert.throws(() => validateFilmDurationAnalysis({
    beats: [
      { id: 'b1', description: '开场', dialogue: '' },
      { id: 'b2', description: '结尾', dialogue: '' },
    ],
    options: [
      { pace: 'compact', reason: '紧凑', segments: [{ beatId: 'b1', seconds: 20 }, { beatId: 'b2', seconds: 20 }] },
      { pace: 'normal', reason: '正常', segments: [{ beatId: 'b1', seconds: 25 }, { beatId: 'b2', seconds: 25 }] },
      { pace: 'slow', reason: '缓慢', segments: [{ beatId: 'b1', seconds: 40 }, { beatId: 'b2', seconds: 40 }] },
    ],
  }), /总时长超出支持范围/)
})
