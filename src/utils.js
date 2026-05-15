// ─── Date helpers ────────────────────────────────────────────────────────────

export function parseDate(str) {
  // "M/D/YYYY" → Date at midnight local
  if (!str) return null
  const parts = str.split('/')
  if (parts.length < 3) return null
  const [m, d, y] = parts.map(Number)
  return new Date(y, m - 1, d)
}

export function formatDateLabel(str) {
  const d = parseDate(str)
  if (!d) return str
  return d.toLocaleDateString('en-US', { month: 'numeric', day: '2-digit' })
}

export function formatAxisDate(str) {
  const d = parseDate(str)
  if (!d) return str
  return `${d.getMonth() + 1}/${String(d.getDate()).padStart(2, '0')}`
}

export function formatFullDate(d) {
  if (!d) return ''
  return d.toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric',
  })
}

// Returns sorted unique date strings from data
export function uniqueDates(rows) {
  const s = new Set(rows.map(r => r.date))
  return [...s].sort((a, b) => {
    const da = parseDate(a), db = parseDate(b)
    return da - db
  })
}

export function latestDate(rows) {
  const dates = uniqueDates(rows)
  return dates[dates.length - 1] || null
}

export function dateMinusDays(dateStr, n) {
  const d = parseDate(dateStr)
  if (!d) return null
  d.setDate(d.getDate() - n)
  return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`
}

export function isoToDisplayStr(d) {
  if (!d) return ''
  return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`
}

// ─── Number formatters ────────────────────────────────────────────────────────

export function fmtNum(n) {
  if (n === undefined || n === null) return '0'
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'k'
  return String(Math.round(n))
}

export function fmtDollar(n) {
  if (n === undefined || n === null) return '$0'
  if (n >= 1_000_000) return '$' + (n / 1_000_000).toFixed(2) + 'M'
  if (n >= 1_000) return '$' + (n / 1_000).toFixed(1) + 'k'
  return '$' + n.toFixed(0)
}

export function fmtDollarFull(n) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n || 0)
}

export function fmtPct(n) {
  if (!isFinite(n)) return '—'
  return (n * 100).toFixed(1) + '%'
}

export function fmtDelta(n) {
  if (!isFinite(n) || n === 0) return '0%'
  const sign = n > 0 ? '+' : ''
  return sign + (n * 100).toFixed(1) + '%'
}

// ─── Budget / Forecast ───────────────────────────────────────────────────────

export const BUDGETS = {
  brand:  350_000,
  nbBau:  405_250,
  nbAbm:  100_000,
}

export const QUARTER_END = new Date(2026, 6, 31) // July 31 2026

// Count weekday vs weekend days from startDate (exclusive) through endDate (inclusive)
function countDayTypes(startDate, endDate) {
  let weekdays = 0, weekends = 0
  const cur = new Date(startDate)
  cur.setDate(cur.getDate() + 1)
  while (cur <= endDate) {
    const dow = cur.getDay()
    if (dow === 0 || dow === 6) weekends++
    else weekdays++
    cur.setDate(cur.getDate() + 1)
  }
  return { weekdays, weekends }
}

export function calcForecast(spentToDate, budget, yesterdayStr) {
  const yesterday = parseDate(yesterdayStr)
  if (!yesterday) return null
  const remaining = Math.max(0, budget - spentToDate)
  const { weekdays, weekends } = countDayTypes(yesterday, QUARTER_END)
  const totalEquivDays = weekdays + 0.4 * weekends
  const dailyRate = totalEquivDays > 0 ? remaining / totalEquivDays : 0

  // Tomorrow
  const tomorrow = new Date(yesterday)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const dow = tomorrow.getDay()
  const tomorrowTarget = (dow === 0 || dow === 6) ? dailyRate * 0.4 : dailyRate

  const pctUsed = budget > 0 ? spentToDate / budget : 0
  const daysLeft = weekdays + weekends

  return { remaining, dailyRate, tomorrowTarget, pctUsed, daysLeft, weekdays, weekends }
}

// ─── Aggregation helpers ─────────────────────────────────────────────────────

export function sumMetrics(rows) {
  return rows.reduce((acc, r) => {
    acc.clicks  += r.clicks
    acc.impressions += r.impressions
    acc.cost    += r.cost
    acc.fsu     += r.fsu
    acc.psu     += r.psu
    return acc
  }, { clicks: 0, impressions: 0, cost: 0, fsu: 0, psu: 0 })
}

export function filterRows(rows, filters) {
  return rows.filter(r => {
    if (filters.region  !== 'All' && r.lookup   !== filters.region)  return false
    if (filters.engine  !== 'All' && r.platform !== filters.engine)  return false
    if (filters.tactic  !== 'All' && r.tactic   !== filters.tactic)  return false
    if (filters.device  !== 'All' && r.device   !== filters.device)  return false
    return true
  })
}

// Daily grouped data — returns array of { date, clicks, cost, fsu, psu, brand, nb }
export function dailyByDate(rows) {
  const map = {}
  rows.forEach(r => {
    if (!map[r.date]) map[r.date] = { date: r.date, clicks: 0, cost: 0, fsu: 0, psu: 0, brand: 0, nb: 0 }
    map[r.date].clicks += r.clicks
    map[r.date].cost   += r.cost
    map[r.date].fsu    += r.fsu
    map[r.date].psu    += r.psu
    if (r.lookup === 'US Brand') map[r.date].brand += r.cost
    else                         map[r.date].nb    += r.cost
  })
  const dates = Object.keys(map).sort((a, b) => parseDate(a) - parseDate(b))
  return dates.map(d => map[d])
}

// ─── Spend card color ────────────────────────────────────────────────────────

export function spendDevColor(pctDev) {
  const abs = Math.abs(pctDev)
  if (abs < 0.05)  return '#16a34a'
  if (abs < 0.10)  return '#4ade80'
  if (abs < 0.15)  return '#facc15'
  if (abs < 0.20)  return '#ca8a04'
  return '#ef4444'
}

// ─── Delta arrow ────────────────────────────────────────────────────────────

export function deltaArrow(val) {
  if (val > 0) return '↑'
  if (val < 0) return '↓'
  return '→'
}

export function deltaColor(val, inverted = false) {
  if (val === 0) return 'rgba(240,244,255,0.45)'
  const isGood = inverted ? val < 0 : val > 0
  return isGood ? '#00E5D4' : '#ef4444'
}

// ─── Daily target for filtered view ─────────────────────────────────────────
// Based on active filters, sum applicable daily rates
export function calcDailyTarget(filters, yesterdayStr, spentBrand, spentNbBau, spentNbAbm) {
  const includeBrand = filters.region === 'All' || filters.region === 'US Brand'
  const includeNB    = filters.region === 'All' || filters.region === 'US NB'
  const includeAbm   = filters.tactic === 'All' || filters.tactic === 'ABM'
  const includeNonAbm = filters.tactic === 'All' || filters.tactic !== 'ABM'

  let target = 0

  if (includeBrand && includeNonAbm) {
    const fc = calcForecast(spentBrand, BUDGETS.brand, yesterdayStr)
    if (fc) target += fc.dailyRate
  }
  if (includeNB && includeNonAbm) {
    const fc = calcForecast(spentNbBau, BUDGETS.nbBau, yesterdayStr)
    if (fc) target += fc.dailyRate
  }
  if (includeAbm) {
    const fc = calcForecast(spentNbAbm, BUDGETS.nbAbm, yesterdayStr)
    if (fc) target += fc.dailyRate
  }

  return target
}
