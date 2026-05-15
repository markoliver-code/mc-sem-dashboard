import { useState, useMemo } from 'react'
import { fmtNum, fmtDollar, fmtPct, parseDate } from './utils'

const PLATFORM_COLOR = { Google: '#4285F4', Bing: '#00B4FF' }
const REGION_COLOR   = { 'US Brand': '#F25922', 'US NB': '#0077C5' }
const TACTIC_COLOR   = { BAU: '#00BFB3', ABM: '#8B5CF6', COMP: '#FFCC00', CORE: '#1DA1F2', DSA: '#FF8C42', PMAX: '#1AB26B' }

function Pill({ label, color }) {
  return (
    <span style={{
      display: 'inline-block', padding: '2px 8px', borderRadius: 10,
      fontSize: 10, fontWeight: 600,
      background: `${color}22`, border: `1px solid ${color}55`, color,
    }}>{label}</span>
  )
}

function InsightCard({ icon, title, value, sub, color }) {
  return (
    <div className="glass-card" style={{ padding: '16px 18px', borderLeft: `3px solid ${color}`, flex: '1 1 200px', minWidth: 180 }}>
      <div style={{ fontSize: 18, marginBottom: 8 }}>{icon}</div>
      <div style={{ fontSize: 11, color: 'rgba(240,244,255,0.45)', marginBottom: 4, fontWeight: 500 }}>{title}</div>
      <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 14, fontWeight: 700, color: '#F0F4FF', marginBottom: 4 }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: 'rgba(240,244,255,0.45)', lineHeight: 1.4 }}>{sub}</div>}
    </div>
  )
}

const SORT_OPTIONS = ['Clicks', 'Spend', 'FSUs', 'PSUs']

// ─── Date helpers ─────────────────────────────────────────────────────────────

// Keyword dates come as YYYY-MM-DD — parse to JS Date
function parseKwDate(str) {
  if (!str) return null
  // Try YYYY-MM-DD
  const iso = str.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))
  // Try M/D/YYYY fallback
  return parseDate(str)
}

function dateToStr(d) {
  if (!d) return ''
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}

function addDays(d, n) {
  const r = new Date(d); r.setDate(r.getDate() + n); return r
}

function fmtShort(d) {
  if (!d) return '—'
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// ─── Aggregation by date window ───────────────────────────────────────────────

function aggByWindow(rows, dateSet) {
  const map = {}
  rows.forEach(r => {
    if (!dateSet.has(r.date)) return
    const key = `${r.keyword}|${r.platform}|${r.region}|${r.tactic}`
    if (!map[key]) map[key] = { keyword: r.keyword, platform: r.platform, region: r.region, tactic: r.tactic, clicks: 0, spend: 0, fsu: 0, psu: 0 }
    map[key].clicks += r.clicks
    map[key].spend  += (r.spend ?? r.cost ?? 0)
    map[key].fsu    += r.fsu
    map[key].psu    += r.psu
  })
  return map
}

// Compare two windows, return sorted movers for a given metric
function computeMovers(mapA, mapB, metric, n = 5) {
  const allKeys = new Set([...Object.keys(mapA), ...Object.keys(mapB)])
  const deltas = []
  allKeys.forEach(key => {
    const a = mapA[key]?.[metric] || 0
    const b = mapB[key]?.[metric] || 0
    const diff = a - b
    if (a === 0 && b === 0) return
    const meta = mapA[key] || mapB[key]
    deltas.push({ keyword: meta.keyword, platform: meta.platform, region: meta.region, tactic: meta.tactic, current: a, prior: b, diff, pct: b > 0 ? diff / b : null })
  })
  const gainers = [...deltas].sort((x, y) => y.diff - x.diff).slice(0, n)
  const losers  = [...deltas].sort((x, y) => x.diff - y.diff).slice(0, n)
  return { gainers, losers }
}

// ─── Mover row ────────────────────────────────────────────────────────────────

function MoverRow({ item, metric, isGainer }) {
  const color = isGainer ? '#00E5D4' : '#ef4444'
  const arrow = isGainer ? '↑' : '↓'
  const fmt = metric === 'spend' ? fmtDollar : fmtNum
  const pctStr = item.pct !== null ? ` (${isGainer ? '+' : ''}${(item.pct * 100).toFixed(0)}%)` : ' (new)'
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '8px 12px', borderRadius: 8, gap: 12,
      background: isGainer ? 'rgba(0,229,212,0.04)' : 'rgba(239,68,68,0.04)',
      borderLeft: `2px solid ${color}33`,
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, color: '#F0F4FF', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500 }}>{item.keyword}</div>
        <div style={{ display: 'flex', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 10, color: PLATFORM_COLOR[item.platform] || '#888', fontWeight: 600 }}>{item.platform}</span>
          <Pill label={item.region} color={REGION_COLOR[item.region] || '#888'} />
          <Pill label={item.tactic} color={TACTIC_COLOR[item.tactic] || '#888'} />
        </div>
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 13, fontWeight: 700, color }}>
          {arrow} {fmt(Math.abs(item.diff))}{pctStr}
        </div>
        <div style={{ fontSize: 10, color: 'rgba(240,244,255,0.35)', fontFamily: 'JetBrains Mono, monospace' }}>
          {fmt(item.current)} vs {fmt(item.prior)}
        </div>
      </div>
    </div>
  )
}

// ─── Performance Changes panel ────────────────────────────────────────────────

function PerformanceChanges({ rows }) {
  const [metric, setMetric] = useState('psu')
  const [view, setView]     = useState('dod') // 'dod' | 'wow'

  const { yesterday, dayPrior, thisWeekDates, priorWeekDates, wowReady, wowLabel, dodLabel } = useMemo(() => {
    const dates = [...new Set(rows.map(r => r.date))].sort()
    if (!dates.length) return {}

    const ydStr = dates[dates.length - 1]
    const yd    = parseKwDate(ydStr)
    const dp    = addDays(yd, -1)
    const dpStr = dateToStr(dp)

    // WoW: most recent full Mon-Sun week vs the week before
    // "yesterday" is the anchor. Find the most recent complete 7-day block ending on yesterday or before.
    // We need at least 14 days of data for WoW
    const allDateObjs = dates.map(parseKwDate).filter(Boolean)
    const minDate = allDateObjs[0]
    const maxDate = allDateObjs[allDateObjs.length - 1]
    const daySpan = Math.round((maxDate - minDate) / 86400000) + 1

    // This week = 7 days ending on yesterday (yd-6 through yd)
    const thisWeekEnd   = yd
    const thisWeekStart = addDays(yd, -6)
    // Prior week = 7 days before that
    const priorWeekEnd   = addDays(yd, -7)
    const priorWeekStart = addDays(yd, -13)

    // Build date sets
    const thisWeekDates  = new Set()
    const priorWeekDates = new Set()
    for (let i = 0; i < 7; i++) {
      thisWeekDates.add(dateToStr(addDays(thisWeekStart, i)))
      priorWeekDates.add(dateToStr(addDays(priorWeekStart, i)))
    }

    const wowReady = daySpan >= 14

    const thisWeekLabel  = `${fmtShort(thisWeekStart)}–${fmtShort(thisWeekEnd)}`
    const priorWeekLabel = `${fmtShort(priorWeekStart)}–${fmtShort(priorWeekEnd)}`
    const wowLabel = `${thisWeekLabel} vs ${priorWeekLabel}`
    const dodLabel = `${fmtShort(yd)} vs ${fmtShort(dp)}`

    return { yesterday: ydStr, dayPrior: dpStr, thisWeekDates, priorWeekDates, wowReady, wowLabel, dodLabel }
  }, [rows])

  const { dodGainers, dodLosers, wowGainers, wowLosers } = useMemo(() => {
    if (!yesterday) return {}
    const ydSet = new Set([yesterday])
    const dpSet = new Set([dayPrior])
    const mapYd = aggByWindow(rows, ydSet)
    const mapDp = aggByWindow(rows, dpSet)
    const dod = computeMovers(mapYd, mapDp, metric)

    if (!wowReady) return { dodGainers: dod.gainers, dodLosers: dod.losers }

    const mapThis  = aggByWindow(rows, thisWeekDates)
    const mapPrior = aggByWindow(rows, priorWeekDates)
    const wow = computeMovers(mapThis, mapPrior, metric)
    return { dodGainers: dod.gainers, dodLosers: dod.losers, wowGainers: wow.gainers, wowLosers: wow.losers }
  }, [rows, yesterday, dayPrior, thisWeekDates, priorWeekDates, wowReady, metric])

  if (!yesterday) return null

  const METRICS = [
    { key: 'clicks', label: 'Clicks' },
    { key: 'spend',  label: 'Spend'  },
    { key: 'fsu',    label: 'FSUs'   },
    { key: 'psu',    label: 'PSUs'   },
  ]

  const gainers = view === 'dod' ? dodGainers : wowGainers
  const losers  = view === 'dod' ? dodLosers  : wowLosers
  const rangeLabel = view === 'dod' ? dodLabel : wowLabel

  return (
    <div className="glass-card animate-in" style={{ padding: '20px 22px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600, color: '#F0F4FF' }}>Performance Changes</div>
          <div style={{ fontSize: 11, color: 'rgba(240,244,255,0.4)', marginTop: 2 }}>{rangeLabel}</div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {/* DoD / WoW toggle */}
          <div style={{ display: 'flex', gap: 3, padding: '3px 4px', background: 'rgba(255,255,255,0.05)', borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)' }}>
            <button className={`tab-btn${view === 'dod' ? ' active' : ''}`} style={{ padding: '4px 12px', fontSize: 11 }} onClick={() => setView('dod')}>Day over Day</button>
            <button
              className={`tab-btn${view === 'wow' ? ' active' : ''}`}
              style={{ padding: '4px 12px', fontSize: 11, opacity: wowReady ? 1 : 0.4, cursor: wowReady ? 'pointer' : 'default' }}
              onClick={() => wowReady && setView('wow')}
              title={wowReady ? '' : 'Need 14+ days of data'}
            >
              Week over Week {!wowReady && '🔒'}
            </button>
          </div>
          {/* Metric toggle */}
          <div style={{ display: 'flex', gap: 4 }}>
            {METRICS.map(m => (
              <button key={m.key} className={`pill-btn${metric === m.key ? ' active' : ''}`} onClick={() => setMetric(m.key)}>{m.label}</button>
            ))}
          </div>
        </div>
      </div>

      {/* WoW locked state */}
      {view === 'wow' && !wowReady && (
        <div style={{ textAlign: 'center', padding: '32px 0', color: 'rgba(240,244,255,0.35)', fontSize: 13 }}>
          🔒 Week-over-week available once you have 14+ days of keyword data loaded.<br />
          <span style={{ fontSize: 11, color: 'rgba(240,244,255,0.25)', marginTop: 6, display: 'block' }}>
            First available: May 18 (comparing May 10–16 vs May 3–9)
          </span>
        </div>
      )}

      {/* Movers grid */}
      {(view === 'dod' || wowReady) && gainers && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          {/* Gainers */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: '#00E5D4', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              ↑ Top Gainers
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {gainers?.length > 0
                ? gainers.map((item, i) => <MoverRow key={i} item={item} metric={metric} isGainer={true} />)
                : <div style={{ fontSize: 12, color: 'rgba(240,244,255,0.3)', padding: '12px 0' }}>No gainers for this period</div>
              }
            </div>
          </div>
          {/* Losers */}
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: '#ef4444', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              ↓ Top Decliners
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {losers?.length > 0
                ? losers.map((item, i) => <MoverRow key={i} item={item} metric={metric} isGainer={false} />)
                : <div style={{ fontSize: 12, color: 'rgba(240,244,255,0.3)', padding: '12px 0' }}>No decliners for this period</div>
              }
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Aggregate MTD ────────────────────────────────────────────────────────────

function aggregateKeywords(rows) {
  const map = {}
  rows.forEach(r => {
    const key = `${r.keyword}|${r.platform}|${r.region}|${r.tactic}`
    if (!map[key]) map[key] = { keyword: r.keyword, platform: r.platform, region: r.region, tactic: r.tactic, clicks: 0, spend: 0, fsu: 0, psu: 0 }
    map[key].clicks += r.clicks
    map[key].spend  += (r.spend ?? r.cost ?? 0)
    map[key].fsu    += r.fsu
    map[key].psu    += r.psu
  })
  return Object.values(map)
}

// ─── Main KeywordsTab ─────────────────────────────────────────────────────────

export default function KeywordsTab({ rows = [] }) {
  const [regionFilter, setRegionFilter] = useState('All')
  const [engineFilter, setEngineFilter] = useState('All')
  const [tacticFilter, setTacticFilter] = useState('All')
  const [search, setSearch]             = useState('')
  const [sortBy, setSortBy]             = useState('Clicks')
  const [sortDir, setSortDir]           = useState('desc')

  const aggregated = useMemo(() => aggregateKeywords(rows), [rows])

  // Raw rows filtered (feeds PerformanceChanges which needs per-day data)
  const filteredRows = useMemo(() => {
    return rows.filter(k => {
      if (regionFilter !== 'All' && k.region   !== regionFilter)  return false
      if (engineFilter !== 'All' && k.platform !== engineFilter)  return false
      if (tacticFilter !== 'All' && k.tactic   !== tacticFilter)  return false
      if (search && !k.keyword.toLowerCase().includes(search.toLowerCase())) return false
      return true
    })
  }, [rows, regionFilter, engineFilter, tacticFilter, search])

  // Aggregated + filtered (feeds table and insight cards)
  const filtered = useMemo(() => {
    return aggregated.filter(k => {
      if (regionFilter !== 'All' && k.region   !== regionFilter)  return false
      if (engineFilter !== 'All' && k.platform !== engineFilter)  return false
      if (tacticFilter !== 'All' && k.tactic   !== tacticFilter)  return false
      if (search && !k.keyword.toLowerCase().includes(search.toLowerCase())) return false
      return true
    })
  }, [aggregated, regionFilter, engineFilter, tacticFilter, search])

  const sorted = useMemo(() => {
    const key = { Clicks: 'clicks', Spend: 'spend', FSUs: 'fsu', PSUs: 'psu' }[sortBy]
    return [...filtered].sort((a, b) => sortDir === 'desc' ? b[key] - a[key] : a[key] - b[key])
  }, [filtered, sortBy, sortDir])

  function toggleSort(col) {
    if (sortBy === col) setSortDir(d => d === 'desc' ? 'asc' : 'desc')
    else { setSortBy(col); setSortDir('desc') }
  }

  const topTraffic      = useMemo(() => [...filtered].sort((a, b) => b.clicks - a.clicks)[0], [filtered])
  const bestFsuCvr      = useMemo(() => filtered.filter(k => k.clicks > 5).sort((a, b) => (b.fsu / b.clicks) - (a.fsu / a.clicks))[0], [filtered])
  const highSpendLowPsu = useMemo(() => filtered.filter(k => k.spend > 200 && k.psu < 2), [filtered])

  const thHeader = (col, label) => {
    const active = sortBy === col
    return (
      <th onClick={() => toggleSort(col)} style={{
        padding: '10px 12px', textAlign: col === 'Keyword' ? 'left' : 'right',
        fontSize: 11, fontWeight: 600, color: active ? '#00E5D4' : 'rgba(240,244,255,0.4)',
        cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap',
        borderBottom: '1px solid rgba(255,255,255,0.08)', transition: 'color 0.15s',
      }}>
        {label} {active ? (sortDir === 'desc' ? '↓' : '↑') : ''}
      </th>
    )
  }

  if (rows.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 0' }}>
        <div style={{ fontSize: 40, marginBottom: 16 }}>🔑</div>
        <p style={{ color: 'rgba(240,244,255,0.4)', fontSize: 14 }}>No keyword data loaded yet. Upload a keyword CSV to get started.</p>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Filters */}
      <div className="glass-card animate-in" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {[
          { label: 'Region', opts: ['US Brand', 'US NB'], val: regionFilter, set: setRegionFilter },
          { label: 'Engine', opts: ['Google', 'Bing'],    val: engineFilter, set: setEngineFilter },
          { label: 'Tactic', opts: ['BAU','ABM','COMP','CORE','DSA','PMAX'], val: tacticFilter, set: setTacticFilter },
        ].map(({ label, opts, val, set }) => (
          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11, color: 'rgba(240,244,255,0.4)', fontWeight: 500, width: 52, flexShrink: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</span>
            <button className={`pill-btn${val === 'All' ? ' active' : ''}`} onClick={() => set('All')}>All</button>
            {opts.map(o => (
              <button key={o} className={`pill-btn${val === o ? ' active' : ''}`} onClick={() => set(val === o ? 'All' : o)}>{o}</button>
            ))}
          </div>
        ))}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text" placeholder="Search keywords…" value={search}
            onChange={e => setSearch(e.target.value)}
            style={{
              flex: '1 1 200px', padding: '7px 14px', borderRadius: 8,
              background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)',
              color: '#F0F4FF', fontSize: 12, fontFamily: 'Sora, sans-serif', outline: 'none',
            }}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 11, color: 'rgba(240,244,255,0.4)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Sort</span>
            {SORT_OPTIONS.map(o => (
              <button key={o} className={`pill-btn${sortBy === o ? ' active' : ''}`} onClick={() => toggleSort(o)}>{o}</button>
            ))}
          </div>
        </div>
      </div>

      {/* Insights */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        {topTraffic && (
          <InsightCard icon="🔥" color="#F25922" title="Top Traffic Keyword"
            value={topTraffic.keyword}
            sub={`${fmtNum(topTraffic.clicks)} clicks · ${topTraffic.platform} · ${topTraffic.region}`}
          />
        )}
        {bestFsuCvr && (
          <InsightCard icon="⚡" color="#00E5D4" title="Best FSU CVR"
            value={bestFsuCvr.keyword}
            sub={`${fmtPct(bestFsuCvr.fsu / bestFsuCvr.clicks)} CVR · ${fmtNum(bestFsuCvr.fsu)} FSUs`}
          />
        )}
        <InsightCard icon="⚠️" color="#FFCC00" title="High Spend / Low PSU"
          value={highSpendLowPsu.length > 0 ? `${highSpendLowPsu.length} keyword${highSpendLowPsu.length > 1 ? 's' : ''}` : 'None'}
          sub={highSpendLowPsu.length > 0 ? highSpendLowPsu.slice(0, 2).map(k => k.keyword).join(', ') + (highSpendLowPsu.length > 2 ? '…' : '') : 'All keywords meeting efficiency threshold'}
        />
        <InsightCard icon="📅" color="#8B5CF6" title="Total Keywords" value={filtered.length} sub={`across ${filteredRows.length.toLocaleString()} daily rows`} />
      </div>

      {/* Performance Changes */}
      <PerformanceChanges rows={filteredRows} />

      {/* Table */}
      <div className="glass-card animate-in" style={{ overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, fontFamily: 'Sora, sans-serif' }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                {thHeader('Keyword', 'Keyword')}
                <th style={{ padding: '10px 12px', fontSize: 11, fontWeight: 600, color: 'rgba(240,244,255,0.4)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>Platform</th>
                <th style={{ padding: '10px 12px', fontSize: 11, fontWeight: 600, color: 'rgba(240,244,255,0.4)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>Region</th>
                <th style={{ padding: '10px 12px', fontSize: 11, fontWeight: 600, color: 'rgba(240,244,255,0.4)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>Tactic</th>
                {thHeader('Clicks', 'Clicks')}
                {thHeader('Spend', 'Spend')}
                {thHeader('FSUs', 'FSUs')}
                {thHeader('PSUs', 'PSUs')}
                <th style={{ padding: '10px 12px', textAlign: 'right', fontSize: 11, fontWeight: 600, color: 'rgba(240,244,255,0.4)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>CPPSU</th>
                <th style={{ padding: '10px 12px', textAlign: 'right', fontSize: 11, fontWeight: 600, color: 'rgba(240,244,255,0.4)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>CVR</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((k, i) => {
                const cppsu = k.psu > 0 ? k.spend / k.psu : null
                const cvr   = k.clicks > 0 ? (k.fsu + k.psu) / k.clicks : 0
                return (
                  <tr key={i} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', transition: 'background 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(0,191,179,0.06)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <td style={{ padding: '10px 12px', color: '#F0F4FF', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{k.keyword}</td>
                    <td style={{ padding: '10px 12px' }}><span style={{ color: PLATFORM_COLOR[k.platform] || '#F0F4FF', fontWeight: 600, fontSize: 11 }}>{k.platform}</span></td>
                    <td style={{ padding: '10px 12px' }}><Pill label={k.region} color={REGION_COLOR[k.region] || '#888'} /></td>
                    <td style={{ padding: '10px 12px' }}><Pill label={k.tactic} color={TACTIC_COLOR[k.tactic] || '#888'} /></td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', fontFamily: 'JetBrains Mono, monospace', color: '#F0F4FF' }}>{fmtNum(k.clicks)}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', fontFamily: 'JetBrains Mono, monospace', color: '#F0F4FF' }}>{fmtDollar(k.spend)}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', fontFamily: 'JetBrains Mono, monospace', color: '#00E5D4' }}>{fmtNum(k.fsu)}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', fontFamily: 'JetBrains Mono, monospace', color: '#60C0FF' }}>{fmtNum(k.psu)}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', fontFamily: 'JetBrains Mono, monospace', color: 'rgba(240,244,255,0.65)' }}>{cppsu !== null ? fmtDollar(cppsu) : '—'}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                      {cvr > 0.10 ? (
                        <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 10, background: 'rgba(26,178,107,0.2)', border: '1px solid rgba(26,178,107,0.4)', color: '#1AB26B', fontSize: 11, fontFamily: 'JetBrains Mono, monospace', fontWeight: 600 }}>{fmtPct(cvr)}</span>
                      ) : (
                        <span style={{ fontFamily: 'JetBrains Mono, monospace', color: 'rgba(240,244,255,0.55)', fontSize: 11 }}>{fmtPct(cvr)}</span>
                      )}
                    </td>
                  </tr>
                )
              })}
              {sorted.length === 0 && (
                <tr><td colSpan={10} style={{ padding: '32px', textAlign: 'center', color: 'rgba(240,244,255,0.35)', fontSize: 13 }}>No keywords match the current filters</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div style={{ padding: '10px 16px', borderTop: '1px solid rgba(255,255,255,0.06)', fontSize: 11, color: 'rgba(240,244,255,0.3)' }}>
          {sorted.length} of {aggregated.length} keywords · {rows.length.toLocaleString()} total daily rows
        </div>
      </div>
    </div>
  )
}
