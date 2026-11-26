import { useCallback, useEffect, useState } from 'react'
import {
  api,
  type Course,
  type CourseNote,
  type MapAnnotation,
  type PlaySession,
  type Route,
  type Settings,
  type VrAccount,
} from './api'
import { fmtTime, fmtValue } from './format'

interface DashboardData {
  vrAccounts: VrAccount[]
  activeSessions: PlaySession[]
  recentSessions: PlaySession[]
  loungeSessions: PlaySession[]
  courses: Course[]
  routes: Route[]
  notes: CourseNote[]
  annotations: MapAnnotation[]
  settings: Settings | null
}

interface Props {
  onNavigate: (view: string) => void
}

function sessionLabel(s: PlaySession): string {
  if (s.title) return s.title
  const base = s.source === 'ranked' ? '野良VR' : 'Lounge'
  return s.format ? `${base} ${s.format}` : base
}

function statusLabel(status: string): string {
  if (status === 'active') return '進行中'
  if (status === 'completed') return '完了'
  if (status === 'cancelled') return 'キャンセル'
  return status
}

const QUICK_LINKS: ReadonlyArray<{ view: string; label: string }> = [
  { view: 'Playing', label: 'プレイ中表示' },
  { view: 'VR', label: '野良VR' },
  { view: 'Lounge', label: 'Lounge' },
  { view: 'Analytics', label: 'コース分析' },
  { view: 'Courses', label: 'コース・メモ' },
  { view: 'TA', label: 'タイムアタック' },
  { view: 'Items', label: 'アイテム表' },
  { view: 'Host', label: 'ホストガイド' },
  { view: 'Records', label: '走行記録' },
  { view: 'Settings', label: '設定・OBS' },
]

export default function DashboardView({ onNavigate }: Props) {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    Promise.all([
      api.getVrAccounts(),
      api.getActiveSessions(),
      api.getSessions({ limit: 6 }),
      api.getSessions({ source: 'lounge', limit: 5 }),
      api.getCourses(),
      api.getRoutes(),
      api.getNotes(),
      api.getMapAnnotations(),
      api.getSettings().catch((): Settings | null => null),
    ])
      .then(([vrAccounts, activeSessions, recentSessions, loungeSessions, courses, routes, notes, annotations, settings]) => {
        setData({ vrAccounts, activeSessions, recentSessions, loungeSessions, courses, routes, notes, annotations, settings })
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (loading) return <p className="placeholder">読み込み中...</p>
  if (error || !data) {
    return (
      <div className="dashboard">
        <p className="notice notice--error">{error ?? '読み込みに失敗しました'}</p>
        <div className="btn-row">
          <button type="button" className="btn" onClick={load}>再試行</button>
        </div>
      </div>
    )
  }

  const activeAccount = data.vrAccounts.find(a => a.is_active) ?? null
  const activeCourses = data.courses.filter(c => c.is_active).length
  const activeRoutes = data.routes.filter(r => r.is_active).length
  const activeNotes = data.notes.filter(n => n.is_active).length
  const annotationCount = data.annotations.length
  const activeLoungeCount = data.activeSessions.filter(s => s.source === 'lounge').length
  const latestLounge = data.loungeSessions[0] ?? null
  const latestLoungeLabel = latestLounge
    ? `${latestLounge.player_count ? `${latestLounge.player_count}人 ` : ''}${statusLabel(latestLounge.status)}`
    : '—'

  return (
    <div className="dashboard">
      <div className="page-head">
        <div className="page-head__titles">
          <h1 className="page-head__title">ダッシュボード</h1>
          <p className="page-head__sub">現在のレート状況と進行中セッションの概要</p>
        </div>
        <div className="page-head__actions">
          <button type="button" className="btn" onClick={load}>再読み込み</button>
          <button type="button" className="btn btn--primary" onClick={() => onNavigate('Playing')}>
            {data.activeSessions.length > 0 ? 'セッションを再開' : 'プレイを開始'}
          </button>
        </div>
      </div>

      {/* Hero Telemetry: Active VR + Lounge 12p/24p MMR */}
      <section className="hero-telemetry">
        <div className="hero-telemetry__primary">
          <div>
            <div className="hero-telemetry__eyebrow">アクティブ VR アカウント</div>
            {activeAccount ? (
              <>
                <div className="hero-telemetry__vr-row">
                  <span className="hero-telemetry__vr-num">{activeAccount.current_vr.toLocaleString()}</span>
                  <span className="hero-telemetry__vr-unit">VR</span>
                </div>
                <div className="hero-telemetry__account">
                  {activeAccount.display_name}（@{activeAccount.name}）
                </div>
              </>
            ) : (
              <p className="placeholder" style={{ marginTop: '0.4rem' }}>
                アクティブな VR アカウントがありません。設定画面から選択または作成してください。
              </p>
            )}
          </div>
          <div className="btn-row" style={{ marginTop: 0 }}>
            <button type="button" className="btn btn--primary btn--sm" onClick={() => onNavigate('Playing')}>
              プレイ中表示へ
            </button>
            <button type="button" className="btn btn--sm" onClick={() => onNavigate('VR')}>
              VR推移を見る
            </button>
            {!activeAccount && (
              <button type="button" className="btn btn--accent btn--sm" onClick={() => onNavigate('Settings')}>
                アカウント設定
              </button>
            )}
          </div>
        </div>

        <div className="hero-telemetry__lounge">
          <div className="hero-mmr-pair">
            <div className="hero-mmr-card hero-mmr-card--12">
              <div className="hero-mmr-card__label">Lounge 12p MMR</div>
              <div className="hero-mmr-card__value">{fmtValue(data.settings?.lounge_mmr_12p ?? null)}</div>
            </div>
            <div className="hero-mmr-card hero-mmr-card--24">
              <div className="hero-mmr-card__label">Lounge 24p MMR</div>
              <div className="hero-mmr-card__value">{fmtValue(data.settings?.lounge_mmr_24p ?? null)}</div>
            </div>
          </div>
          <div className="hero-lounge-meta">
            <span>Player: {data.settings?.lounge_player_id || '未設定'}</span>
            <span>Season {data.settings?.lounge_season ?? '—'}</span>
            <span>自動同期: {data.settings?.lounge_auto_sync ? 'ON' : 'OFF'}</span>
            <span>進行中: {activeLoungeCount}</span>
            <span>最新: {latestLoungeLabel}</span>
          </div>
          <div className="btn-row" style={{ marginTop: 0 }}>
            <button type="button" className="btn btn--accent btn--sm" onClick={() => onNavigate('Lounge')}>
              Lounge 戦績・MMR同期
            </button>
            <button type="button" className="btn btn--sm" onClick={() => onNavigate('Host')}>
              ホストガイド
            </button>
          </div>
        </div>
      </section>

      {/* Active Session Live Banner */}
      {data.activeSessions.length > 0 && (
        <section className="active-banner" aria-label="進行中のセッション">
          <div className="active-banner__info">
            <div className="active-banner__title">
              進行中のセッションが {data.activeSessions.length} 件あります
            </div>
            <div className="dashboard__session-row1">
              {data.activeSessions.map(s => (
                <span key={s.id} className={`tag tag--${s.source}`}>
                  {sessionLabel(s)}（{fmtTime(s.started_at)}）
                </span>
              ))}
            </div>
          </div>
          <button type="button" className="btn btn--primary" onClick={() => onNavigate('Playing')}>
            プレイ中表示で再開
          </button>
        </section>
      )}

      {/* Split Workspace: Recent Sessions + Library & Quick Launch */}
      <div className="dashboard__split">
        <section className="panel">
          <div className="panel__head">
            <h2 className="panel__title">最近のセッション</h2>
            <button type="button" className="btn btn--sm" onClick={() => onNavigate('Records')}>
              すべての記録を見る
            </button>
          </div>
          {data.recentSessions.length === 0 ? (
            <p className="placeholder">まだセッション履歴がありません。プレイ中表示から開始できます。</p>
          ) : (
            <ul className="dashboard__session-list">
              {data.recentSessions.map(s => (
                <li key={s.id} className="dashboard__session-item">
                  <div className="dashboard__session-row1">
                    <span className={`tag tag--${s.source}`}>
                      {s.source === 'ranked' ? '野良VR' : 'Lounge'}
                    </span>
                    <span className={`tag tag--status-${s.status}`}>{statusLabel(s.status)}</span>
                    <span className="dashboard__session-title">{sessionLabel(s)}</span>
                    <span className="dashboard__session-time">{fmtTime(s.started_at)}</span>
                  </div>
                  {(s.completed_at || s.lounge_mmr_delta != null) && (
                    <div className="dashboard__session-row2">
                      {s.completed_at && <>完了: {fmtTime(s.completed_at)}</>}
                      {s.lounge_mmr_delta != null && (
                        <>
                          {s.completed_at ? ' / ' : ''}
                          MMR変動: {s.lounge_mmr_delta >= 0 ? `+${s.lounge_mmr_delta}` : s.lounge_mmr_delta}
                        </>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <section className="panel">
            <div className="panel__head">
              <h2 className="panel__title">登録ライブラリ</h2>
              <button type="button" className="btn btn--sm" onClick={() => onNavigate('Courses')}>
                コース・メモを開く
              </button>
            </div>
            <div className="dashboard__metrics">
              <div className="dashboard__metric">
                <div className="dashboard__metric-value">{activeCourses}</div>
                <div className="dashboard__metric-label">登録コース</div>
              </div>
              <div className="dashboard__metric">
                <div className="dashboard__metric-value">{activeRoutes}</div>
                <div className="dashboard__metric-label">道中ルート</div>
              </div>
              <div className="dashboard__metric">
                <div className="dashboard__metric-value">{activeNotes}</div>
                <div className="dashboard__metric-label">攻略ノート</div>
              </div>
              <div className="dashboard__metric">
                <div className="dashboard__metric-value">{annotationCount}</div>
                <div className="dashboard__metric-label">マップ注釈</div>
              </div>
            </div>
          </section>

          <section className="panel">
            <h2 className="panel__title">クイックアクセス</h2>
            <div className="dashboard__actions">
              {QUICK_LINKS.map(item => (
                <button
                  key={item.view}
                  type="button"
                  className="btn"
                  onClick={() => onNavigate(item.view)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
