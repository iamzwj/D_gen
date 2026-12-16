import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { imageDropProps } from './imageDropUpload.js'
import { readWorkspaceStorage, removeWorkspaceStorage, writeWorkspaceStorage } from './workspaceStorage.js'
import FilmAssetGrid from './FilmAssetGrid.jsx'
import { userError, reviewSummary } from './userErrors.js'
import { CharacterLibrary, readImage, SaveCharacterButton } from './FilmCharacters.jsx'
import { replaceFilmPromptTime } from '../shared/filmWorkflow.js'
import FilmStoryboard from './FilmStoryboard.jsx'
import FilmMediaLibrary from './FilmMediaLibrary.jsx'
import FilmTimeline from './FilmTimeline.jsx'
import ComposerSelect from './ComposerSelect.jsx'
import { Icon } from './icons.jsx'
import FilmMedia from './FilmMedia.jsx'
import { filmUpload } from './filmUpload.js'

function CopyOriginalStory({ text }) {
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (!status) return undefined
    const timer = setTimeout(() => setStatus(''), 2500)
    return () => clearTimeout(timer)
  }, [status])
  async function copy(event) {
    event.preventDefault()
    event.stopPropagation()
    try {
      await navigator.clipboard.writeText(text)
      setStatus('已复制')
    } catch {
      setStatus('复制失败，请重试')
    }
  }
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginLeft: 12 }}>
    <button type="button" disabled={!text} aria-label="复制原始故事 / 剧本" title={status || '复制原始故事 / 剧本'} onClick={copy} style={{ display: 'inline-flex', alignItems: 'center', padding: 6 }}>
      <Icon name={status === '已复制' ? 'check' : 'copy'} size={16}/>
    </button>
    <small role="status">{status}</small>
  </span>
}

export default function FilmEditor({ project: p, stage, selected, onSelect, send, request, notice, onProject }) {
  const options = stage === 'characters' || stage === 'scenes'
    ? (p.resources || []).filter((r) => r.category === stage && r.type !== 'reference-original')
    : stage === 'images'
      ? [...(p.resources || []), ...(p.shots || [])]
      : p.shots || []
  const item = options.find((r) => r.id === selected) || options[0]

  if (stage === 'media') return <FilmMediaLibrary project={p} onSelect={onSelect}/>
  if (stage === 'storyboard') {
    return <FilmStoryboard
      project={p}
      selected={selected}
      onSelect={onSelect}
      send={send}
      renderEditor={(shot, shotIndex) => (
        <ResourceEditor
          key={`${shot.id}:${shot.revision}`}
          item={shot}
          shotIndex={shotIndex}
          project={p}
          stage="videos"
          send={send}
          request={request}
          notice={notice}
          hideMedia
        />
      )}
    />
  }
  if (stage === 'characters' || stage === 'scenes') {
    return <AssetBoard
      project={p}
      stage={stage}
      resources={options}
      selected={selected}
      onSelect={onSelect}
      send={send}
      request={request}
      notice={notice}
      onProject={onProject}
    />
  }
  if (stage === 'editing') {
    return <div className="fw-editing-workspace">
      <FilmTimeline
        key={p.id}
        project={p}
        request={request}
        send={send}
        notice={notice}
        onSelect={(shotId) => onSelect(shotId, 'storyboard')}
      />
      <ExportSettingsCard project={p} send={send}/>
    </div>
  }
  if (stage === 'script') return <ScriptEditor key={`${p.scriptRevision || 1}:${Boolean(p.script)}`} project={p} send={send}/>
  if (stage === 'output') return <DeliveryPanel project={p} request={request}/>

  return <>
    {options.length > 0 && <ResourceNavigator project={p} options={options} selected={item?.id} onSelect={onSelect}/>}
    {item
      ? <ResourceEditor key={`${item.id}:${item.revision}`} item={item} project={p} stage={stage} send={send} request={request} notice={notice}/>
      : <div className="fw-empty"><h3>等待阶段成果</h3><p>任务完成后会自动显示，不需要逐步点击确认。</p></div>}
  </>
}

function ExportSettingsCard({ project: p, send }) {
  const [value, setValue] = useState(() => p.settings || {})
  return <section className="fw-settings fw-inline-settings">
    <div className="fw-settings-head">
      <h3>导出与字幕设置</h3>
      <small>图片：{p.imageModel} · 视频：{p.videoModel}</small>
    </div>
    <div className="fw-field-row">
      <ComposerSelect
        portal
        label="镜头转场"
        value={value.transition || 'cut'}
        options={[{ value: 'cut', label: '直接切换' }, { value: 'fade', label: '淡入淡出' }]}
        onChange={(transition) => setValue({ ...value, transition })}
      />
      <label>
        原生音轨音量
        <input type="number" min="0" max="2" step=".1" value={value.sourceVolume ?? 1} onChange={(e) => setValue({ ...value, sourceVolume: Number(e.target.value) })}/>
      </label>
    </div>
    <div className="fw-settings-checks">
      <label><input type="checkbox" checked={value.subtitles !== false} onChange={(e) => setValue({ ...value, subtitles: e.target.checked })}/>输出对白字幕</label>
      <label><input type="checkbox" checked={Boolean(value.allowSilent)} onChange={(e) => setValue({ ...value, allowSilent: e.target.checked })}/>允许没有原生语音的片段静音导出</label>
    </div>
    <div className="fw-actions">
      <button type="button" onClick={() => send('settings', { settings: value })}>保存导出设置并重新合成</button>
    </div>
  </section>
}

function ResourceNavigator({ project: p, options, selected, onSelect }) {
  const index = Math.max(0, options.findIndex((r) => r.id === selected))
  return <section className="fw-resource-browser" aria-label="成果浏览">
    <div className="fw-resource-browser-heading">
      <b>{options.some((r) => p.shots?.some((s) => s.id === r.id)) ? '分镜总览' : '设定图总览'} <small>{options.length} 项</small></b>
      <div>
        <button type="button" aria-label="上一项成果" disabled={index === 0} onClick={() => onSelect(options[index - 1].id)}>上一项</button>
        <button type="button" aria-label="下一项成果" disabled={index === options.length - 1} onClick={() => onSelect(options[index + 1].id)}>下一项</button>
      </div>
    </div>
    <div className="fw-resource-cards" role="list">
      {options.map((r, i) => {
        const shot = p.shots?.some((s) => s.id === r.id)
        const file = shot ? r.frame?.file : (r.output || r.image)?.file
        const state = r.stale ? '上游已变更' : r.paused ? '已暂停' : r.video ? '视频已完成' : (p.activeJobs || []).some((j) => j.resourceId === r.id) ? '生成中' : file ? '图像已完成' : '待生成'
        return <button
          role="listitem"
          type="button"
          key={r.id}
          className={selected === r.id ? 'selected' : ''}
          aria-label={shot ? `选择镜头 ${i + 1}` : `选择${r.name}`}
          aria-current={selected === r.id ? 'true' : undefined}
          onClick={() => onSelect(r.id)}
        >
          {file
            ? <div className="fw-resource-thumb"><FilmMedia project={p.id} file={file} disablePreview/></div>
            : <div className="fw-resource-thumb empty">{shot ? `镜头 ${i + 1}` : r.type === 'face' ? '人物' : r.category === 'scenes' ? '场景' : '服装'}</div>}
          <span><b>{shot ? `镜头 ${i + 1}` : r.name}</b>{shot && <small>{r.duration}秒</small>}</span>
          <small>{state}{r.locked ? ' · 已锁定' : ''}</small>
        </button>
      })}
    </div>
  </section>
}

function AssetBoard({ project: p, stage, resources, selected, onSelect, send, request, notice, onProject }) {
  const [editingId, setEditingId] = useState('')
  const [libraryRole, setLibraryRole] = useState(null)
  const [uploading, setUploading] = useState('')
  const editingResource = resources.find((item) => item.id === editingId) || null

  useEffect(() => {
    if (!editingResource) return undefined
    const onKeyDown = (event) => { if (event.key === 'Escape') setEditingId('') }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [editingResource])

  async function setReference(role, body) {
    try {
      const result = await request('/' + p.id + '/character-reference', { id: role.id, ...body })
      if (result?.project) onProject?.(result.project)
      notice('角色图片已替换，正在更新相关设定。')
      setLibraryRole(null)
    } catch (error) {
      notice(userError(error.message))
      throw error
    }
  }

  const projectBusy = Boolean(p.replacement) || ['running', 'queued', 'pausing'].includes(p.status)

  return <section className="fw-asset-board" aria-label={stage === 'characters' ? '角色卡片' : '场景卡片'}>
    <div className="fw-asset-board-heading">
      <h3>{stage === 'characters' ? '角色设定' : '场景设定'}</h3>
      <span>{resources.length} 项</span>
    </div>
    {!resources.length
      ? <div className="fw-empty">{stage === 'characters' ? '角色' : '场景'}提取后会在这里直接展示设定图。</div>
      : <FilmAssetGrid>
          {resources.map((r) => {
            const output = r.output || r.image
            const active = (p.activeJobs || []).some((j) => j.resourceId === r.id)
            const face = r.type === 'face'
              ? r
              : r.type === 'wardrobe'
                ? (p.resources || []).find((item) => item.type === 'face' && item.sourceId === r.sourceId) || r
                : null
            const canApprove = Boolean(
              p.referenceWorkflow && output && !r.locked && !active &&
              (r.stale || (r.approvedVersion !== r.revision && r.assetReview?.status !== 'pass'))
            )
            const typeLabel = ({ face: '面部三视图', wardrobe: '角色与穿搭设定', environment: '环境设定', reference: '参考图', 'reference-original': '原始参考图' })[r.type] || '视觉设定'
            const stateLabel = r.stale ? '待核对'
              : r.locked ? '已锁定'
              : active ? '生成中'
              : r.approvedVersion === r.revision ? '已确认版本'
              : r.assetReview?.version === r.revision ? (r.assetReview?.status === 'pass' ? '检查通过' : '待确认')
              : output ? '已生成' : '等待制作'

            return <article key={r.id} id={'film-asset-' + r.id} tabIndex={-1} className={selected === r.id || editingId === r.id ? 'selected' : ''}>
              <header>
                <div>
                  <h3>{r.name}</h3>
                  <small>{typeLabel} · v{r.revision || 1}</small>
                </div>
                <span>{stateLabel}</span>
              </header>
              {output
                ? <div className="film-character-image">
                    <FilmMedia project={p.id} file={output.file} label={r.name}/>
                    {['face', 'wardrobe'].includes(r.type) && (
                      <SaveCharacterButton key={output.file} project={p.id} asset={r.id} request={request} notice={notice}/>
                    )}
                  </div>
                : <div className="fw-asset-wait">{active ? '设定图生成中…' : r.paused ? '已暂停' : '尚未生成设定图'}</div>}
              <details>
                <summary>查看完整提示词与设定</summary>
                <p>{r.prompt}</p>
                {r.type === 'environment' && <dl>
                  <dt>空间布局</dt><dd>{r.attributes?.layout}</dd>
                  <dt>光线与道具</dt><dd>{r.attributes?.light} {r.attributes?.props?.join?.('、')}</dd>
                  <dt>时段</dt><dd>{r.attributes?.lightingPeriods?.join('、') || [r.attributes?.day, r.attributes?.night].filter(Boolean).join(' / ') || '见场景设定'}</dd>
                  <dt>场景状态</dt><dd>{r.attributes?.states?.join?.(' · ')}</dd>
                </dl>}
              </details>
              {r.assetReview && (r.assetReview.version === r.revision || r.assetReview.file === output?.file) && (
                <details className="fw-setting-review">
                  <summary>{r.assetReview.status === 'repair' ? '审核发现问题（可确认采用或重做）' : '设定图审核意见'}</summary>
                  <p>{reviewSummary(r.assetReview.summary)}</p>
                  {r.assetReview.correction && <p>修正建议：{r.assetReview.correction}</p>}
                </details>
              )}
              <div className="fw-actions">
                {canApprove && (
                  <button type="button" className="film-primary" onClick={() => send('keep', { id: r.id })}>确认采用当前图</button>
                )}
                {output && r.type !== 'reference-original' && (
                  <button type="button" disabled={r.locked || r.paused || r.stale || projectBusy} onClick={() => send('redo-media', { id: r.id, kind: 'image' })}>重做</button>
                )}
                {face && <>
                  <label {...imageDropProps} className="fw-file-control">
                    {uploading === r.id ? '上传中…' : '上传图片替换'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={face.locked || Boolean(uploading)}
                      onChange={async (event) => {
                        const file = event.target.files?.[0]
                        event.target.value = ''
                        if (!file) return
                        setUploading(r.id)
                        try { await setReference(face, { image: await readImage(file) }) }
                        catch (error) { notice(userError(error.message)) }
                        finally { setUploading('') }
                      }}
                    />
                  </label>
                  <button type="button" disabled={face.locked || Boolean(uploading)} onClick={() => setLibraryRole(face)}>更换角色</button>
                </>}
                <button type="button" onClick={() => { onSelect(r.id); setEditingId((current) => (current === r.id ? '' : r.id)) }}>
                  {editingId === r.id ? '收起编辑' : '编辑设定'}
                </button>
                <button type="button" disabled={!output && !r.locked} onClick={() => send('lock', { id: r.id, locked: !r.locked })}>
                  {r.locked ? '解除锁定' : '锁定版本'}
                </button>
                {output && <FileButton project={p.id} file={output.file}/>}
              </div>
            </article>
          })}
        </FilmAssetGrid>}

    {editingResource && createPortal(
      <div className="fw-drawer-scrim" role="presentation" onClick={() => setEditingId('')}>
        <aside className="fw-edit-drawer" role="dialog" aria-modal="true" aria-label={`编辑 ${editingResource.name}`} onClick={(event) => event.stopPropagation()}>
          <header className="fw-edit-drawer-header">
            <div>
              <h3>{editingResource.name}</h3>
              <small>版本 v{editingResource.revision || 1}{editingResource.locked ? ' · 已锁定' : ''}</small>
            </div>
            <button type="button" className="fw-drawer-close" aria-label="关闭编辑面板" onClick={() => setEditingId('')}><Icon name="x" size={16}/></button>
          </header>
          <div className="fw-edit-drawer-body">
            <ResourceEditor
              key={`${editingResource.id}:${editingResource.revision}`}
              item={editingResource}
              project={p}
              stage={stage}
              send={send}
              request={request}
              notice={notice}
              hideMedia
              hideHeading
              hideTopActions
            />
          </div>
        </aside>
      </div>,
      document.body,
    )}

    {libraryRole && (
      <CharacterLibrary
        request={request}
        roleName={libraryRole.name}
        onClose={() => setLibraryRole(null)}
        onSelect={(item) => setReference(libraryRole, { characterId: item.id, source: item.source })}
      />
    )}
  </section>
}

function DeliveryPanel({ project: p, request }) {
  if (!p.output) {
    return <div className="fw-delivery">
      <h3>成片与交付文件</h3>
      <p>全部镜头完成后会自动合成最终 MP4 并展示在这里。你可以随时在「分镜」中预览已完成的单镜视频。</p>
    </div>
  }
  const previousVersions = (p.renders || []).filter((render) => render.file && render.file !== p.output)
  return <section className="fw-delivery">
    <header className="fw-delivery-heading">
      <div>
        <h3>成片与交付文件</h3>
        <p>成片、原始素材和历次导出均已保留。</p>
      </div>
      <span className="fw-delivery-primary">
        <FileButton project={p.id} file={p.output} label="下载当前成片" request={request}/>
      </span>
    </header>
    <FilmMedia project={p.id} file={p.output} video label={p.title || '成片视频'}/>
    {(previousVersions.length > 0 || p.exportFiles) && (
      <details className="fw-delivery-more">
        <summary>历史版本与其他导出</summary>
        <div className="fw-delivery-more-list">
          {previousVersions.map((render, index) => (
            <div key={render.file}>
              <span>成片版本 {index + 1}</span>
              <FileButton project={p.id} file={render.file} label="下载" request={request}/>
            </div>
          ))}
          {p.exportFiles?.timeline && <div><span>剪辑时间线</span><FileButton project={p.id} file={p.exportFiles.timeline} label="下载" request={request}/></div>}
          {p.exportFiles?.subtitles && <div><span>字幕文件</span><FileButton project={p.id} file={p.exportFiles.subtitles} label="下载" request={request}/></div>}
        </div>
      </details>
    )}
  </section>
}

export function FileButton({ project, file, label = '下载', request: _request }) {
  const [error, setError] = useState('')
  const [downloading, setDownloading] = useState(false)
  async function handleDownload() {
    if (downloading) return
    setDownloading(true)
    setError('')
    try {
      const { getAuthToken } = await import('./api.js')
      const base = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
      const r = await fetch(base + `/api/films/${project}/files/${file}`, {
        headers: { Authorization: `Bearer ${getAuthToken()}` },
      })
      if (!r.ok) throw Error('下载失败')
      const url = URL.createObjectURL(await r.blob())
      const a = document.createElement('a')
      a.href = url
      a.download = file
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
    } catch (e) {
      setError(userError(e.message))
    } finally {
      setDownloading(false)
    }
  }
  return <>
    <button type="button" disabled={downloading} onClick={handleDownload}>{downloading ? '下载中…' : label}</button>
    {error && <small role="alert">{error}</small>}
  </>
}

const SHOT_SCRIPT_LABELS = /(人物服装|人物造型|背景音乐|环境音效|镜头运动|连续性|时间|场景|人物|角色|服装|构图|动作|光线|运镜|声音|音效|旁白|对白|画面|氛围|镜头)([：:])/g
function ShotScript({ text }) {
  return String(text || '').split(SHOT_SCRIPT_LABELS).map((part, index) => (
    index % 3 === 1 ? <span className="fw-script-label" key={index}>{part}</span> : part
  ))
}

function ScriptEditor({ project: p, send }) {
  const key = `film-script-draft:${p.id}:${p.scriptRevision || 1}`
  const [draft, setDraft] = useState(() => {
    try { return JSON.parse(readWorkspaceStorage(key)) || p.script }
    catch { return p.script }
  })
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (dirty && draft) writeWorkspaceStorage(key, JSON.stringify(draft))
  }, [key, draft, dirty])

  if (!p.script && (p.legacy || p.plan)) {
    return <div className="fw-editor-form fw-legacy-script">
      <h3>原始剧本与镜头脚本</h3>
      <p className="fw-caption">此任务在升级前创建。原始内容和已有分镜均保留，不会因查看剧本重新生成素材。</p>
      <h4>原始故事 / 剧本<CopyOriginalStory text={p.story || ''}/></h4>
      <div className="fw-script-body">{p.story || '该旧任务未保存原始正文'}</div>
      <details><summary>故事梗概</summary><p>{p.plan?.summary}</p></details>
      <h4>已有镜头脚本（{p.shots?.length || 0}）</h4>
      {p.shots?.map((shot, i) => (
        <details key={shot.id} open>
          <summary>镜头 {i + 1} · {shot.time || '时间见镜头描述'} · {shot.duration}秒</summary>
          <div className="fw-script-body"><ShotScript text={shot.prompt}/></div>
          {shot.dialogue && <p>对白：{shot.dialogue}</p>}
        </details>
      ))}
    </div>
  }

  if (!p.script) {
    return <div className="fw-empty">
      <h3>{['failed', 'needs-input', 'paused'].includes(p.status) ? '剧本尚未完成' : '编剧正在编写剧本'}</h3>
      <p>{p.error || '剧本生成后会自动显示在这里。'}</p>
    </div>
  }

  const updateDraft = (updater) => {
    setDirty(true)
    setDraft(updater)
  }
  const updateScene = (i, field, value) => updateDraft((d) => ({
    ...d,
    scenes: d.scenes.map((s, n) => (n === i ? { ...s, [field]: value } : s)),
  }))
  const updateDialogue = (sceneIndex, lineIndex, field, value) => updateDraft((d) => ({
    ...d,
    scenes: d.scenes.map((s, n) => (n !== sceneIndex ? s : {
      ...s,
      dialogue: (s.dialogue || []).map((line, m) => (m === lineIndex ? { ...line, [field]: value } : line)),
    })),
  }))
  const addDialogue = (sceneIndex) => updateDraft((d) => ({
    ...d,
    scenes: d.scenes.map((s, n) => (n !== sceneIndex ? s : {
      ...s,
      dialogue: [...(s.dialogue || []), { character: p.characters?.[0]?.name || '角色', text: '' }],
    })),
  }))
  const removeDialogue = (sceneIndex, lineIndex) => updateDraft((d) => ({
    ...d,
    scenes: d.scenes.map((s, n) => (n !== sceneIndex ? s : {
      ...s,
      dialogue: (s.dialogue || []).filter((_, m) => m !== lineIndex),
    })),
  }))

  async function saveScript() {
    if ((p.shots?.length || p.resources?.length) && !window.confirm('保存整部剧本将重新规划角色、场景与全部分镜（原有素材会保留在历史记录中）。确认继续吗？')) {
      return
    }
    const ok = await send('script', { script: draft })
    if (ok) {
      removeWorkspaceStorage(key)
      setDirty(false)
    }
  }

  return <div className="fw-editor-form">
    <details>
      <summary>查看原始故事 / 剧本<CopyOriginalStory text={p.story || ''}/></summary>
      <div className="fw-script-body fw-original-story" role="region" aria-label="原始故事 / 剧本">{p.story || '未保存原始正文'}</div>
    </details>
    <h3>剧本 <small>版本 {p.scriptRevision || 1}{dirty ? ' · 有未保存修改' : ''}</small></h3>
    <label>
      故事梗概
      <textarea disabled={p.scriptLocked} value={draft.summary || ''} onChange={(e) => updateDraft({ ...draft, summary: e.target.value })}/>
    </label>
    {(draft.scenes || []).map((s, i) => (
      <details key={s.id} open={i === 0}>
        <summary>场次 {i + 1} · {s.time} · {s.location}</summary>
        <label>时间<input disabled={p.scriptLocked} value={s.time} onChange={(e) => updateScene(i, 'time', e.target.value)}/></label>
        <label>剧情与动作<textarea disabled={p.scriptLocked} value={s.action || ''} onChange={(e) => updateScene(i, 'action', e.target.value)}/></label>
        <label>旁白<textarea disabled={p.scriptLocked} value={s.narration || ''} onChange={(e) => updateScene(i, 'narration', e.target.value)}/></label>
        <div className="fw-script-dialogues">
          <span>角色对白</span>
          {(s.dialogue || []).map((line, lineIndex) => (
            <div className="fw-script-dialogue-row" key={lineIndex}>
              <input disabled={p.scriptLocked} placeholder="角色名" value={line.character || ''} onChange={(e) => updateDialogue(i, lineIndex, 'character', e.target.value)}/>
              <input disabled={p.scriptLocked} placeholder="台词内容" value={line.text || ''} onChange={(e) => updateDialogue(i, lineIndex, 'text', e.target.value)}/>
              <button type="button" disabled={p.scriptLocked} onClick={() => removeDialogue(i, lineIndex)}>删除</button>
            </div>
          ))}
          {!p.scriptLocked && <button type="button" onClick={() => addDialogue(i)}>+ 添加对白</button>}
        </div>
      </details>
    ))}
    <div className="fw-actions">
      <button type="button" onClick={() => send('script-lock', { locked: !p.scriptLocked })}>{p.scriptLocked ? '解锁剧本' : '锁定剧本'}</button>
      {dirty && <button type="button" onClick={() => { removeWorkspaceStorage(key); setDraft(p.script); setDirty(false) }}>放弃草稿</button>}
      <button type="button" className="film-primary" disabled={p.scriptLocked} onClick={saveScript}>保存剧本并重新分镜</button>
    </div>
    <small>整部剧本修改会重新生成角色、场景和分镜；只想改单个镜头请直接去「分镜」点「编辑镜头」。</small>
    {p.scriptHistory?.length > 0 && (
      <details>
        <summary>剧本历史（{p.scriptHistory.length}）</summary>
        {p.scriptHistory.map((h, i) => (
          <button type="button" key={i} disabled={p.scriptLocked} onClick={() => send('script', { script: h.script })}>恢复剧本版本 {i + 1}</button>
        ))}
      </details>
    )}
  </div>
}

function ResourceEditor({ item: r, shotIndex, project: p, stage, send, request, notice, hideMedia = false, hideHeading = false, hideTopActions = false }) {
  const shot = (p.shots || []).some((s) => s.id === r.id)
  const displayShotIndex = shot ? (Number.isInteger(shotIndex) ? shotIndex : p.shots.findIndex((s) => s.id === r.id)) : -1
  const key = `film-edit:${p.id}:${r.id}:${r.revision}`
  const [draft, setDraft] = useState(() => {
    try { return JSON.parse(readWorkspaceStorage(key)) || r }
    catch { return r }
  })
  const [dirty, setDirty] = useState(false)
  const [uploading, setUploading] = useState('')

  useEffect(() => {
    if (dirty) writeWorkspaceStorage(key, JSON.stringify(draft))
  }, [draft, key, dirty])

  const edit = (name, value) => {
    setDirty(true)
    setDraft((d) => ({ ...d, [name]: value }))
  }

  const task = [...(p.tasks || [])].reverse().find((t) => t.resourceId === r.id || t.id.startsWith(r.id + ':'))
  const output = shot ? (stage === 'audio' ? r.audio : stage === 'videos' ? r.video : r.frame) : r.output || r.image
  const projectBusy = Boolean(p.replacement) || ['running', 'queued', 'pausing'].includes(p.status)
  const sceneName = shot ? (p.scenes || []).find((scene) => scene.id === r.sceneId)?.name : ''

  async function uploadFile(file, kind) {
    if (!file) return
    setUploading(kind)
    try {
      const result = await filmUpload(request, p.id, file, kind)
      await send('upload', { id: r.id, file: result.file, kind, locked: kind === 'video' || !shot })
    } catch (e) {
      notice(userError(e.message))
    } finally {
      setUploading('')
    }
  }

  const patch = shot
    ? {
        prompt: draft.time && draft.time !== r.time ? replaceFilmPromptTime(draft.prompt, draft.time) : draft.prompt,
        firstFramePrompt: draft.firstFramePrompt,
        tailFramePrompt: draft.tailFramePrompt,
        dialogue: draft.dialogue,
        subtitleText: draft.subtitleText,
        duration: Number(draft.duration),
        time: draft.time,
        outfitIds: draft.outfitIds,
        resourceIds: draft.resourceIds,
      }
    : { name: draft.name, prompt: draft.prompt, attributes: draft.attributes }

  async function savePatch() {
    const ok = await send('edit', { id: r.id, patch })
    if (ok) {
      removeWorkspaceStorage(key)
      setDirty(false)
    }
  }

  async function saveSubtitleOnly() {
    const ok = await send('edit', { id: r.id, patch: { subtitleText: draft.subtitleText || '' } })
    if (ok) {
      removeWorkspaceStorage(key)
      setDirty(false)
    }
  }

  return <div className="fw-editor-form">
    {!hideHeading && (
      <div className="fw-result-heading">
        <h3>{shot ? `镜头 ${displayShotIndex + 1}` : r.name}</h3>
        <span>v{r.revision || 1}{r.locked ? ' · 已锁定' : ''}{dirty ? ' · 未保存' : ''}</span>
      </div>
    )}
    {r.stale && (
      <p className="fw-warning">
        上游已变化，当前锁定成果未被覆盖。
        <button type="button" onClick={() => send('keep', { id: r.id })}>明确保留当前版本</button>
      </p>
    )}
    {!hideMedia && (output?.file
      ? <FilmMedia project={p.id} file={output.file} video={stage === 'videos' && shot} audio={stage === 'audio' && shot} label={shot ? `镜头 ${displayShotIndex + 1}` : r.name}/>
      : <div className="fw-empty">{task?.status === 'running' ? '模型正在制作，完成后自动展示' : '尚无此项成果'}</div>)}
    {shot && stage === 'images' && r.tail && <details><summary>查看尾帧</summary><FilmMedia project={p.id} file={r.tail.file} label={`镜头 ${displayShotIndex + 1} 尾帧`}/></details>}
    {stage === 'audio' && r.audio && (
      <p className="fw-caption">
        {r.audio.hasAudio ? '已保留视频原生声音' : '此片段无原生声音'}。
        {r.audio.note || (r.audio.alignment === 'audio-model' ? '字幕由实际音轨转录，仍可人工校正。' : '')}
      </p>
    )}
    {!hideTopActions && (
      <div className="fw-actions">
        <button type="button" onClick={() => send('lock', { id: r.id, locked: !r.locked })}>{r.locked ? '解除锁定' : '锁定版本'}</button>
        <button type="button" onClick={() => send('task-pause', { id: r.id, paused: !r.paused })}>{r.paused ? '恢复此项' : '暂停此项'}</button>
        {output?.file && <FileButton project={p.id} file={output.file}/>}
      </div>
    )}

    {shot && (
      <div className="fw-field-row">
        <label>
          时间
          <input disabled={r.locked} value={draft.time || ''} onChange={(e) => edit('time', e.target.value)} placeholder="白天 / 夜晚"/>
        </label>
        <label>
          时长（秒）
          <input type="number" min="1" max="10" step="0.1" disabled={r.locked} value={draft.duration} onChange={(e) => edit('duration', e.target.value)}/>
        </label>
      </div>
    )}

    {shot && (r.characterIds || []).map((charId) => {
      const character = (p.characters || []).find((c) => c.id === charId)
      const outfits = p.resources.filter((x) => x.type === 'wardrobe' && x.sourceId === charId)
      if (!outfits.length) return null
      return <ComposerSelect
        portal
        key={charId}
        label={`${character?.name || '角色'} 服装`}
        value={(draft.resourceIds || []).find((itemId) => outfits.some((x) => x.id === itemId)) || ''}
        options={outfits.map((x) => ({ value: x.id, label: x.name }))}
        onChange={(value) => {
          const outfit = p.resources.find((x) => x.id === value)
          const remove = outfits.map((x) => x.id)
          const charOutfits = character?.outfits || []
          setDirty(true)
          setDraft((d) => ({
            ...d,
            resourceIds: [...(d.resourceIds || []).filter((id) => !remove.includes(id)), value],
            outfitIds: [
              ...(d.outfitIds || []).filter((x) => !charOutfits.some((o) => o.id === x)),
              ...(outfit?.outfitId ? [outfit.outfitId] : []),
            ],
          }))
        }}
      />
    })}

    {['face', 'wardrobe'].includes(r.type) && (
      <details><summary>新增一套服装</summary><NewOutfit id={r.id} send={send}/></details>
    )}

    {shot && r.video && (
      <div className="fw-subtitle-quickbox">
        <label>
          字幕文字（仅改字幕不重做视频）
          <input
            disabled={r.locked}
            value={draft.subtitleText ?? r.dialogue ?? ''}
            onChange={(e) => edit('subtitleText', e.target.value)}
            placeholder="留空则按自动转录或对白输出"
          />
        </label>
        <button type="button" disabled={r.locked} onClick={saveSubtitleOnly}>仅更新字幕并导出</button>
      </div>
    )}

    <label>
      {shot ? '视频动作与运镜提示词' : '视觉设定提示词'}
      <textarea disabled={r.locked} rows={4} value={draft.prompt || ''} onChange={(e) => edit('prompt', e.target.value)}/>
    </label>

    {shot && <>
      <label>
        首帧画面提示词
        <textarea disabled={r.locked} rows={3} value={draft.firstFramePrompt || draft.prompt || ''} onChange={(e) => edit('firstFramePrompt', e.target.value)}/>
      </label>
      <label>
        对白 / 旁白（修改会重新生成该镜视频）
        <textarea disabled={r.locked} rows={2} value={draft.dialogue || ''} onChange={(e) => edit('dialogue', e.target.value)}/>
      </label>
      <details>
        <summary>尾帧与场景信息</summary>
        <textarea disabled={r.locked} rows={2} value={draft.tailFramePrompt || ''} placeholder="需要控制镜头结尾时填写" onChange={(e) => edit('tailFramePrompt', e.target.value)}/>
        {r.continuity && <p>{r.continuity}</p>}
        <p>所在场景：{sceneName || '未命名场景'}</p>
      </details>
    </>}

    {r.attributes && (
      <details>
        <summary>角色 / 场景属性</summary>
        <dl>
          {Object.entries(r.attributes).map(([k, v]) => (
            <div key={k}>
              <dt>{({ age: '年龄', face: '面部', hair: '发型', features: '特征', layout: '空间布局', materials: '材质', light: '光源', props: '道具', day: '白天', night: '夜晚', accessories: '配饰', name: '名称', prompt: '设定' })[k] || k}</dt>
              <dd>{typeof v === 'object' ? JSON.stringify(v) : String(v)}</dd>
            </div>
          ))}
        </dl>
      </details>
    )}

    <div className="fw-actions">
      <button type="button" className="film-primary" disabled={r.locked} onClick={savePatch}>保存修改并续跑</button>
      {dirty && <button type="button" onClick={() => { removeWorkspaceStorage(key); setDraft(r); setDirty(false) }}>放弃草稿</button>}
      <button
        type="button"
        disabled={r.locked || r.paused || r.stale || projectBusy || (shot && !r.video && !r.frame)}
        onClick={() => send('redo-media', { id: r.id, kind: shot ? (r.video ? 'video' : 'frame') : 'image' })}
      >
        重新生成当前{shot ? (r.video ? '视频' : '首帧') : '设定图'}
      </button>
    </div>

    <div className="fw-upload-row">
      {shot && (
        <label {...imageDropProps} className="fw-file-control">
          {uploading === 'image' ? '上传首帧中…' : '上传本地图片替换首帧'}
          <input aria-label="上传图片替换首帧" type="file" disabled={r.locked || Boolean(uploading)} accept="image/png,image/jpeg,image/webp" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; void uploadFile(file, 'image') }}/>
        </label>
      )}
      <label {...imageDropProps} className="fw-file-control">
        {uploading === (shot ? 'video' : 'image') ? '正在上传…' : shot ? '上传本地视频替换' : '上传并锁定参考图'}
        <input aria-label={shot ? '替换视频' : '上传参考图'} type="file" disabled={r.locked || Boolean(uploading)} accept={shot ? 'video/mp4' : 'image/*'} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; void uploadFile(file, shot ? 'video' : 'image') }}/>
      </label>
    </div>

    {r.history?.length > 0 && (
      <details>
        <summary>版本历史（{new Set(r.history.map((h) => h.version)).size}）</summary>
        <ol className="fw-version-list">
          {[...new Map(r.history.map((h) => [h.version, h])).values()].sort((a, b) => b.version - a.version).map((h) => {
            const media = h.value.video || h.value.output || h.value.image || h.value.frame
            return <li key={h.version}>
              <header>
                <b>版本 {h.version}</b>
                <time>{new Date(h.at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>
              </header>
              {media?.file && <div className="fw-version-preview"><FilmMedia project={p.id} file={media.file} video={Boolean(h.value.video)}/></div>}
              <p>{h.value.prompt}</p>
              <div className="fw-actions">
                <button type="button" disabled={r.locked} onClick={() => send('restore', { id: r.id, version: Number(h.version) })}>恢复这个版本</button>
                {media?.file && <FileButton project={p.id} file={media.file} label="下载该版本"/>}
              </div>
            </li>
          })}
        </ol>
      </details>
    )}
    {r.assetReview && (
      <details>
        <summary>设定图检查</summary>
        <p>{reviewSummary(r.assetReview.summary)}</p>
        <small>此为模型辅助观察，你可以直接点击「确认采用当前图」放行。</small>
      </details>
    )}
    {r.review && (
      <details>
        <summary>质检观察与依据</summary>
        <p>{reviewSummary(r.review.summary)}</p>
        <small>{r.review.manual ? '用户已明确确认。' : '模型视觉检查为辅助意见，不满意可随时重做。'}</small>
      </details>
    )}
    {task && (
      <details>
        <summary>生成记录与异常</summary>
        <p>{task.status} · {task.model || task.input?.model || ''}</p>
        <small>任务 {task.id}</small>
        {task.error && <p role="alert">{task.error}</p>}
      </details>
    )}
  </div>
}

function NewOutfit({ id, send }) {
  const [name, setName] = useState('')
  const [prompt, setPrompt] = useState('')
  return <>
    <label>服装名称<input value={name} onChange={(e) => setName(e.target.value)}/></label>
    <label>穿搭要求<textarea value={prompt} onChange={(e) => setPrompt(e.target.value)}/></label>
    <button type="button" disabled={!name.trim() || !prompt.trim()} onClick={() => send('add-outfit', { id, name, prompt })}>创建独立服装版本</button>
  </>
}
