import { useState, useMemo } from 'react'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts'
import {
  filterRows, sumMetrics, dailyByDate, latestDate, dateMinusDays,
  parseDate, formatAxisDate, fmtNum, fmtDollar, fmtDollarFull, fmtPct, fmtDelta,
  deltaArrow, deltaColor, spendDevColor, calcForecast, calcDailyTarget,
  BUDGETS, uniqueDates,
} from './utils'

// ─── Pill filter row ─────────────────────────────────────────────────────────
function FilterRow({ label, options, value, onChange }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <span style={{ fontSize: 11, color: 'rgba(240,244,255,0.4)', fontWeight: 500, width: 52, flexShrink: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</span>
      <button className={`pill-btn${value === 'All' ? ' active' : ''}`} onClick={() => onChange('All')}>All</button>
      {options.map(o => (
        <button key={o} className={`pill-btn${value === o ? ' active' : ''}`} onClick={() => onChange(value === o ? 'All' : o)}>{o}</button>
      ))}
    </div>
  )
}

// ─── Custom chart tooltip ────────────────────────────────────────────────────
function GlassTooltip({ active, payload, label, formatter }) {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: 'rgba(13,22,41,0.92)', backdropFilter: 'blur(12px)',
      border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10,
      padding: '10px 14px', fontSize: 12, fontFamily: 'Sora, sans-serif',
    }}>
      <div style={{ color: 'rgba(240,244,255,0.55)', marginBottom: 6, fontSize: 11 }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 3 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
          <span style={{ color: 'rgba(240,244,255,0.7)' }}>{p.name}:</span>
          <span style={{ color: '#F0F4FF', fontFamily: 'JetBrains Mono, monospace', fontWeight: 600 }}>
            {formatter ? formatter(p.value, p.name) : p.value}
          </span>
        </div>
      ))}
    </div>
  )
}

// ─── Mini metric card (yesterday) ───────────────────────────────────────────
function MiniCard({ label, value, subLabel, color, deltaDay, deltaWeek, inverted, extra }) {
  const arrowD = deltaArrow(deltaDay)
  const colorD = deltaColor(deltaDay, inverted)
  const arrowW = deltaArrow(deltaWeek)
  const colorW = deltaColor(deltaWeek, inverted)

  return (
    <div className="glass-card" style={{
      flex: '1 1 140px', minWidth: 130, padding: '14px 16px',
      borderTop: `2px solid ${color}`, position: 'relative', overflow: 'hidden',
    }}>
      <div style={{ fontSize: 11, color: 'rgba(240,244,255,0.45)', marginBottom: 6, fontWeight: 500 }}>{label}</div>
      <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 22, fontWeight: 700, color: '#F0F4FF', lineHeight: 1.1, marginBottom: 4 }}>{value}</div>
      {subLabel && <div style={{ fontSize: 10, color: 'rgba(240,244,255,0.35)', marginBottom: 8 }}>{subLabel}</div>}
      {extra && <div style={{ fontSize: 10, color: 'rgba(240,244,255,0.55)', marginBottom: 6 }}>{extra}</div>}
      {deltaDay !== undefined && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 11, color: colorD }}>
            {arrowD} {fmtDelta(deltaDay)} vs prior day
          </span>
          <span style={{ fontSize: 11, color: colorW }}>
            {arrowW} {fmtDelta(deltaWeek)} vs same day LW
          </span>
        </div>
      )}
    </div>
  )
}

// ─── Spend mini card ─────────────────────────────────────────────────────────
function SpendCard({ spend, target, deltaDay, deltaWeek }) {
  const dev = target > 0 ? (spend - target) / target : 0
  const accentColor = spendDevColor(dev)
  return (
    <div className="glass-card" style={{
      flex: '1 1 140px', minWidth: 130, padding: '14px 16px',
      borderTop: `2px solid ${accentColor}`, position: 'relative',
    }}>
      <div style={{ fontSize: 11, color: 'rgba(240,244,255,0.45)', marginBottom: 6, fontWeight: 500 }}>Spend</div>
      <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 22, fontWeight: 700, color: '#F0F4FF', lineHeight: 1.1 }}>{fmtDollar(spend)}</div>
      <div style={{ fontSize: 10, color: accentColor, marginBottom: 6, marginTop: 2 }}>
        Target {fmtDollar(target)} · {dev >= 0 ? '+' : ''}{(dev * 100).toFixed(1)}%
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 11, color: deltaColor(deltaDay, true) }}>
          {deltaArrow(deltaDay)} {fmtDelta(deltaDay)} vs prior day
        </span>
        <span style={{ fontSize: 11, color: deltaColor(deltaWeek, true) }}>
          {deltaArrow(deltaWeek)} {fmtDelta(deltaWeek)} vs same day LW
        </span>
      </div>
    </div>
  )
}

// ─── Stat KPI card ───────────────────────────────────────────────────────────
function StatCard({ label, value, sub, color }) {
  return (
    <div className="glass-card" style={{
      flex: '1 1 160px', minWidth: 140, padding: '18px 18px 16px',
      borderTop: `2px solid ${color}`,
    }}>
      <div style={{ fontSize: 11, color: 'rgba(240,244,255,0.45)', fontWeight: 500, marginBottom: 4 }}>{label}</div>
      {sub && <div style={{ fontSize: 10, color: 'rgba(240,244,255,0.3)', marginBottom: 8 }}>{sub}</div>}
      <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 26, fontWeight: 700, color: '#F0F4FF' }}>{value}</div>
    </div>
  )
}

// ─── Budget card ─────────────────────────────────────────────────────────────
function BudgetCard({ title, color, budget, spentMtd, yesterdayStr }) {
  const fc = calcForecast(spentMtd, budget, yesterdayStr)
  if (!fc) return null
  const { remaining, dailyRate, tomorrowTarget, pctUsed, daysLeft } = fc
  const barPct = Math.min(1, pctUsed) * 100

  return (
    <div className="glass-card animate-in" style={{ padding: '20px 22px', borderTop: `3px solid ${color}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: '#F0F4FF' }}>{title}</span>
        <span style={{ fontSize: 11, color, fontFamily: 'JetBrains Mono, monospace', fontWeight: 600 }}>
          {(pctUsed * 100).toFixed(1)}% used
        </span>
      </div>
      {/* Progress bar */}
      <div style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.08)', marginBottom: 16, overflow: 'hidden' }}>
        <div style={{
          height: '100%', borderRadius: 3, width: `${barPct}%`,
          background: `linear-gradient(90deg, ${color}99, ${color})`,
          boxShadow: `0 0 8px ${color}66`,
          transition: 'width 0.6s ease',
        }} />
      </div>
      {/* 2×3 data grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px' }}>
        {[
          ['Budget',         fmtDollarFull(budget)],
          ['Spent MTD',      fmtDollarFull(spentMtd)],
          ['Remaining',      fmtDollarFull(remaining)],
          ['Days Left',      daysLeft],
          ['Avg Daily Rate', fmtDollar(dailyRate)],
          ['Tomorrow',       fmtDollar(tomorrowTarget)],
        ].map(([k, v]) => (
          <div key={k}>
            <div style={{ fontSize: 10, color: 'rgba(240,244,255,0.35)', marginBottom: 2 }}>{k}</div>
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 13, fontWeight: 600, color: '#F0F4FF' }}>{v}</div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 14, fontSize: 10, color: 'rgba(240,244,255,0.3)', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 10 }}>
        Weekend target = 40% of weekday rate
      </div>
    </div>
  )
}

// ─── Main CampaignTab ────────────────────────────────────────────────────────
export default function CampaignTab({ rows, yesterday }) {
  const [filters, setFilters] = useState({ region: 'All', engine: 'All', tactic: 'All', device: 'All' })

  function setFilter(key, val) {
    setFilters(prev => ({ ...prev, [key]: val }))
  }

  // Apply all filters
  const filtered = useMemo(() => filterRows(rows, {
    region: filters.region,
    engine: filters.engine,
    tactic: filters.tactic,
    device: filters.device,
  }), [rows, filters])

  const dayPrior  = useMemo(() => dateMinusDays(yesterday, 1), [yesterday])
  const sameDayLW = useMemo(() => dateMinusDays(yesterday, 7), [yesterday])

  // Yesterday / day prior / same day LW metrics
  const ydRows  = useMemo(() => filtered.filter(r => r.date === yesterday),  [filtered, yesterday])
  const dpRows  = useMemo(() => filtered.filter(r => r.date === dayPrior),   [filtered, dayPrior])
  const lwRows  = useMemo(() => filtered.filter(r => r.date === sameDayLW),  [filtered, sameDayLW])
  const mtdRows = useMemo(() => filtered, [filtered])

  const ydM  = useMemo(() => sumMetrics(ydRows),  [ydRows])
  const dpM  = useMemo(() => sumMetrics(dpRows),  [dpRows])
  const lwM  = useMemo(() => sumMetrics(lwRows),  [lwRows])
  const mtdM = useMemo(() => sumMetrics(mtdRows), [mtdRows])

  function delta(a, b) { return b > 0 ? (a - b) / b : 0 }
  const ydPsu  = ydM.psu  || 0
  const dpPsu  = dpM.psu  || 0
  const lwPsu  = lwM.psu  || 0
  const ydCppsu = ydPsu > 0 ? ydM.cost / ydPsu : 0
  const dpCppsu = dpPsu > 0 ? dpM.cost / dpPsu : 0
  const lwCppsu = lwPsu > 0 ? lwM.cost / lwPsu : 0

  // Budget sections — unfiltered by region/tactic for forecast calc
  const allMtd = useMemo(() => rows.filter(r => r.date <= yesterday), [rows, yesterday])
  const brandSpent  = useMemo(() => allMtd.filter(r => r.lookup === 'US Brand' && r.tactic !== 'ABM').reduce((s, r) => s + r.cost, 0), [allMtd])
  const nbBauSpent  = useMemo(() => allMtd.filter(r => r.lookup === 'US NB'    && r.tactic !== 'ABM').reduce((s, r) => s + r.cost, 0), [allMtd])
  const abmSpent    = useMemo(() => allMtd.filter(r => r.tactic === 'ABM').reduce((s, r) => s + r.cost, 0), [allMtd])

  // Daily target for spend card
  const dailyTarget = useMemo(
    () => calcDailyTarget(filters, yesterday, brandSpent, nbBauSpent, abmSpent),
    [filters, yesterday, brandSpent, nbBauSpent, abmSpent]
  )

  // Chart data
  const chartData = useMemo(() => dailyByDate(filtered), [filtered])

  // Label helpers
  const ydDate = yesterday ? parseDate(yesterday) : null
  const ydLabel = ydDate ? ydDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) : '—'
  const dpLabel = dayPrior  ? parseDate(dayPrior)?.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'
  const lwLabel = sameDayLW ? parseDate(sameDayLW)?.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'

  // MTD CVR, CPPSU, CPC
  const mtdCvr   = mtdM.clicks > 0 ? (mtdM.fsu + mtdM.psu) / mtdM.clicks : 0
  const mtdCppsu = mtdM.psu > 0 ? mtdM.cost / mtdM.psu : 0
  const mtdCpc   = mtdM.clicks > 0 ? mtdM.cost / mtdM.clicks : 0

  // CORE only exists for Brand; PMAX only exists for NB
  const tacticOptions = useMemo(() => {
    if (filters.region === 'US Brand') return ['BAU', 'ABM', 'COMP', 'CORE']
    if (filters.region === 'US NB')    return ['BAU', 'ABM', 'COMP', 'DSA', 'PMAX']
    return ['BAU', 'ABM', 'COMP', 'CORE', 'DSA', 'PMAX']
  }, [filters.region])

  // If region changes and current tactic no longer applies, reset it
  const tacticValue = tacticOptions.includes(filters.tactic) ? filters.tactic : 'All'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Filter bar */}
      <div className="glass-card animate-in" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <FilterRow label="Region" options={['US Brand', 'US NB']} value={filters.region} onChange={v => setFilter('region', v)} />
        <FilterRow label="Engine" options={['Google', 'Bing']} value={filters.engine} onChange={v => setFilter('engine', v)} />
        <FilterRow label="Tactic" options={tacticOptions} value={tacticValue} onChange={v => setFilter('tactic', v)} />
        <FilterRow label="Device" options={['Computers', 'Mobile phones', 'Tablets']} value={filters.device} onChange={v => setFilter('device', v)} />
      </div>

      {/* Section 1: Yesterday */}
      <div className="glass-card animate-in" style={{ padding: '18px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: '#F0F4FF' }}>{ydLabel}</span>
          <div style={{ display: 'flex', gap: 12 }}>
            <span style={{ fontSize: 11, color: 'rgba(240,244,255,0.4)' }}>vs {dpLabel}</span>
            <span style={{ fontSize: 11, color: 'rgba(240,244,255,0.4)' }}>vs {lwLabel}</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <MiniCard
            label="Clicks" value={fmtNum(ydM.clicks)} color="#8B5CF6"
            deltaDay={delta(ydM.clicks, dpM.clicks)} deltaWeek={delta(ydM.clicks, lwM.clicks)}
          />
          <SpendCard
            spend={ydM.cost} target={dailyTarget}
            deltaDay={delta(ydM.cost, dpM.cost)} deltaWeek={delta(ydM.cost, lwM.cost)}
          />
          <MiniCard
            label="FSUs" value={fmtNum(ydM.fsu)} color="#00E5D4"
            deltaDay={delta(ydM.fsu, dpM.fsu)} deltaWeek={delta(ydM.fsu, lwM.fsu)}
          />
          <MiniCard
            label="PSUs" value={fmtNum(ydM.psu)} color="#60C0FF"
            deltaDay={delta(ydM.psu, dpM.psu)} deltaWeek={delta(ydM.psu, lwM.psu)}
          />
          <MiniCard
            label="CPPSU" value={ydCppsu > 0 ? fmtDollar(ydCppsu) : '—'} color="#FFCC00" inverted
            deltaDay={delta(ydCppsu, dpCppsu)} deltaWeek={delta(ydCppsu, lwCppsu)}
          />
        </div>
      </div>

      {/* Section 2: MTD KPIs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <StatCard label="Clicks"       value={fmtNum(mtdM.clicks)}      color="#8B5CF6" />
        <StatCard label="FSUs"         value={fmtNum(mtdM.fsu)}         color="#00E5D4" sub="Email Activations" />
        <StatCard label="PSUs"         value={fmtNum(mtdM.psu)}         color="#60C0FF" sub="Paid Sign-Ups" />
        <StatCard label="Activations"  value={fmtNum(mtdM.fsu+mtdM.psu)} color="#1AB26B" sub="FSU + PSU" />
        <StatCard label="Spend"        value={fmtDollar(mtdM.cost)}     color="#F25922" />
        <StatCard label="CVR"          value={fmtPct(mtdCvr)}           color="#FFCC00" sub="Activations / Clicks" />
        <StatCard label="CPPSU"        value={mtdCppsu > 0 ? fmtDollar(mtdCppsu) : '—'} color="#F25922" sub="Cost per Paid Sign-Up" />
        <StatCard label="Avg CPC"      value={mtdCpc > 0 ? fmtDollar(mtdCpc) : '—'} color="#60C0FF" />
      </div>

      {/* Section 3: Daily trend charts */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div className="glass-card animate-in" style={{ padding: '18px 20px' }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#F0F4FF', marginBottom: 16 }}>Daily Clicks</div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="clicksGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#8B5CF6" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="2 4" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={formatAxisDate} tick={{ fontSize: 10, fill: 'rgba(240,244,255,0.35)', fontFamily: 'Sora' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={v => fmtNum(v)} tick={{ fontSize: 10, fill: 'rgba(240,244,255,0.35)', fontFamily: 'Sora' }} axisLine={false} tickLine={false} width={40} />
              <Tooltip content={<GlassTooltip formatter={v => fmtNum(v)} />} />
              <Area type="monotone" dataKey="clicks" name="Clicks" stroke="#8B5CF6" strokeWidth={2} fill="url(#clicksGrad)" dot={{ r: 3, fill: '#8B5CF6', strokeWidth: 0 }} activeDot={{ r: 5 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-card animate-in" style={{ padding: '18px 20px' }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#F0F4FF', marginBottom: 16 }}>Daily Sign-Ups (Stacked)</div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="fsuGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#1AB26B" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#1AB26B" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="psuGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#00BFB3" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#00BFB3" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="2 4" stroke="rgba(255,255,255,0.06)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={formatAxisDate} tick={{ fontSize: 10, fill: 'rgba(240,244,255,0.35)', fontFamily: 'Sora' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={v => fmtNum(v)} tick={{ fontSize: 10, fill: 'rgba(240,244,255,0.35)', fontFamily: 'Sora' }} axisLine={false} tickLine={false} width={40} />
              <Tooltip content={<GlassTooltip formatter={v => fmtNum(v)} />} />
              <Area type="monotone" dataKey="fsu" name="FSUs" stackId="1" stroke="#1AB26B" strokeWidth={2} fill="url(#fsuGrad)" dot={{ r: 3, fill: '#1AB26B', strokeWidth: 0 }} />
              <Area type="monotone" dataKey="psu" name="PSUs" stackId="1" stroke="#00BFB3" strokeWidth={2} fill="url(#psuGrad)" dot={{ r: 3, fill: '#00BFB3', strokeWidth: 0 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Section 4: Daily spend by region */}
      <div className="glass-card animate-in" style={{ padding: '18px 20px' }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#F0F4FF', marginBottom: 16 }}>Daily Spend by Region</div>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="brandBarGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FF8C42" /><stop offset="100%" stopColor="#F25922" />
              </linearGradient>
              <linearGradient id="nbBarGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1DA1F2" /><stop offset="100%" stopColor="#0077C5" />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="2 4" stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="date" tickFormatter={formatAxisDate} tick={{ fontSize: 10, fill: 'rgba(240,244,255,0.35)', fontFamily: 'Sora' }} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={v => `$${(v/1000).toFixed(0)}k`} tick={{ fontSize: 10, fill: 'rgba(240,244,255,0.35)', fontFamily: 'Sora' }} axisLine={false} tickLine={false} width={44} />
            <Tooltip content={<GlassTooltip formatter={v => fmtDollar(v)} />} />
            <Legend wrapperStyle={{ fontSize: 11, fontFamily: 'Sora', paddingTop: 10 }} />
            <Bar dataKey="brand" name="US Brand" stackId="a" fill="url(#brandBarGrad)" radius={[0, 0, 0, 0]} />
            <Bar dataKey="nb"    name="US NB"    stackId="a" fill="url(#nbBarGrad)"    radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Section 5: Budget forecast */}
      <div>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'rgba(240,244,255,0.55)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.06em', fontSize: 11 }}>
          Budget Forecast Q4 FY26
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
          <BudgetCard title="US Brand"    color="#F25922" budget={BUDGETS.brand}  spentMtd={brandSpent} yesterdayStr={yesterday} />
          <BudgetCard title="US NB BAU"   color="#1DA1F2" budget={BUDGETS.nbBau}  spentMtd={nbBauSpent} yesterdayStr={yesterday} />
          <BudgetCard title="US NB ABM"   color="#8B5CF6" budget={BUDGETS.nbAbm}  spentMtd={abmSpent}  yesterdayStr={yesterday} />
        </div>
      </div>
    </div>
  )
}
