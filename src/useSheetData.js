import { useState, useCallback } from 'react'

// ─── Shared helpers ───────────────────────────────────────────────────────────

function parseNum(v) {
  if (v === undefined || v === null || v === '') return 0
  const s = String(v).replace(/[",\s]/g, '')
  if (s === '--' || s === '-') return 0
  return parseFloat(s) || 0
}

// Derive platform / region / tactic from SA360 campaign name string
// e.g. DEPT_BAU_GOOGLE_SEARCH_USA_EN_NB_ACQUIRE_...
function parseCampaignMeta(campaignName) {
  const c = (campaignName || '').toUpperCase()

  // Platform
  let platform = 'Google'
  if (c.includes('_BING_') || c.includes('BING_')) platform = 'Bing'

  // Region / Lookup
  let lookup = 'US NB'
  if (c.includes('_BRAND_') || c.includes('_BR_')) lookup = 'US Brand'
  else if (c.includes('_NB_')) lookup = 'US NB'

  // Tactic — order matters: most specific checks first
  let tactic = 'BAU'
  if (campaignName.includes('_ABM_')) {
    tactic = 'ABM'
  } else if (c.includes('PMAX') || c.includes('_OMNI_') || c.includes('PERFORMANCE_MAX') || c.includes('PMAX-SHOPPING')) {
    // PMAX campaigns often use _OMNI_ or PMAX-SHOPPING in the name
    tactic = 'PMAX'
  } else if (c.includes('_COMP_') || c.includes('COMPETITOR')) {
    tactic = 'COMP'
  } else if (c.includes('_CORE_')) {
    // CORE only applies to Brand — NB campaigns with _CORE_ are misnamed; treat as BAU
    tactic = lookup === 'US Brand' ? 'CORE' : 'BAU'
  } else if (c.includes('_DSA_')) {
    tactic = 'DSA'
  }

  return { platform, lookup, tactic }
}

// ─── Campaign CSV parser ──────────────────────────────────────────────────────

// Normalize date to M/D/YYYY for consistency (handles both YYYY-MM-DD and M/D/YYYY)
function normalizeDate(raw) {
  const s = raw.trim()
  if (!s) return ''
  // YYYY-MM-DD → M/D/YYYY
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (iso) return `${parseInt(iso[2])}/${parseInt(iso[3])}/${iso[1]}`
  return s
}

function parseCampaignRow(cols) {
  const campaign = (cols[4] || '').trim()

  // Try to read explicit lookup/platform/tactic columns (old tracker format col 29/30/31)
  const rawLookup   = (cols[29] || '').trim()
  const rawPlatform = (cols[30] || '').trim()
  const rawTactic   = (cols[31] || '').trim()

  // If those columns are empty, derive from campaign name
  const derived = parseCampaignMeta(campaign)
  const lookup   = rawLookup   || derived.lookup
  const platform = rawPlatform || derived.platform
  // Always re-derive tactic from campaign name — it's more reliable than col 31
  const tactic = derived.tactic

  return {
    date:        normalizeDate(cols[0] || ''),
    device:      (cols[1]  || '').trim(),
    campaign,
    clicks:      parseNum(cols[8]),
    impressions: parseNum(cols[9]),
    cost:        parseNum(cols[11]),
    fsu:         parseNum(cols[15]),
    psu:         parseNum(cols[16]),
    lookup,
    platform,
    tactic,
  }
}

function isValidCampaignRow(row) {
  if (!row.date || !row.date.includes('/')) return false
  if (!['US Brand', 'US NB'].includes(row.lookup)) return false
  if (!['Google', 'Bing'].includes(row.platform)) return false
  return true
}

// ─── Keyword CSV parser (SA360 search keyword report) ────────────────────────
// Tab-separated, UTF-16LE with BOM, columns:
// 0=Day  1=PostStatus  2=KwStatus  3=Keyword  4=MatchType
// 5=Campaign  6=AdGroup  7=Status  8=StatusReasons
// 9=Clicks  10=Impr  11=CurrencyCode  12=Cost  13=CTR  14=AvgCPC
// 15=CampaignType  16=FSU  17=PSU  ...

function parseKeywordRow(cols) {
  const campaignName = (cols[5] || '').trim()
  const { platform, lookup, tactic } = parseCampaignMeta(campaignName)

  // Date: YYYY-MM-DD → keep as-is for sorting; also store M/D/YYYY for display parity
  const rawDate = (cols[0] || '').trim()

  return {
    date:     rawDate,
    keyword:  (cols[3] || '').trim().replace(/^\[|\]$/g, ''), // strip bracket match type chars
    campaign: campaignName,
    platform,
    region:   lookup,
    tactic,
    clicks:   parseNum(cols[9]),
    spend:    parseNum(cols[12]),
    fsu:      parseNum(cols[16]),
    psu:      parseNum(cols[17]),
  }
}

function isValidKeywordRow(row) {
  if (!row.keyword || row.keyword === '--') return false
  if (!row.date) return false
  return true
}

// ─── File encoding / delimiter detection ─────────────────────────────────────

function decodeFile(buffer) {
  // Detect UTF-16 LE BOM (FF FE)
  const bytes = new Uint8Array(buffer)
  if (bytes[0] === 0xFF && bytes[1] === 0xFE) {
    return new TextDecoder('utf-16le').decode(buffer)
  }
  // Detect UTF-16 BE BOM (FE FF)
  if (bytes[0] === 0xFE && bytes[1] === 0xFF) {
    return new TextDecoder('utf-16be').decode(buffer)
  }
  // UTF-8 (with or without BOM)
  return new TextDecoder('utf-8').decode(buffer)
}

function detectDelimiter(firstLine) {
  const tabs   = (firstLine.match(/\t/g) || []).length
  const commas = (firstLine.match(/,/g)  || []).length
  return tabs >= commas ? '\t' : ','
}

function parseDelimited(text, delimiter) {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  if (delimiter === '\t') {
    return lines.map(l => l.split('\t').map(c => c.trim()))
  }
  // CSV with quote handling
  return lines.map(line => {
    const cols = []
    let cur = '', inQuote = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (ch === '"') {
        if (inQuote && line[i + 1] === '"') { cur += '"'; i++ }
        else inQuote = !inQuote
      } else if (ch === ',' && !inQuote) {
        cols.push(cur); cur = ''
      } else {
        cur += ch
      }
    }
    cols.push(cur)
    return cols
  })
}

// ─── localStorage ─────────────────────────────────────────────────────────────

const LS_CAMPAIGN = 'sem_campaign_rows_v2'
const LS_KEYWORDS = 'sem_keyword_rows_v2'

function loadFromStorage(key) {
  try { return JSON.parse(localStorage.getItem(key) || '[]') } catch { return [] }
}
function saveToStorage(key, data) {
  try { localStorage.setItem(key, JSON.stringify(data)) } catch {}
}

function dedupeRows(existing, incoming, keyFn) {
  const seen = new Set(existing.map(keyFn))
  return [...existing, ...incoming.filter(r => !seen.has(keyFn(r)))]
}

const campaignKey = r => `${r.date}|${r.device}|${r.campaign}|${r.platform}`
const keywordKey  = r => `${r.date}|${r.keyword}|${r.campaign}|${r.platform}`

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useSheetData() {
  const [campaignRows, setCampaignRows] = useState(() => loadFromStorage(LS_CAMPAIGN))
  const [keywordRows,  setKeywordRows]  = useState(() => loadFromStorage(LS_KEYWORDS))

  const [campaignLoading, setCampaignLoading] = useState(false)
  const [keywordLoading,  setKeywordLoading]  = useState(false)
  const [campaignError,   setCampaignError]   = useState(null)
  const [keywordError,    setKeywordError]    = useState(null)
  const [campaignLastLoaded, setCampaignLastLoaded] = useState(null)
  const [keywordLastLoaded,  setKeywordLastLoaded]  = useState(null)
  const [campaignFileName,   setCampaignFileName]   = useState(null)
  const [keywordFileName,    setKeywordFileName]    = useState(null)

  const loadCampaignFile = useCallback((file) => {
    if (!file) return
    setCampaignLoading(true); setCampaignError(null)
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const text = decodeFile(e.target.result)
        const delimiter = detectDelimiter(text.split('\n')[0] || '')
        const allRows = parseDelimited(text, delimiter)

        let headerIdx = -1
        for (let i = 0; i < allRows.length; i++) {
          if ((allRows[i][0] || '').trim() === 'Day' && (allRows[i][4] || '').trim() === 'Campaign') {
            headerIdx = i; break
          }
        }
        if (headerIdx === -1) throw new Error('Could not find header row — column 0 must be "Day" and column 4 must be "Campaign".')

        const parsed = allRows.slice(headerIdx + 1).map(parseCampaignRow).filter(isValidCampaignRow)
        if (parsed.length === 0) throw new Error('No valid campaign rows found. Check file has US Brand / US NB rows.')

        setCampaignRows(prev => {
          const merged = dedupeRows(prev, parsed, campaignKey)
          saveToStorage(LS_CAMPAIGN, merged)
          return merged
        })
        setCampaignLastLoaded(new Date()); setCampaignFileName(file.name)
      } catch (err) {
        setCampaignError(err.message || 'Unknown parse error')
      } finally { setCampaignLoading(false) }
    }
    reader.onerror = () => { setCampaignError('Could not read the file.'); setCampaignLoading(false) }
    reader.readAsArrayBuffer(file)
  }, [])

  const loadKeywordFile = useCallback((file) => {
    if (!file) return
    setKeywordLoading(true); setKeywordError(null)
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const text = decodeFile(e.target.result)
        const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
        const delimiter = detectDelimiter(lines[0] || '')
        const allRows = parseDelimited(text, delimiter)

        // Find header: col0 contains "Day" or "Date", col3 contains "Keyword"
        let headerIdx = -1
        for (let i = 0; i < allRows.length; i++) {
          const c0 = (allRows[i][0] || '').trim().toLowerCase()
          const c3 = (allRows[i][3] || '').trim().toLowerCase()
          if ((c0 === 'day' || c0 === 'date') && c3 === 'keyword') {
            headerIdx = i; break
          }
        }
        if (headerIdx === -1) throw new Error('Could not find header row — expected "Day" in column 0 and "Keyword" in column 3.')

        const parsed = allRows.slice(headerIdx + 1).map(parseKeywordRow).filter(isValidKeywordRow)
        if (parsed.length === 0) throw new Error('No valid keyword rows found after the header.')

        setKeywordRows(prev => {
          const merged = dedupeRows(prev, parsed, keywordKey)
          saveToStorage(LS_KEYWORDS, merged)
          return merged
        })
        setKeywordLastLoaded(new Date()); setKeywordFileName(file.name)
      } catch (err) {
        setKeywordError(err.message || 'Unknown parse error')
      } finally { setKeywordLoading(false) }
    }
    reader.onerror = () => { setKeywordError('Could not read the file.'); setKeywordLoading(false) }
    reader.readAsArrayBuffer(file)
  }, [])

  const clearCampaignData = useCallback(() => {
    setCampaignRows([]); localStorage.removeItem(LS_CAMPAIGN)
    setCampaignLastLoaded(null); setCampaignFileName(null)
  }, [])

  const clearKeywordData = useCallback(() => {
    setKeywordRows([]); localStorage.removeItem(LS_KEYWORDS)
    setKeywordLastLoaded(null); setKeywordFileName(null)
  }, [])

  return {
    campaignRows, keywordRows,
    campaignLoading, keywordLoading,
    campaignError, keywordError,
    campaignLastLoaded, keywordLastLoaded,
    campaignFileName, keywordFileName,
    loadCampaignFile, loadKeywordFile,
    clearCampaignData, clearKeywordData,
  }
}
