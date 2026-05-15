import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'

const style = document.createElement('style')
style.textContent = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  html, body {
    font-family: 'Sora', sans-serif;
    background: linear-gradient(135deg, #0A0F1E 0%, #0D1629 40%, #0A1A2F 100%);
    background-attachment: fixed;
    color: #F0F4FF;
    min-height: 100vh;
    overflow-x: hidden;
  }

  #root { min-height: 100vh; }

  ::-webkit-scrollbar { width: 4px; height: 4px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: rgba(240,244,255,0.18); border-radius: 4px; }
  ::-webkit-scrollbar-thumb:hover { background: rgba(240,244,255,0.32); }

  .glass-card {
    background: rgba(255,255,255,0.04);
    backdrop-filter: blur(20px) saturate(180%);
    -webkit-backdrop-filter: blur(20px) saturate(180%);
    border: 1px solid rgba(255,255,255,0.10);
    border-radius: 16px;
  }

  .pill-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 5px 14px;
    border-radius: 20px;
    font-family: 'Sora', sans-serif;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    border: 1px solid rgba(255,255,255,0.14);
    background: rgba(255,255,255,0.05);
    color: rgba(240,244,255,0.65);
    transition: all 0.18s ease;
    white-space: nowrap;
  }
  .pill-btn:hover {
    background: rgba(255,255,255,0.09);
    color: #F0F4FF;
    border-color: rgba(255,255,255,0.24);
  }
  .pill-btn.active {
    background: linear-gradient(135deg, rgba(0,191,179,0.25), rgba(0,229,212,0.15));
    border-color: #00BFB3;
    color: #00E5D4;
    box-shadow: 0 0 12px rgba(0,191,179,0.3);
  }

  .tab-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 20px;
    border-radius: 8px;
    font-family: 'Sora', sans-serif;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    border: 1px solid transparent;
    background: transparent;
    color: rgba(240,244,255,0.45);
    transition: all 0.18s ease;
  }
  .tab-btn:hover { color: rgba(240,244,255,0.75); background: rgba(255,255,255,0.05); }
  .tab-btn.active {
    background: rgba(0,191,179,0.12);
    border-color: rgba(0,191,179,0.35);
    color: #00E5D4;
  }

  .haptic { transition: transform 0.1s ease, box-shadow 0.1s ease; }
  .haptic:active {
    transform: scale(0.93);
    box-shadow: 0 0 0 2px #00BFB3 !important;
  }

  @keyframes fadeSlideUp {
    from { opacity: 0; transform: translateY(16px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  .animate-in { animation: fadeSlideUp 0.4s ease both; }

  @keyframes pulse-dot {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.5; transform: scale(0.7); }
  }
  .live-dot {
    display: inline-block;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #1AB26B;
    animation: pulse-dot 1.8s ease-in-out infinite;
    flex-shrink: 0;
  }

  @keyframes spin { to { transform: rotate(360deg); } }
  .spinner {
    width: 40px;
    height: 40px;
    border: 3px solid rgba(0,191,179,0.2);
    border-top-color: #00BFB3;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  .recharts-tooltip-wrapper { outline: none !important; }
`
document.head.appendChild(style)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
