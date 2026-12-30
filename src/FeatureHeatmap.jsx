import { useEffect, useMemo, useState } from 'react'
import { getFeatureClicks } from './api.js'

function cellBackground(value, max) {
  if (value === null || value === undefined || value < 0) return 'transparent'
  if (value === 0 || max <= 0) return 'rgba(125, 142, 165, 0.14)'
  const ratio = Math.min(1, value / max)
  if (ratio <= 0.25) return 'rgba(118, 191, 255, 0.28)'
  if (ratio <= 0.5) return 'rgba(64, 152, 255, 0.56)'
  if (ratio <= 0.78) return '#0a7aff'
  return '#004ec4'
}

function buildGroupedRows(rows = []) {
  const result = []
  let i = 0
  while (i < rows.length) {
    const group = rows[i].group || '其他'
    let j = i
    while (j < rows.length && (rows[j].group || '其他') === group) j += 1
    const span = j - i
    for (let k = i; k < j; k += 1) {
      result.push({
        ...rows[k],
        group,
        showGroup: k === i,
        groupSpan: span,
        isGroupStart: k === i && i > 0,
      })
    }
    i = j
  }
  return result
}

export default function FeatureHeatmap() {
  const [data, setData] = useState(null)
  const [version, refresh] = useState(0)
  const [error, setError] = useState(false)

  useEffect(() => {
    const ctrl = new AbortController()
    setError(false)
    getFeatureClicks(ctrl.signal)
      .then((result) => { if (!ctrl.signal.aborted) setData(result) })
      .catch(() => { if (!ctrl.signal.aborted) setError(true) })
    return () => ctrl.abort()
  }, [version])

  const groupedRows = useMemo(() => buildGroupedRows(data?.rows || []), [data])
  const maxVal = useMemo(() => {
    const all = (data?.rows || []).flatMap((r) => r.values || []).filter((v) => typeof v === 'number' && v > 0)
    return Math.max(1, ...all)
  }, [data])

  return (
    <>
      <div className="admin-account-actions">
        <span style={{ marginRight: 'auto' }}>近 7 天 · 北京时间 · 按功能入口顺序（前端触发近似计数）</span>
        <button type="button" onClick={() => refresh((n) => n + 1)}>刷新数据</button>
      </div>
      {error ? (
        <div role="alert">加载失败，请刷新数据</div>
      ) : !data ? (
        <div>加载中…</div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              minWidth: 680,
              borderCollapse: 'separate',
              borderSpacing: '3px 3px',
              color: 'var(--dp-ink, #f2f2f5)',
              fontSize: 12.5,
            }}
          >
            <thead>
              <tr>
                <th style={{ textAlign: 'left', padding: '6px 10px', width: 92, color: 'var(--dp-secondary, #9ea3b0)', fontWeight: 600 }}>功能模块</th>
                <th style={{ textAlign: 'left', padding: '6px 10px', width: 148, color: 'var(--dp-secondary, #9ea3b0)', fontWeight: 600 }}>子功能</th>
                {data.dates.map((d) => (
                  <th key={d} style={{ textAlign: 'center', padding: '6px 4px', color: 'var(--dp-secondary, #9ea3b0)', fontWeight: 500 }}>
                    {d.slice(5).replace('-', '/')}
                  </th>
                ))}
                <th style={{ textAlign: 'right', padding: '6px 10px', width: 64, color: 'var(--dp-secondary, #9ea3b0)', fontWeight: 600 }}>合计</th>
              </tr>
            </thead>
            <tbody>
              {groupedRows.map((row) => (
                <tr key={row.key || `${row.group}-${row.label}`}>
                  {row.showGroup && (
                    <td
                      rowSpan={row.groupSpan}
                      style={{
                        verticalAlign: 'middle',
                        padding: '6px 10px',
                        fontWeight: 600,
                        color: '#e6e8ee',
                        background: 'rgba(255, 255, 255, 0.04)',
                        borderRadius: 6,
                        whiteSpace: 'nowrap',
                        borderTop: row.isGroupStart ? '1px solid rgba(255, 255, 255, 0.08)' : undefined,
                      }}
                    >
                      {row.group}
                    </td>
                  )}
                  <td
                    style={{
                      padding: '5px 10px',
                      color: 'var(--dp-ink, #dfe3ec)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {row.label}
                  </td>
                  {row.values.map((v, idx) => {
                    const missing = v === null || v === undefined || v < 0
                    return (
                      <td
                        key={data.dates[idx]}
                        title={`${row.group} · ${row.label} · ${data.dates[idx]}：${missing ? '无数据' : `${v} 次`}`}
                        style={{
                          height: 26,
                          minWidth: 56,
                          borderRadius: 5,
                          textAlign: 'center',
                          fontSize: 11.5,
                          fontVariantNumeric: 'tabular-nums',
                          color: missing ? 'rgba(255,255,255,0.35)' : v > 0 ? '#f4f8ff' : 'rgba(255,255,255,0.28)',
                          background: cellBackground(v, maxVal),
                        }}
                      >
                        {missing ? '–' : v > 0 ? v : ''}
                      </td>
                    )
                  })}
                  <td
                    style={{
                      padding: '5px 10px',
                      textAlign: 'right',
                      fontVariantNumeric: 'tabular-nums',
                      fontWeight: row.total > 0 ? 600 : 400,
                      color: row.total > 0 ? '#fff' : 'rgba(255,255,255,0.45)',
                    }}
                  >
                    {row.total}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12, fontSize: 11.5, color: 'var(--dp-secondary, #9ea3b0)' }}>
            <span>少</span>
            <span style={{ width: 96, height: 10, borderRadius: 999, background: 'linear-gradient(90deg, rgba(125,142,165,0.18), rgba(118,191,255,0.45), #0a7aff, #004ec4)' }} />
            <span>多</span>
          </div>
        </div>
      )}
    </>
  )
}
