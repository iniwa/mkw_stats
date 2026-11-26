import { useEffect, useState, type ReactNode } from 'react'
import './App.css'
import AnalyticsView from './AnalyticsView'
import DashboardView from './DashboardView'
import ItemTablesView from './ItemTablesView'
import LoungeHostGuideView from './LoungeHostGuideView'
import LoungeView from './LoungeView'
import NotesView from './NotesView'
import PlayingView from './PlayingView'
import RateOverlayView, { normalizeOverlayPollMs, type OverlayMode } from './RateOverlayView'
import RecordsView from './RecordsView'
import SettingsView from './SettingsView'
import StyleguideView from './StyleguideView'
import TimeAttackView from './TimeAttackView'
import VrView from './VrView'
import { api } from './api'

type NavId =
  | 'Dashboard'
  | 'Playing'
  | 'VR'
  | 'Lounge'
  | 'Host'
  | 'Analytics'
  | 'Items'
  | 'Courses'
  | 'TA'
  | 'Records'
  | 'Settings'

interface NavItemDef {
  id: NavId
  label: string
  shortLabel: string
  icon: ReactNode
}

interface NavGroupDef {
  label: string
  items: NavItemDef[]
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

const ICONS: Record<NavId, ReactNode> = {
  Dashboard: (
    <Icon>
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </Icon>
  ),
  Playing: (
    <Icon>
      <polygon points="6 4 20 12 6 20 6 4" />
    </Icon>
  ),
  VR: (
    <Icon>
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </Icon>
  ),
  Lounge: (
    <Icon>
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </Icon>
  ),
  Analytics: (
    <Icon>
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </Icon>
  ),
  Records: (
    <Icon>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="8" y1="13" x2="16" y2="13" />
      <line x1="8" y1="17" x2="13" y2="17" />
    </Icon>
  ),
  Courses: (
    <Icon>
      <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
      <line x1="9" y1="3" x2="9" y2="18" />
      <line x1="15" y1="6" x2="15" y2="21" />
    </Icon>
  ),
  TA: (
    <Icon>
      <circle cx="12" cy="13" r="8" />
      <polyline points="12 9 12 13 15 15" />
      <line x1="9" y1="2" x2="15" y2="2" />
    </Icon>
  ),
  Items: (
    <Icon>
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </Icon>
  ),
  Host: (
    <Icon>
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </Icon>
  ),
  Settings: (
    <Icon>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </Icon>
  ),
}

// スタイルガイドは ?view=styleguide で確認可能（NAV からは非表示）。
const NAV_GROUPS: NavGroupDef[] = [
  {
    label: 'ホーム',
    items: [
      { id: 'Dashboard', label: 'ダッシュボード', shortLabel: 'ホーム', icon: ICONS.Dashboard },
    ],
  },
  {
    label: '戦績・分析',
    items: [
      { id: 'VR', label: '野良VR', shortLabel: 'VR', icon: ICONS.VR },
      { id: 'Lounge', label: 'Lounge', shortLabel: 'Lounge', icon: ICONS.Lounge },
      { id: 'Analytics', label: 'コース分析', shortLabel: '分析', icon: ICONS.Analytics },
      { id: 'Records', label: '走行記録', shortLabel: '記録', icon: ICONS.Records },
    ],
  },
  {
    label: '攻略・準備',
    items: [
      { id: 'Courses', label: 'コース・メモ', shortLabel: 'コース', icon: ICONS.Courses },
      { id: 'TA', label: 'タイムアタック', shortLabel: 'TA', icon: ICONS.TA },
      { id: 'Items', label: 'アイテム表', shortLabel: 'アイテム', icon: ICONS.Items },
      { id: 'Host', label: 'ホストガイド', shortLabel: 'Host', icon: ICONS.Host },
    ],
  },
  {
    label: 'システム',
    items: [
      { id: 'Settings', label: '設定・OBS', shortLabel: '設定', icon: ICONS.Settings },
    ],
  },
]

const MOBILE_TABS: NavItemDef[] = [
  { id: 'Dashboard', label: 'ダッシュボード', shortLabel: 'ホーム', icon: ICONS.Dashboard },
  { id: 'Playing', label: 'プレイ中', shortLabel: 'プレイ', icon: ICONS.Playing },
  { id: 'Lounge', label: 'Lounge', shortLabel: 'Lounge', icon: ICONS.Lounge },
  { id: 'Courses', label: 'コース・メモ', shortLabel: 'コース', icon: ICONS.Courses },
  { id: 'Records', label: '走行記録', shortLabel: '記録', icon: ICONS.Records },
]

const VIEW_TITLES: Record<NavId, string> = {
  Dashboard: 'ダッシュボード',
  Playing: 'プレイ中表示',
  VR: '野良VR',
  Lounge: 'Lounge',
  Analytics: 'コース分析',
  Records: '走行記録',
  Courses: 'コース・メモ',
  TA: 'タイムアタック',
  Items: 'アイテム表',
  Host: 'ホストガイド',
  Settings: '設定・OBS',
}

type ReadinessState = 'checking' | 'ready' | 'database-error' | 'error'

const _qp = new URLSearchParams(window.location.search)
const _isOverlay = _qp.get('view') === 'overlay'
const _isStyleguide = _qp.get('view') === 'styleguide'
const _rawMode = _qp.get('mode')
const _overlayMode: OverlayMode = (_rawMode === 'vr' || _rawMode === 'mmr' || _rawMode === 'auto' || _rawMode === 'mmr12' || _rawMode === 'mmr24') ? _rawMode : 'vr'
const _compact = _qp.get('compact') === '1'
const _solidBg = _qp.get('bg') === 'solid'
const _overlayPollMs = normalizeOverlayPollMs(_qp.get('pollMs') ?? _qp.get('poll'))

function readinessLabel(state: ReadinessState): string {
  if (state === 'checking') return 'Backend を確認中…'
  if (state === 'ready') return 'Backend・DB 正常'
  if (state === 'database-error') return 'DB を利用できません'
  return 'Backend に接続できません'
}

export default function App() {
  const [active, setActive] = useState<NavId>('Dashboard')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [readiness, setReadiness] = useState<ReadinessState>('checking')
  const [checking, setChecking] = useState(false)
  const [readinessCheck, setReadinessCheck] = useState(0)

  useEffect(() => {
    if (_isOverlay || _isStyleguide) return

    let mounted = true
    let inFlight = false
    let requestId = 0
    let controller: AbortController | null = null
    let timeout: number | null = null

    const checkReadiness = () => {
      if (inFlight) return
      inFlight = true
      const currentRequest = ++requestId
      const requestController = new AbortController()
      controller = requestController
      timeout = window.setTimeout(() => requestController.abort(), 5000)
      if (mounted) {
        setChecking(true)
        setReadiness('checking')
      }

      api.getReadiness(requestController.signal)
        .then(status => {
          if (mounted && currentRequest === requestId) setReadiness(status)
        })
        .catch(() => {
          if (!mounted || currentRequest !== requestId) return
          setReadiness('error')
        })
        .finally(() => {
          if (timeout !== null) {
            window.clearTimeout(timeout)
            timeout = null
          }
          if (currentRequest === requestId) {
            inFlight = false
            controller = null
            if (mounted) setChecking(false)
          }
        })
    }

    checkReadiness()
    const interval = window.setInterval(checkReadiness, 30_000)
    return () => {
      mounted = false
      requestId += 1
      window.clearInterval(interval)
      if (timeout !== null) {
        window.clearTimeout(timeout)
        timeout = null
      }
      controller?.abort()
    }
  }, [readinessCheck])

  const navigate = (view: string) => {
    if (view in VIEW_TITLES) {
      setActive(view as NavId)
      setDrawerOpen(false)
    }
  }

  if (_isOverlay) {
    return <RateOverlayView initialMode={_overlayMode} compact={_compact} solidBg={_solidBg} pollMs={_overlayPollMs} />
  }

  if (_isStyleguide) {
    return <StyleguideView />
  }

  return (
    <div className="shell">
      {drawerOpen && (
        <div
          className="drawer-backdrop"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`rail${drawerOpen ? ' rail--open' : ''}`} aria-label="メインナビゲーション">
        <div className="rail__brand">
          <div className="rail__logo" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
              <line x1="4" y1="22" x2="4" y2="15" />
            </svg>
          </div>
          <div className="rail__brand-text">
            <span className="rail__title">MKWorld Stats</span>
            <span className="rail__subtitle">Race Control</span>
          </div>
        </div>

        <div className="rail__cta-wrap">
          <button
            type="button"
            className={`rail__play-btn${active === 'Playing' ? ' rail__play-btn--active' : ''}`}
            onClick={() => navigate('Playing')}
            aria-current={active === 'Playing' ? 'page' : undefined}
          >
            {ICONS.Playing}
            <span>プレイ中表示</span>
          </button>
        </div>

        <nav className="rail__nav">
          {NAV_GROUPS.map(group => (
            <div key={group.label} className="rail__group">
              <div className="rail__group-label">{group.label}</div>
              {group.items.map(item => {
                const isActive = active === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`rail__item${isActive ? ' rail__item--active' : ''}`}
                    onClick={() => navigate(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <span className="rail__item-icon">{item.icon}</span>
                    <span className="rail__item-label">{item.label}</span>
                  </button>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="rail__footer">
          <div className={`status-pill status-pill--${readiness}`} title={readinessLabel(readiness)}>
            <span className="status-pill__dot" aria-hidden="true" />
            <span className="status-pill__text">{readinessLabel(readiness)}</span>
            <button
              className="health__retry"
              type="button"
              onClick={() => setReadinessCheck(check => check + 1)}
              disabled={checking}
              title="状態を再確認"
            >
              再確認
            </button>
          </div>
        </div>
      </aside>

      <div className="workspace">
        <header className="mobile-bar">
          <div className="mobile-bar__left">
            <button
              type="button"
              className="mobile-bar__menu"
              onClick={() => setDrawerOpen(open => !open)}
              aria-label="メニューを開く"
              aria-expanded={drawerOpen}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <span className="mobile-bar__title">{VIEW_TITLES[active]}</span>
          </div>
          <div className="mobile-bar__right">
            <span className={`status-pill status-pill--${readiness}`} title={readinessLabel(readiness)}>
              <span className="status-pill__dot" aria-hidden="true" />
            </span>
            <button
              className="health__retry"
              type="button"
              onClick={() => setReadinessCheck(check => check + 1)}
              disabled={checking}
            >
              再確認
            </button>
          </div>
        </header>

        <main className="main">
          {active === 'Dashboard' ? (
            <DashboardView onNavigate={navigate} />
          ) : active === 'Playing' ? (
            <PlayingView />
          ) : active === 'Records' ? (
            <RecordsView />
          ) : active === 'VR' ? (
            <VrView />
          ) : active === 'Analytics' ? (
            <AnalyticsView />
          ) : active === 'Lounge' ? (
            <LoungeView />
          ) : active === 'Settings' ? (
            <SettingsView />
          ) : active === 'Host' ? (
            <LoungeHostGuideView />
          ) : active === 'Items' ? (
            <ItemTablesView />
          ) : active === 'Courses' ? (
            <NotesView />
          ) : active === 'TA' ? (
            <TimeAttackView />
          ) : null}
        </main>

        <nav className="mobile-tabs" aria-label="クイックナビゲーション">
          {MOBILE_TABS.map(tab => {
            const isActive = active === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                className={`mobile-tab${isActive ? ' mobile-tab--active' : ''}${tab.id === 'Playing' ? ' mobile-tab--play' : ''}`}
                onClick={() => navigate(tab.id)}
                aria-current={isActive ? 'page' : undefined}
              >
                {tab.icon}
                <span>{tab.shortLabel}</span>
              </button>
            )
          })}
        </nav>
      </div>
    </div>
  )
}
