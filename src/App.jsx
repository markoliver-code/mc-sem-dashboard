import { useRef, useState } from 'react'
import { useSheetData } from './useSheetData'
import { latestDate, parseDate } from './utils'
import CampaignTab from './CampaignTab'
import KeywordsTab from './KeywordsTab'

const BLOB_STYLES = {
  position: 'fixed', pointerEvents: 'none', zIndex: 0, borderRadius: '50%', filter: 'blur(80px)',
}

function UploadSlot({ label, icon, fileName, rowCount, lastLoaded, loading, error, onFile, onClear, accept = '.csv' }) {
  const ref = useRef(null)
  const [drag, setDrag] = useState(false)

  function handleFile(e) {
    const f = e.target.files?.[0]
    if (f) onFile(f)
    e.target.value = ''
  }

  function handleDrop(e) {
    e.preventDefault()
    setDrag(false)
    const f = e.dataTransfer.files?.[0]
    if (f) onFile(f)
  }

  const loadedTime = lastLoaded
    ? lastLoaded.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    : null

  const hasData = rowCount > 0

  return (
    <div
      className="glass-card"
      onDragOver={e => { e.preventDefault(); setDrag(true) }}
      onDragLeave={() => setDrag(false)}
      onDrop={handleDrop}
      style={{
        padding: '32px 36px', textAlign: 'center', flex: '1 1 320px',
        border: drag ? '1px solid #00BFB3' : hasData ? '1px solid rgba(0,191,179,0.25)' : '1px dashed rgba(0,191,179,0.3)',
        background: drag ? 'rgba(0,191,179,0.07)' : hasData ? 'rgba(0,191,179,0.04)' : 'rgba(255,255,255,0.04)',
        transition: 'all 0.2s',
      }}
    >
      <input ref={ref} type="file" accept={accept} style={{ display: 'none' }} onChange={handleFile} />

      <div style={{ fontSize: 36, marginBottom: 12 }}>{icon}</div>
      <div style={{ fontSize: 15, fontWeight: 600, color: '#F0F4FF', marginBottom: 6 }}>{label}</div>

      {hasData ? (
        <>
          <div style={{ fontSize: 12, color: '#00E5D4', marginBottom: 4, fontFamily: 'JetBrains Mono, monospace' }}>
            {rowCount.toLocaleString()} rows loaded
          </div>
          {fileName && (
            <div style={{ fontSize: 11, color: 'rgba(240,244,255,0.35)', marginBottom: 2 }}>
              Last: {fileName}
            </div>
          )}
          {loadedTime && (
            <div style={{ fontSize: 11, color: 'rgba(240,244,255,0.3)', marginBottom: 16 }}>
              at {loadedTime}
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button onClick={() => ref.current?.click()} className="haptic" style={{
              padding: '7px 18px', borderRadius: 8, cursor: 'pointer', fontSize: 12,
              fontFamily: 'Sora, sans-serif', fontWeight: 500,
              background: 'rgba(0,191,179,0.12)', border: '1px solid rgba(0,191,179,0.4)', color: '#00E5D4',
            }}>↑ Add more</button>
            <button onClick={onClear} className="haptic" style={{
              padding: '7px 18px', borderRadius: 8, cursor: 'pointer', fontSize: 12,
              fontFamily: 'Sora, sans-serif', fontWeight: 500,
              background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(240,244,255,0.45)',
            }}>✕ Clear</button>
          </div>
        </>
      ) : (
        <>
          <div style={{ fontSize: 12, color: 'rgba(240,244,255,0.4)', marginBottom: 20, lineHeight: 1.6 }}>
            Drop a .csv here or click to browse.<br />
            Each upload appends to existing data.
          </div>
          <button onClick={() => ref.current?.click()} className="haptic" style={{
            padding: '9px 22px', borderRadius: 8, cursor: 'pointer', fontSize: 13,
            fontFamily: 'Sora, sans-serif', fontWeight: 600,
            background: 'linear-gradient(135deg, rgba(0,191,179,0.2), rgba(0,229,212,0.1))',
            border: '1px solid rgba(0,191,179,0.4)', color: '#00E5D4',
          }}>↑ Choose CSV</button>
        </>
      )}

      {loading && (
        <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <div className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} />
          <span style={{ fontSize: 12, color: 'rgba(240,244,255,0.45)' }}>Parsing…</span>
        </div>
      )}
      {error && (
        <div style={{ marginTop: 12, fontSize: 11, color: '#ef4444', lineHeight: 1.5 }}>{error}</div>
      )}
    </div>
  )
}

export default function App() {
  const {
    campaignRows, keywordRows,
    campaignLoading, keywordLoading,
    campaignError, keywordError,
    campaignLastLoaded, keywordLastLoaded,
    campaignFileName, keywordFileName,
    loadCampaignFile, loadKeywordFile,
    clearCampaignData, clearKeywordData,
  } = useSheetData()

  const [activeTab, setActiveTab] = useState('campaign')

  const yesterday = latestDate(campaignRows)
  const yesterdayDate = yesterday ? parseDate(yesterday) : null
  const latestLabel = yesterdayDate
    ? yesterdayDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    : '—'

  const hasCampaign = campaignRows.length > 0
  const hasKeywords = keywordRows.length > 0
  const hasAny = hasCampaign || hasKeywords

  return (
    <div style={{ position: 'relative', minHeight: '100vh' }}>
      {/* Ambient blobs */}
      <div style={{ ...BLOB_STYLES, top: -120, left: -120, width: 600, height: 600, background: 'radial-gradient(circle, rgba(0,119,197,0.18) 0%, transparent 70%)' }} />
      <div style={{ ...BLOB_STYLES, top: -80, right: -100, width: 500, height: 500, background: 'radial-gradient(circle, rgba(0,191,179,0.14) 0%, transparent 70%)' }} />
      <div style={{ ...BLOB_STYLES, bottom: -100, left: '40%', width: 400, height: 400, background: 'radial-gradient(circle, rgba(242,89,34,0.12) 0%, transparent 70%)' }} />

      {/* Sticky Header */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: 'rgba(10,15,30,0.82)',
        backdropFilter: 'blur(24px) saturate(180%)',
        WebkitBackdropFilter: 'blur(24px) saturate(180%)',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        padding: '0 24px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        height: 64, gap: 16,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8, flexShrink: 0,
            background: 'linear-gradient(135deg, #0077C5, #00E5D4)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 700, fontSize: 15, color: '#fff',
          }}>M</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
            <span style={{ fontWeight: 600, fontSize: 15, color: '#F0F4FF' }}>Mailchimp</span>
            <span style={{ fontWeight: 700, fontSize: 15, color: '#00E5D4' }}>SEM</span>
          </div>
          {hasCampaign && <div className="live-dot" />}
          <span style={{ fontSize: 12, color: 'rgba(240,244,255,0.45)' }}>
            Q4 FY26{hasCampaign ? ` · Latest: ${latestLabel}` : ' · No data loaded'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          {hasAny && (
            <div style={{ display: 'flex', gap: 4, padding: '3px 4px', background: 'rgba(255,255,255,0.05)', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)' }}>
              <button className={`tab-btn${activeTab === 'campaign' ? ' active' : ''}`} onClick={() => setActiveTab('campaign')}>
                📊 Campaign {hasCampaign && <span style={{ fontSize: 10, opacity: 0.6 }}>({campaignRows.length.toLocaleString()})</span>}
              </button>
              <button className={`tab-btn${activeTab === 'keywords' ? ' active' : ''}`} onClick={() => setActiveTab('keywords')}>
                🔑 Keywords {hasKeywords && <span style={{ fontSize: 10, opacity: 0.6 }}>({keywordRows.length.toLocaleString()})</span>}
              </button>
            </div>
          )}
          <button
            onClick={() => setActiveTab('upload')}
            className="haptic"
            style={{
              padding: '6px 16px', borderRadius: 8, cursor: 'pointer',
              border: '1px solid rgba(0,191,179,0.5)', background: activeTab === 'upload' ? 'rgba(0,191,179,0.12)' : 'transparent',
              color: '#00E5D4', fontSize: 13, fontFamily: 'Sora, sans-serif', fontWeight: 500,
              display: 'flex', alignItems: 'center', gap: 6,
            }}
          >
            ↑ Upload Data
          </button>
        </div>
      </header>

      <main style={{ position: 'relative', zIndex: 1, padding: '24px 24px 48px' }}>

        {/* Upload panel — always accessible via button, also shown as default when no data */}
        {(activeTab === 'upload' || !hasAny) && (
          <div className="animate-in">
            <div style={{ maxWidth: 800, margin: '0 auto' }}>
              <div style={{ textAlign: 'center', marginBottom: 32 }}>
                <h2 style={{ fontSize: 22, fontWeight: 700, color: '#F0F4FF', marginBottom: 8 }}>Upload SA360 Data</h2>
                <p style={{ fontSize: 13, color: 'rgba(240,244,255,0.45)', lineHeight: 1.7 }}>
                  Upload each morning. New rows are appended — duplicates are skipped automatically.<br />
                  Data persists in your browser across sessions.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                <UploadSlot
                  label="Campaign Data"
                  icon="📊"
                  fileName={campaignFileName}
                  rowCount={campaignRows.length}
                  lastLoaded={campaignLastLoaded}
                  loading={campaignLoading}
                  error={campaignError}
                  onFile={loadCampaignFile}
                  onClear={clearCampaignData}
                />
                <UploadSlot
                  label="Keyword Data"
                  icon="🔑"
                  fileName={keywordFileName}
                  rowCount={keywordRows.length}
                  lastLoaded={keywordLastLoaded}
                  loading={keywordLoading}
                  error={keywordError}
                  onFile={loadKeywordFile}
                  onClear={clearKeywordData}
                />
              </div>

              {hasAny && (
                <div style={{ textAlign: 'center', marginTop: 28 }}>
                  <button
                    onClick={() => setActiveTab(hasCampaign ? 'campaign' : 'keywords')}
                    className="haptic"
                    style={{
                      padding: '11px 32px', borderRadius: 10, cursor: 'pointer',
                      background: 'linear-gradient(135deg, #00BFB3, #00E5D4)',
                      border: 'none', color: '#0A0F1E', fontSize: 14,
                      fontFamily: 'Sora, sans-serif', fontWeight: 700,
                    }}
                  >
                    View Dashboard →
                  </button>
                </div>
              )}

              <div className="glass-card" style={{ marginTop: 28, padding: '16px 20px' }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'rgba(240,244,255,0.5)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Expected CSV formats</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <div>
                    <div style={{ fontSize: 11, color: '#00E5D4', marginBottom: 6, fontWeight: 600 }}>Campaign CSV (SA360 export)</div>
                    <div style={{ fontSize: 11, color: 'rgba(240,244,255,0.4)', lineHeight: 1.8, fontFamily: 'JetBrains Mono, monospace' }}>
                      Col 0: Day<br />
                      Col 1: Device<br />
                      Col 4: Campaign<br />
                      Col 8: Clicks · Col 11: Cost<br />
                      Col 15: FSU · Col 16: PSU<br />
                      Col 29: Lookup · Col 30: Platform<br />
                      Col 31: Tactic
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: '#00E5D4', marginBottom: 6, fontWeight: 600 }}>Keyword CSV (SA360 search keyword report)</div>
                    <div style={{ fontSize: 11, color: 'rgba(240,244,255,0.4)', lineHeight: 1.8, fontFamily: 'JetBrains Mono, monospace' }}>
                      Col 0: Day<br />
                      Col 3: Keyword<br />
                      Col 5: Campaign (auto-parses Platform/Region/Tactic)<br />
                      Col 9: Clicks · Col 12: Cost<br />
                      Col 16: FSU · Col 17: PSU<br />
                      Tab-separated · UTF-16 supported
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'campaign' && hasCampaign && (
          <CampaignTab rows={campaignRows} yesterday={yesterday} />
        )}

        {activeTab === 'campaign' && !hasCampaign && hasAny && (
          <div style={{ textAlign: 'center', padding: '80px 0', color: 'rgba(240,244,255,0.4)', fontSize: 14 }}>
            No campaign data loaded yet. <button onClick={() => setActiveTab('upload')} style={{ background: 'none', border: 'none', color: '#00E5D4', cursor: 'pointer', fontSize: 14, textDecoration: 'underline' }}>Upload a campaign CSV</button>
          </div>
        )}

        {activeTab === 'keywords' && (
          <KeywordsTab rows={keywordRows} />
        )}
      </main>
    </div>
  )
}
