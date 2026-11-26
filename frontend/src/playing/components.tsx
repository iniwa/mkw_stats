import { useEffect, useMemo, useState } from 'react'
import {
  ApiError,
  WARNING_LABELS,
  api,
  type CompleteLoungeBody,
  type CompleteRankedBody,
  type Course,
  type CourseNote,
  type CourseNoteCreateBody,
  type MapAnnotation,
  type MapPoint,
  type PlaySession,
  type RaceRecord,
  type ResolveResult,
  type Route,
  type SourceType,
  type VrAccount,
} from '../api'
import AnnotationEditor from '../AnnotationEditor'
import { RouteDetail } from '../RouteDetail'
import { TargetImage } from '../TargetImage'
import { TargetAssist } from '../TargetAssist'
import { WorldMapPicker } from '../WorldMapPicker'
import {
  ITEM_TABLE_PHASES,
  ITEM_TABLE_SOURCE,
  ITEM_TABLE_SOURCE_REVISION,
  ITEM_TABLE_VERSION,
  type ItemTablePhase,
} from '../itemTables'

const LOUNGE_FORMATS = ['FFA', '2v2', '3v3', '4v4', '6v6']

const LOUNGE_SCORE_TABLE_24P: Readonly<Record<number, number>> = {
  1: 15, 2: 12, 3: 10, 4: 9, 5: 9, 6: 8, 7: 8, 8: 7, 9: 7, 10: 6,
  11: 6, 12: 6, 13: 5, 14: 5, 15: 5, 16: 4, 17: 4, 18: 4, 19: 3, 20: 3,
  21: 3, 22: 2, 23: 2, 24: 1,
}

const LOUNGE_SCORE_TABLE_12P: Readonly<Record<number, number>> = {
  1: 15, 2: 12, 3: 10, 4: 9, 5: 8, 6: 7, 7: 6, 8: 5, 9: 4, 10: 3,
  11: 2, 12: 1,
}

function loungeScoreTable(playerCount: number | null | undefined): Readonly<Record<number, number>> {
  return (playerCount ?? 24) <= 12 ? LOUNGE_SCORE_TABLE_12P : LOUNGE_SCORE_TABLE_24P
}

function loungeParPerRace(playerCount: number | null | undefined): number {
  const table = loungeScoreTable(playerCount)
  const sum = Object.values(table).reduce((a, b) => a + b, 0)
  const size = playerCount ?? Object.keys(table).length
  return size > 0 ? sum / size : 0
}

function courseName(course: Course | undefined): string {
  if (!course) return '不明なコース'
  return course.name_ja || course.name_en || course.id
}

function routeName(route: Route | undefined, courses: Map<string, Course>): string {
  if (!route) return '不明な道中コース'
  if (route.name_ja) return route.name_ja
  const from = courses.get(route.from_course_id)
  const to = courses.get(route.to_course_id)
  return `${courseName(from)} → ${courseName(to)}`
}
export function StepIndicator({ step }: { step: 1 | 2 | 3 }) {
  const labels: Record<1 | 2 | 3, string> = {
    1: 'コース選択',
    2: '確認・アシスト',
    3: '結果入力',
  }
  return (
    <div className="step-indicator" role="list" aria-label="レース記録ステップ">
      {([1, 2, 3] as const).map(n => (
        <div
          key={n}
          role="listitem"
          aria-current={step === n ? 'step' : undefined}
          className={`step-indicator__step${step === n ? ' step-indicator__step--active' : step > n ? ' step-indicator__step--done' : ''}`}
        >
          <span className="step-indicator__num">{step > n ? '✓' : n}</span>
          <span>{labels[n]}</span>
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
export function SessionBadge({
  session,
  vrAccounts,
  raceCount,
}: {
  session: PlaySession
  vrAccounts: VrAccount[]
  raceCount: number
}) {
  const account = vrAccounts.find(a => a.id === session.vr_account_id)
  const statusLabel =
    session.status === 'active' ? '進行中' : session.status === 'completed' ? '終了' : '中止'
  return (
    <div className="session-badge">
      <span className={`tag tag--${session.source}`}>
        {session.source === 'ranked' ? '野良VR' : 'Lounge'}
      </span>
      {session.source === 'ranked' && account && (
        <span className="session-badge__item">
          {account.display_name} / VR {account.current_vr}
        </span>
      )}
      {session.source === 'lounge' && (
        <span className="session-badge__item">Race {Math.min(raceCount, 12)} / 12</span>
      )}
      <span className={`tag tag--status-${session.status}`}>{statusLabel}</span>
    </div>
  )
}

// ---------------------------------------------------------------------------
export function SessionStart({
  activeSessions,
  vrAccounts,
  busy,
  onCreate,
  onResume,
}: {
  activeSessions: PlaySession[]
  vrAccounts: VrAccount[]
  busy: string | null
  onCreate: (source: SourceType, playerCount?: number, format?: string) => void
  onResume: (session: PlaySession) => void
}) {
  const [playerCount, setPlayerCount] = useState(12)
  const [format, setFormat] = useState(LOUNGE_FORMATS[0])
  const activeAccount = vrAccounts.find(a => a.is_active)
  const creating = busy === 'create-session'

  return (
    <div className="start">
      {activeSessions.length > 0 && (
        <section className="panel">
          <h3 className="panel__title">進行中のセッションを再開</h3>
          <ul className="session-list">
            {activeSessions.map(s => (
              <li key={s.id} className="session-list__item">
                <span>
                  <span className={`tag tag--${s.source}`}>
                    {s.source === 'ranked' ? '野良VR' : 'Lounge'}
                  </span>
                  <span className="session-list__meta">
                    {s.source === 'lounge' && s.player_count ? `${s.player_count}人 ` : ''}
                    {s.format ?? ''}
                  </span>
                </span>
                <button
                  className="btn"
                  disabled={busy === 'resume'}
                  onClick={() => onResume(s)}
                >
                  再開
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="start__grid">
        <section className="panel panel--race">
          <h3 className="panel__title">野良VR を開始</h3>
          {activeAccount ? (
            <p className="start__account">
              現在アカウント: <strong>{activeAccount.display_name}</strong> / VR{' '}
              <strong>{activeAccount.current_vr.toLocaleString()}</strong>
            </p>
          ) : (
            <p className="notice notice--warn">
              アクティブな VR アカウントがありません。設定画面から選択してください。
            </p>
          )}
          <p className="hint">1〜24人（観戦者を除く実出走人数）と結果VRを手動で記録します。</p>
          <button
            type="button"
            className="btn btn--primary"
            disabled={creating}
            onClick={() => onCreate('ranked')}
          >
            野良VR を開始
          </button>
        </section>

        <section className="panel panel--accent">
          <h3 className="panel__title">Lounge を開始</h3>
          <div className="field">
            <span className="field__label">参加人数</span>
            <div className="seg">
              {[12, 24].map(n => (
                <button
                  key={n}
                  type="button"
                  className={`seg__btn${playerCount === n ? ' seg__btn--on' : ''}`}
                  onClick={() => setPlayerCount(n)}
                >
                  {n}人
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <span className="field__label">フォーマット</span>
            <div className="seg">
              {LOUNGE_FORMATS.map(f => (
                <button
                  key={f}
                  type="button"
                  className={`seg__btn${format === f ? ' seg__btn--on' : ''}`}
                  onClick={() => setFormat(f)}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            className="btn btn--accent"
            disabled={creating}
            onClick={() => onCreate('lounge', playerCount, format)}
          >
            Lounge を開始
          </button>
        </section>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
function mapPointLabel(mp: MapPoint): string {
  return mp.label_ja
}

function matchesMapPoint(mp: MapPoint, query: string): boolean {
  const q = query.toLowerCase()
  return (
    mp.label_ja.toLowerCase().includes(q) ||
    (mp.label_en?.toLowerCase().includes(q) ?? false) ||
    mp.id.toLowerCase().includes(q) ||
    (mp.course_id?.toLowerCase().includes(q) ?? false)
  )
}

export function MapPointPicker({
  id,
  label,
  mapPoints,
  selectedId,
  onSelect,
}: {
  id: string
  label: string
  mapPoints: MapPoint[]
  selectedId: string
  onSelect: (id: string) => void
}) {
  const [query, setQuery] = useState('')

  const filtered = useMemo(
    () => (query ? mapPoints.filter(mp => matchesMapPoint(mp, query)) : mapPoints),
    [mapPoints, query],
  )

  return (
    <div className="mp-picker">
      <label className="field__label" htmlFor={`${id}-search`}>
        {label}
      </label>
      <div className="mp-picker__search">
        <input
          id={`${id}-search`}
          className="input mp-picker__input"
          type="text"
          placeholder="絞り込み…"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        {selectedId && (
          <button
            className="btn mp-picker__clear"
            onClick={() => { onSelect(''); setQuery('') }}
            aria-label="選択を解除"
          >
            ✕
          </button>
        )}
      </div>
      <div className="mp-picker__list">
        {filtered.length === 0 ? (
          <p className="mp-picker__empty hint">該当なし</p>
        ) : (
          filtered.map(mp => {
            const selected = mp.id === selectedId
            return (
              <button
                key={mp.id}
                className={`mp-picker__item${selected ? ' mp-picker__item--selected' : ''}`}
                onClick={() => onSelect(mp.id)}
                aria-pressed={selected}
              >
                {selected && <span className="mp-picker__badge">選択中</span>}
                <span className="mp-picker__item-ja">{mp.label_ja}</span>
                {mp.label_en && (
                  <span className="mp-picker__item-en">{mp.label_en}</span>
                )}
              </button>
            )
          })
        )}
      </div>
    </div>
  )
}

function matchesCourse(course: Course, query: string): boolean {
  const q = query.toLowerCase()
  return (
    course.name_ja.toLowerCase().includes(q) ||
    (course.name_en?.toLowerCase().includes(q) ?? false) ||
    (course.short_name?.toLowerCase().includes(q) ?? false) ||
    course.id.toLowerCase().includes(q)
  )
}

// ---------------------------------------------------------------------------
export function CourseSelector({
  mapPoints,
  courses,
  busy,
  source,
  rankedPlayerCount,
  onRankedPlayerCountChange,
  onResolve,
  onSelectDirectCourse,
  onMapPointUpdated,
}: {
  mapPoints: MapPoint[]
  courses: Course[]
  busy: string | null
  source: SourceType
  rankedPlayerCount: number
  onRankedPlayerCountChange: (n: number) => void
  onResolve: (fromId: string, toId: string) => void
  onSelectDirectCourse: (course: Course) => void
  onMapPointUpdated: (mp: MapPoint) => void
}) {
  const [selectionMode, setSelectionMode] = useState<'map' | 'direct'>('map')
  const [fromId, setFromId] = useState('')
  const [toId, setToId] = useState('')
  // コースオンリーモード: ON の間は「到着 = 出発」を自動適用し、通常3周コース固定で選ぶ。
  const [courseOnly, setCourseOnly] = useState(false)
  const [directQuery, setDirectQuery] = useState('')
  const [directCourseId, setDirectCourseId] = useState('')
  const resolving = busy === 'resolve'

  // コースオンリーモード中は到着地点を常に出発地点へ同期する。
  useEffect(() => {
    if (courseOnly && toId !== fromId) setToId(fromId)
  }, [courseOnly, fromId, toId])

  const activeCourses = useMemo(
    () => courses.filter(c => c.is_active).sort((a, b) => a.sort_order - b.sort_order),
    [courses],
  )
  const filteredDirectCourses = useMemo(
    () => (directQuery ? activeCourses.filter(c => matchesCourse(c, directQuery)) : activeCourses),
    [activeCourses, directQuery],
  )
  const selectedDirectCourse = useMemo(
    () => activeCourses.find(c => c.id === directCourseId) ?? null,
    [activeCourses, directCourseId],
  )
  const mapPointCourseIds = useMemo(
    () => new Set(mapPoints.map(mp => mp.course_id).filter((id): id is string => id !== null)),
    [mapPoints],
  )

  const fromMp = mapPoints.find(mp => mp.id === fromId)
  const toMp = mapPoints.find(mp => mp.id === toId)
  const samePoint = fromId !== '' && fromId === toId

  // 確認可能か: コースオンリーは出発のみ、通常は出発・到着の両方が必要。
  const canConfirmMap = courseOnly ? fromId !== '' : fromId !== '' && toId !== ''

  const swap = () => {
    const t = fromId
    setFromId(toId)
    setToId(t)
  }

  const confirmMap = () => {
    if (!canConfirmMap || resolving) return
    onResolve(fromId, courseOnly ? fromId : toId)
  }

  const confirmDirect = () => {
    if (!selectedDirectCourse || resolving) return
    onSelectDirectCourse(selectedDirectCourse)
  }

  const clampRanked = (n: number) => Math.min(24, Math.max(1, n || 1))

  return (
    <div className="selector">
      <div className="panel__head">
        <h3 className="panel__title">コース選択</h3>
        <div className="seg" role="tablist" aria-label="選択方式">
          <button
            type="button"
            role="tab"
            aria-selected={selectionMode === 'map'}
            disabled={resolving}
            className={`seg__btn${selectionMode === 'map' ? ' seg__btn--on' : ''}`}
            onClick={() => setSelectionMode('map')}
          >
            マップ / ルート
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={selectionMode === 'direct'}
            disabled={resolving}
            className={`seg__btn${selectionMode === 'direct' ? ' seg__btn--on' : ''}`}
            onClick={() => setSelectionMode('direct')}
          >
            コース直接選択（{activeCourses.length}）
          </button>
        </div>
      </div>

      {selectionMode === 'map' ? (
        <>
          <div className="selector__toolbar">
            <div className="btn-row" style={{ marginTop: 0 }}>
              <button
                type="button"
                className={`btn${courseOnly ? ' btn--accent' : ''}`}
                aria-pressed={courseOnly}
                onClick={() => setCourseOnly(v => !v)}
              >
                コースオンリー: {courseOnly ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                className="btn"
                disabled={courseOnly || !fromId || !toId}
                onClick={swap}
              >
                ⇄ 入れ替え
              </button>
            </div>
            <button
              type="button"
              className="btn btn--primary"
              disabled={!canConfirmMap || resolving}
              onClick={confirmMap}
            >
              コースを確認
            </button>
          </div>

          <p className="hint">
            {courseOnly
              ? '出発地点を選ぶと、その地点の通常3周コースになります（到着 = 出発）。追加コースを選ぶ場合は「コース直接選択」を使用してください。'
              : '出発地点と到着地点を選びます。同じ地点を選ぶと通常3周コース、異なる地点を選ぶと道中コースになります。'}
          </p>

          {/* A-3: 野良VR時は参加人数をこの時点から入力できる */}
          {source === 'ranked' && (
            <div className="field">
              <span className="field__label">出走人数（1〜24人・観戦者を除く）</span>
              <div className="stepper">
                <button
                  type="button"
                  className="btn stepper__btn"
                  onClick={() => onRankedPlayerCountChange(clampRanked(rankedPlayerCount - 1))}
                >
                  −
                </button>
                <input
                  className="input stepper__input"
                  type="number"
                  min={1}
                  max={24}
                  value={rankedPlayerCount}
                  onChange={e => onRankedPlayerCountChange(clampRanked(Number(e.target.value)))}
                />
                <button
                  type="button"
                  className="btn stepper__btn"
                  onClick={() => onRankedPlayerCountChange(clampRanked(rankedPlayerCount + 1))}
                >
                  ＋
                </button>
              </div>
              <p className="hint">確認画面・結果入力画面でも変更できます。</p>
            </div>
          )}

          <WorldMapPicker
            mapPoints={mapPoints}
            fromId={fromId}
            toId={toId}
            onSelectFrom={setFromId}
            onSelectTo={courseOnly ? setFromId : setToId}
            onMapPointUpdated={onMapPointUpdated}
          />
          <div className={`selector__pickers${courseOnly ? ' selector__pickers--single' : ''}`}>
            <MapPointPicker
              id="from-mp"
              label="出発地点"
              mapPoints={mapPoints}
              selectedId={fromId}
              onSelect={setFromId}
            />
            {!courseOnly && (
              <MapPointPicker
                id="to-mp"
                label="到着地点"
                mapPoints={mapPoints}
                selectedId={toId}
                onSelect={setToId}
              />
            )}
          </div>
          {(fromId || toId) && (
            <div className="selector__summary">
              <span>{fromMp ? mapPointLabel(fromMp) : '—'}</span>
              <span className="selector__arrow">→</span>
              <span>{courseOnly ? (fromMp ? mapPointLabel(fromMp) : '—') : (toMp ? mapPointLabel(toMp) : '—')}</span>
              {canConfirmMap && (
                <span className={`tag tag--${courseOnly || samePoint ? 'course' : 'route'}`}>
                  {courseOnly || samePoint ? '通常コース' : '道中コース'}
                </span>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="selector__toolbar">
            <span className="hint" style={{ margin: 0 }}>
              Ver.1.8.0 / Ver.1.9.0 の追加コースを含む全 {activeCourses.length} コースから直接選択できます。
            </span>
            <button
              type="button"
              className="btn btn--primary"
              disabled={!selectedDirectCourse || resolving}
              onClick={confirmDirect}
            >
              {resolving ? '確認中…' : 'このコースを確認'}
            </button>
          </div>

          {source === 'ranked' && (
            <div className="field">
              <span className="field__label">出走人数（1〜24人・観戦者を除く）</span>
              <div className="stepper">
                <button
                  type="button"
                  className="btn stepper__btn"
                  onClick={() => onRankedPlayerCountChange(clampRanked(rankedPlayerCount - 1))}
                >
                  −
                </button>
                <input
                  className="input stepper__input"
                  type="number"
                  min={1}
                  max={24}
                  value={rankedPlayerCount}
                  onChange={e => onRankedPlayerCountChange(clampRanked(Number(e.target.value)))}
                />
                <button
                  type="button"
                  className="btn stepper__btn"
                  onClick={() => onRankedPlayerCountChange(clampRanked(rankedPlayerCount + 1))}
                >
                  ＋
                </button>
              </div>
            </div>
          )}

          <div className="mp-picker">
            <label className="field__label" htmlFor="direct-course-search">
              コース検索（日本語名 / 英語名 / 略称）
            </label>
            <div className="mp-picker__search">
              <input
                id="direct-course-search"
                className="input mp-picker__input"
                type="text"
                placeholder="コース名で絞り込み…"
                value={directQuery}
                onChange={e => setDirectQuery(e.target.value)}
              />
              {(directQuery || directCourseId) && (
                <button
                  type="button"
                  className="btn mp-picker__clear"
                  onClick={() => { setDirectQuery(''); setDirectCourseId('') }}
                  aria-label="選択と検索をクリア"
                >
                  ✕
                </button>
              )}
            </div>
            <div className="mp-picker__list" style={{ maxHeight: '22rem' }}>
              {filteredDirectCourses.length === 0 ? (
                <p className="mp-picker__empty hint">該当するコースがありません</p>
              ) : (
                filteredDirectCourses.map(course => {
                  const selected = course.id === directCourseId
                  const isAddedVariant = !mapPointCourseIds.has(course.id)
                  return (
                    <button
                      key={course.id}
                      type="button"
                      disabled={resolving}
                      className={`mp-picker__item${selected ? ' mp-picker__item--selected' : ''}`}
                      onClick={() => setDirectCourseId(course.id)}
                      onDoubleClick={() => { if (!resolving) onSelectDirectCourse(course) }}
                      aria-pressed={selected}
                    >
                      {selected && <span className="mp-picker__badge">選択中</span>}
                      <span className="mp-picker__item-ja">{course.name_ja}</span>
                      {isAddedVariant && <span className="tag tag--route">追加コース</span>}
                      {course.name_en && (
                        <span className="mp-picker__item-en">{course.name_en}</span>
                      )}
                    </button>
                  )
                })
              )}
            </div>
          </div>

          {selectedDirectCourse && (
            <div className="selector__summary">
              <span>{courseName(selectedDirectCourse)}</span>
              <span className="tag tag--course">通常コース（直接選択）</span>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
export function SelectionConfirm({
  resolved,
  source,
  loungePlayerCount,
  rankedPlayerCount,
  onRankedPlayerCountChange,
  routes,
  courseMap,
  busy,
  onConfirm,
  onReselect,
}: {
  resolved: ResolveResult
  source: SourceType
  loungePlayerCount: number | null
  rankedPlayerCount: number
  onRankedPlayerCountChange: (n: number) => void
  routes: Route[]
  courseMap: Map<string, Course>
  busy: string | null
  onConfirm: () => void
  onReselect: () => void
}) {
  const recording = busy === 'confirm'
  const targetId = resolved.kind === 'course' ? resolved.course!.id : resolved.route!.id
  const itemTablePlayerCount = source === 'lounge' ? (loungePlayerCount ?? 12) : rankedPlayerCount
  const [annotations, setAnnotations] = useState<MapAnnotation[]>([])
  const [notes, setNotes] = useState<CourseNote[]>([])
  // A-7: アノテーション編集（マップアイコン設置）を折りたたみで提供。
  const [showAnnotationEditor, setShowAnnotationEditor] = useState(false)

  useEffect(() => {
    let cancelled = false
    const params = resolved.kind === 'course' ? { course_id: targetId } : { route_id: targetId }
    Promise.all([api.getMapAnnotations(params), api.getNotes(params)])
      .then(([anns, ns]) => {
        if (cancelled) return
        setAnnotations(anns)
        setNotes(ns.filter(n => n.is_active).sort((a, b) => {
          if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1
          if (a.priority !== b.priority) return b.priority - a.priority
          return b.created_at.localeCompare(a.created_at)
        }))
      })
      .catch(() => {
        if (cancelled) return
        setAnnotations([])
        setNotes([])
      })
    return () => { cancelled = true }
  }, [resolved.kind, targetId])

  return (
    <div className="confirm">
      <div className="confirm__header-bar">
        <h3 className="panel__title" style={{ marginBottom: 0 }}>コース確認</h3>
        <div className="btn-row" style={{ marginTop: 0 }}>
          <button type="button" className="btn" disabled={recording} onClick={onReselect}>
            選び直す
          </button>
          <button type="button" className="btn btn--primary" disabled={recording} onClick={onConfirm}>
            結果を入力する
          </button>
        </div>
      </div>
      <p className="confirm__kind">
        <span className={`tag tag--${resolved.kind}`}>
          {resolved.kind === 'course' ? '通常コース' : '道中コース'}
        </span>
        <span className="confirm__name">{resolved.display_name}</span>
      </p>
      <p className="confirm__msg">{resolved.confirm_message}</p>
      {resolved.kind === 'route' && resolved.route && (
        <>
          <TargetImage
            kind="route"
            id={resolved.route.id}
            fallbackCourseId={resolved.route.from_course_id}
            isThreeLap={resolved.route.from_course_id === resolved.route.to_course_id}
            goalReverse={
              (resolved.route.tags as { goal_simple?: string } | null | undefined)?.goal_simple === '逆'
            }
            annotations={annotations}
          />
          <RouteDetail route={resolved.route} />
        </>
      )}
      {resolved.kind === 'course' && resolved.course && (
        <TargetImage kind="course" id={resolved.course.id} annotations={annotations} />
      )}
      {notes.length > 0 && (
        <div className="confirm__notes">
          <div className="confirm__notes-title">ノート ({notes.length})</div>
          <ul className="confirm__notes-list">
            {notes.map(n => (
              <li key={n.id} className="confirm__notes-item">
                <div className="confirm__notes-head">
                  {n.is_pinned && <span className="tag tag--warn">📌</span>}
                  <span className="confirm__notes-name">{n.title ?? '(無題)'}</span>
                </div>
                {n.body_markdown && <div className="confirm__notes-body">{n.body_markdown}</div>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <NoteAddPanel
        kind={resolved.kind}
        id={targetId}
        onAdded={note => setNotes(prev => [note, ...prev])}
      />
      <div className="field">
        <button
          className={`btn${showAnnotationEditor ? ' btn--primary' : ''}`}
          aria-pressed={showAnnotationEditor}
          onClick={() => setShowAnnotationEditor(v => !v)}
        >
          {showAnnotationEditor ? 'アノテーション編集を閉じる' : '🗺 アノテーション/アイコンを編集'}
        </button>
      </div>
      {showAnnotationEditor && (
        <AnnotationEditor
          routes={routes}
          notes={notes}
          courseMap={courseMap}
          selectedTargetType={resolved.kind}
          selectedTargetId={targetId}
          annotations={annotations}
          onAnnotationsChange={setAnnotations}
        />
      )}
      <TargetAssist
        kind={resolved.kind}
        id={targetId}
        displayName={resolved.display_name}
      />
      {source === 'ranked' && (
        <div className="field">
          <span className="field__label">参加人数</span>
          <div className="stepper">
            <button
              className="btn stepper__btn"
              onClick={() => onRankedPlayerCountChange(Math.max(1, rankedPlayerCount - 1))}
            >
              −
            </button>
            <input
              className="input stepper__input"
              type="number"
              min={1}
              max={24}
              value={rankedPlayerCount}
              onChange={e => onRankedPlayerCountChange(Math.min(24, Math.max(1, Number(e.target.value) || 1)))}
            />
            <button
              className="btn stepper__btn"
              onClick={() => onRankedPlayerCountChange(Math.min(24, rankedPlayerCount + 1))}
            >
              ＋
            </button>
          </div>
          <p className="hint">結果入力画面でも変更できます。</p>
        </div>
      )}
      <ItemTablePreview playerCount={itemTablePlayerCount} source={source} />
    </div>
  )
}

export function ItemTablePreview({
  playerCount,
  source,
}: {
  playerCount: number
  source: SourceType
}) {
  const tableType = playerCount >= 13 ? '24p' : '12p'
  const label = tableType === '24p' ? '24人部屋' : '12人部屋'
  const [phaseKey, setPhaseKey] = useState<ItemTablePhase>('after-26s')
  const [failed, setFailed] = useState(false)
  const phase = ITEM_TABLE_PHASES.find(item => item.key === phaseKey) ?? ITEM_TABLE_PHASES[2]
  return (
    <section className="confirm__item-table">
      <div className="confirm__item-head">
        <span className="field__label" style={{ marginBottom: 0 }}>アイテムテーブル</span>
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          <span className="tag tag--version">{ITEM_TABLE_VERSION} 参考表</span>
          <span className="tag">{source === 'lounge' ? `Lounge ${label}` : `${label}目安`}</span>
        </div>
      </div>
      <label className="field__label" htmlFor="playing-item-phase">表示する時間帯</label>
      <select
        id="playing-item-phase"
        className="input"
        value={phaseKey}
        onChange={event => { setPhaseKey(event.target.value as ItemTablePhase); setFailed(false) }}
      >
        {ITEM_TABLE_PHASES.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
      </select>
      <p className="hint">{phase.description}</p>
      {failed ? (
        <p className="hint">画像を読み込めませんでした。</p>
      ) : (
        <img
          className="confirm__item-image"
          src={phase.src}
          alt={`${phase.label} ${label} アイテムテーブル（12人・24人）`}
          onError={() => setFailed(true)}
        />
      )}
      <p className="hint">{ITEM_TABLE_VERSION} / 出典更新: {ITEM_TABLE_SOURCE_REVISION} / 画像は12人・24人の順位を併記しています。確率・距離条件は未確定です。 <a href={ITEM_TABLE_SOURCE} target="_blank" rel="noopener noreferrer">出典</a></p>
      {source === 'ranked' && (
        <p className="hint">VRでは参加人数に合わせた目安として表示します。</p>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// A-4: プレイ中に対象コース/道中へメモを追加する「メモ追加モード」。
export function NoteAddPanel({
  kind,
  id,
  onAdded,
}: {
  kind: 'course' | 'route'
  id: string
  onAdded?: (note: CourseNote) => void
}) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [pinned, setPinned] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)

  const reset = () => {
    setTitle('')
    setBody('')
    setPinned(false)
    setError(null)
  }

  const submit = async () => {
    if (!title.trim() && !body.trim()) {
      setError('タイトルか本文を入力してください')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const payload: CourseNoteCreateBody = kind === 'course' ? { course_id: id } : { route_id: id }
      if (title.trim()) payload.title = title.trim()
      if (body.trim()) payload.body_markdown = body.trim()
      payload.is_pinned = pinned
      const note = await api.createNote(payload)
      onAdded?.(note)
      reset()
      setOpen(false)
      setSavedMsg('メモを追加しました')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'メモの追加に失敗しました')
    } finally {
      setSaving(false)
    }
  }

  if (!open) {
    return (
      <div className="field">
        <button className="btn" onClick={() => { setOpen(true); setSavedMsg(null) }}>
          ＋ メモを追加
        </button>
        {savedMsg && <p className="hint">{savedMsg}</p>}
      </div>
    )
  }

  return (
    <div className="field">
      <div className="field">
        <label className="field__label">タイトル</label>
        <input
          className="input"
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="（省略可）"
        />
      </div>
      <div className="field">
        <label className="field__label">本文</label>
        <textarea
          className="input"
          rows={3}
          value={body}
          onChange={e => setBody(e.target.value)}
          placeholder="（省略可）"
        />
      </div>
      <div className="toggle-row">
        <input
          type="checkbox"
          id={`note-pin-${kind}-${id}`}
          checked={pinned}
          onChange={e => setPinned(e.target.checked)}
        />
        <label htmlFor={`note-pin-${kind}-${id}`}>ピン留め</label>
      </div>
      {error && <p className="notice notice--error">{error}</p>}
      <div className="btn-row">
        <button className="btn" disabled={saving} onClick={() => { reset(); setOpen(false) }}>
          キャンセル
        </button>
        <button className="btn btn--primary" disabled={saving} onClick={submit}>
          {saving ? '追加中…' : 'メモを保存'}
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// アノテーション/マップアイコン編集を結果入力フェーズでも使えるようにする自己完結パネル。
export function AnnotationEditPanel({
  kind,
  id,
  routes,
  courseMap,
}: {
  kind: 'course' | 'route'
  id: string
  routes: Route[]
  courseMap: Map<string, Course>
}) {
  const [open, setOpen] = useState(false)
  const [annotations, setAnnotations] = useState<MapAnnotation[]>([])
  const [notes, setNotes] = useState<CourseNote[]>([])

  useEffect(() => {
    let cancelled = false
    const params = kind === 'course' ? { course_id: id } : { route_id: id }
    Promise.all([api.getMapAnnotations(params), api.getNotes(params)])
      .then(([anns, ns]) => {
        if (cancelled) return
        setAnnotations(anns)
        setNotes(ns.filter(n => n.is_active))
      })
      .catch(() => {
        if (cancelled) return
        setAnnotations([])
        setNotes([])
      })
    return () => { cancelled = true }
  }, [kind, id])

  return (
    <>
      <div className="field">
        <button
          className={`btn${open ? ' btn--primary' : ''}`}
          aria-pressed={open}
          onClick={() => setOpen(v => !v)}
        >
          {open ? 'アノテーション編集を閉じる' : '🗺 アノテーション/アイコンを編集'}
        </button>
      </div>
      {open && (
        <AnnotationEditor
          routes={routes}
          notes={notes}
          courseMap={courseMap}
          selectedTargetType={kind}
          selectedTargetId={id}
          annotations={annotations}
          onAnnotationsChange={setAnnotations}
        />
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
export function RankedResultForm({
  draftRace,
  account,
  defaultPlayerCount,
  courseLabel,
  busy,
  routes,
  courseMap,
  onComplete,
}: {
  draftRace: RaceRecord
  account: VrAccount | null
  defaultPlayerCount: number
  courseLabel: string
  busy: string | null
  routes: Route[]
  courseMap: Map<string, Course>
  onComplete: (body: CompleteRankedBody) => void
}) {
  const [playerCount, setPlayerCount] = useState(Math.min(24, Math.max(1, defaultPlayerCount || 12)))
  const [placement, setPlacement] = useState(1)
  const [placementHint, setPlacementHint] = useState(false)
  const [ratingAfter, setRatingAfter] = useState(account?.current_vr ?? 0)
  const saving = busy === 'complete-ranked'

  const handlePlayerCountChange = (next: number) => {
    const clamped = Math.min(24, Math.max(1, next || 1))
    setPlayerCount(clamped)
    setPlacement(p => Math.min(p, clamped))
    setPlacementHint(false)
  }

  const currentVr = account?.current_vr ?? null
  const computedDelta = currentVr !== null ? ratingAfter - currentVr : null

  const assistTarget: { kind: 'course' | 'route'; id: string } | null =
    draftRace.course_id
      ? { kind: 'course', id: draftRace.course_id }
      : draftRace.route_id
        ? { kind: 'route', id: draftRace.route_id }
        : null

  return (
    <div className="result">
      <h3 className="panel__title">{courseLabel} の結果</h3>
      <p className="result__race">Race #{draftRace.race_no ?? '-'}（draft）</p>

      <div className="result__grid">
        <div className="field">
          <span className="field__label">出走人数（1〜24人・観戦者を除く）</span>
          <div className="stepper">
            <button
              type="button"
              className="btn stepper__btn"
              onClick={() => handlePlayerCountChange(playerCount - 1)}
            >
              −
            </button>
            <input
              className="input stepper__input"
              type="number"
              min={1}
              max={24}
              value={playerCount}
              onChange={e => handlePlayerCountChange(Number(e.target.value))}
            />
            <button
              type="button"
              className="btn stepper__btn"
              onClick={() => handlePlayerCountChange(playerCount + 1)}
            >
              ＋
            </button>
          </div>
          <p className="hint">1〜24人で入力できます。</p>
        </div>

        <div className="field">
          <span className="field__label">順位（1〜{playerCount}）</span>
          <div className="stepper">
            <button
              type="button"
              className="btn stepper__btn"
              onClick={() => { setPlacement(p => Math.max(1, p - 1)); setPlacementHint(false) }}
            >
              −
            </button>
            <input
              className="input stepper__input"
              type="number"
              min={1}
              max={playerCount}
              value={placement}
              onChange={e => {
                const n = Number(e.target.value)
                const clamped = Math.min(playerCount, Math.max(1, n || 1))
                setPlacementHint(e.target.value !== '' && n !== clamped)
                setPlacement(clamped)
              }}
            />
            <button
              type="button"
              className="btn stepper__btn"
              onClick={() => { setPlacement(p => Math.min(playerCount, p + 1)); setPlacementHint(false) }}
            >
              ＋
            </button>
          </div>
          {placementHint && (
            <p className="playing__hint--warn">1〜{playerCount}位の範囲で入力してください</p>
          )}
        </div>

        <div className="field">
          <span className="field__label">結果VR（ゲーム表示値）</span>
          <div className="stepper">
            <button type="button" className="btn stepper__btn" onClick={() => setRatingAfter(v => Math.max(0, v - 1))}>
              −
            </button>
            <input
              className="input stepper__input"
              type="number"
              min={0}
              value={ratingAfter}
              onChange={e => setRatingAfter(Math.max(0, Number(e.target.value) || 0))}
            />
            <button type="button" className="btn stepper__btn" onClick={() => setRatingAfter(v => v + 1)}>
              ＋
            </button>
          </div>
        </div>
      </div>

      <div className="result__telemetry">
        <p className="result__vr">
          現在VR: {currentVr ?? '—'}
          {' → '}
          <strong>{ratingAfter}</strong>
          {computedDelta !== null && (
            <span className={computedDelta >= 0 ? 'records__delta--pos' : 'records__delta--neg'}>
              {' '}({computedDelta >= 0 ? '+' : ''}{computedDelta})
            </span>
          )}
        </p>
      </div>

      {assistTarget && (
        <TargetAssist
          kind={assistTarget.kind}
          id={assistTarget.id}
          displayName={courseLabel}
        />
      )}

      {assistTarget && <NoteAddPanel kind={assistTarget.kind} id={assistTarget.id} />}
      {assistTarget && <AnnotationEditPanel kind={assistTarget.kind} id={assistTarget.id} routes={routes} courseMap={courseMap} />}

      <button
        className="btn btn--primary"
        disabled={saving}
        onClick={() =>
          onComplete({
            player_count: playerCount,
            placement,
            rating_after: ratingAfter,
          })
        }
      >
        保存して次のコースへ
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
export function LoungeResultForm({
  draftRace,
  session,
  lastWarnings,
  courseLabel,
  currentTotalScore,
  busy,
  routes,
  courseMap,
  onComplete,
}: {
  draftRace: RaceRecord
  session: PlaySession
  lastWarnings: string[]
  courseLabel: string
  currentTotalScore: number
  busy: string | null
  routes: Route[]
  courseMap: Map<string, Course>
  onComplete: (body: CompleteLoungeBody) => void
}) {
  // 参加人数(12p/24p)に応じた配点表を選択する。
  const scoreTable = loungeScoreTable(session.player_count)
  const [placement, setPlacement] = useState(1)
  const [score, setScore] = useState(scoreTable[1] ?? 0)
  const maxPlacement = session.player_count ?? 99
  const saving = busy === 'complete-lounge'

  const handlePlacementChange = (newPlacement: number) => {
    setPlacement(newPlacement)
    const tableScore = scoreTable[newPlacement]
    if (tableScore !== undefined) setScore(tableScore)
  }

  const assistTarget: { kind: 'course' | 'route'; id: string } | null =
    draftRace.course_id
      ? { kind: 'course', id: draftRace.course_id }
      : draftRace.route_id
        ? { kind: 'route', id: draftRace.route_id }
        : null

  return (
    <div className="result">
      <h3 className="panel__title">{courseLabel} の結果</h3>
      <p className="result__race">Race #{draftRace.race_no ?? '-'}</p>

      {lastWarnings.length > 0 && (
        <div className="warnbox">
          <p className="warnbox__head">⚠ 警告（記録は完了できます）</p>
          <ul>
            {lastWarnings.map(w => (
              <li key={w}>{WARNING_LABELS[w] ?? w}</li>
            ))}
          </ul>
        </div>
      )}

      {assistTarget && (
        <TargetAssist
          kind={assistTarget.kind}
          id={assistTarget.id}
          displayName={courseLabel}
        />
      )}

      <div className="result__grid">
        <div className="field">
          <span className="field__label">順位（1〜{maxPlacement}）</span>
          <div className="stepper">
            <button
              type="button"
              className="btn stepper__btn"
              onClick={() => handlePlacementChange(Math.max(1, placement - 1))}
            >
              −
            </button>
            <input
              className="input stepper__input"
              type="number"
              min={1}
              max={maxPlacement}
              value={placement}
              onChange={e => handlePlacementChange(Math.min(maxPlacement, Math.max(1, Number(e.target.value) || 1)))}
            />
            <button
              type="button"
              className="btn stepper__btn"
              onClick={() => handlePlacementChange(Math.min(maxPlacement, placement + 1))}
            >
              ＋
            </button>
          </div>
        </div>

        <div className="field">
          <span className="field__label">スコア</span>
          <div className="stepper">
            <button type="button" className="btn stepper__btn" onClick={() => setScore(s => Math.max(0, s - 1))}>
              −
            </button>
            <input
              className="input stepper__input"
              type="number"
              min={0}
              value={score}
              onChange={e => setScore(Math.max(0, Number(e.target.value) || 0))}
            />
            <button type="button" className="btn stepper__btn" onClick={() => setScore(s => s + 1)}>
              ＋
            </button>
          </div>
          <p className="hint">順位から自動入力されます。必要なら修正できます。</p>
        </div>
      </div>

      <div className="result__telemetry">
        <p className="result__vr">
          合計スコア: {currentTotalScore}pt{' → '}<strong>{currentTotalScore + score}pt</strong>
        </p>
      </div>

      {assistTarget && <NoteAddPanel kind={assistTarget.kind} id={assistTarget.id} />}
      {assistTarget && <AnnotationEditPanel kind={assistTarget.kind} id={assistTarget.id} routes={routes} courseMap={courseMap} />}

      <button
        className="btn btn--primary"
        disabled={saving}
        onClick={() => onComplete({ placement, score })}
      >
        保存して次のコースへ
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
export function SessionSidebar({
  session,
  recordedRaces,
  lastWarnings,
  coursesById,
  routesById,
  currentLoungeScore,
  busy,
  canUndo,
  disabled,
  onUndo,
  onFinish,
}: {
  session: PlaySession
  recordedRaces: RaceRecord[]
  lastWarnings: string[]
  coursesById: Map<string, Course>
  routesById: Map<string, Route>
  currentLoungeScore: number
  busy: string | null
  canUndo: boolean
  disabled: boolean
  onUndo: () => void
  onFinish: () => void
}) {
  const targetName = (race: RaceRecord) =>
    race.course_id
      ? courseName(coursesById.get(race.course_id))
      : routeName(routesById.get(race.route_id ?? ''), coursesById)

  return (
    <div className="sidebar">
      <h3 className="panel__title">セッション情報</h3>

      {session.source === 'lounge' && (() => {
        const racesDone = Math.min(recordedRaces.length, 12)
        const parPerRace = loungeParPerRace(session.player_count)
        const currentPar = Math.round(parPerRace * racesDone)
        const fullPar = Math.round(parPerRace * 12)
        const diff = currentLoungeScore - currentPar
        return (
          <>
            <div className="lounge-progress-bar" aria-label={`12レース中 ${racesDone} レース完了`}>
              {Array.from({ length: 12 }, (_, idx) => (
                <span
                  key={idx}
                  className={`lounge-progress-bar__seg${idx < racesDone ? ' lounge-progress-bar__seg--done' : ''}`}
                />
              ))}
            </div>
            <div className="sidebar__stats">
              <div className="sidebar__stat">
                <div className="sidebar__stat-label">進行</div>
                <div className="sidebar__stat-value">{racesDone} / 12</div>
              </div>
              <div className="sidebar__stat">
                <div className="sidebar__stat-label">合計スコア</div>
                <div className="sidebar__stat-value">{currentLoungeScore}pt</div>
              </div>
              <div className="sidebar__stat">
                <div className="sidebar__stat-label">現在目安比</div>
                <div className="sidebar__stat-value">
                  {currentPar}pt{' '}
                  {racesDone > 0 && (
                    <span className={diff >= 0 ? 'records__delta--pos' : 'records__delta--neg'}>
                      ({diff >= 0 ? '+' : ''}{diff})
                    </span>
                  )}
                </div>
              </div>
              <div className="sidebar__stat">
                <div className="sidebar__stat-label">12R 目安</div>
                <div className="sidebar__stat-value">{fullPar}pt</div>
              </div>
            </div>
          </>
        )
      })()}

      {lastWarnings.length > 0 && (
        <div className="warnbox">
          <p className="warnbox__head">⚠ 警告（記録は完了しています）</p>
          <ul>
            {lastWarnings.map(w => (
              <li key={w}>{WARNING_LABELS[w] ?? w}</li>
            ))}
          </ul>
        </div>
      )}

      <h4 className="sidebar__subhead">走行済みコース</h4>
      {recordedRaces.length === 0 ? (
        <p className="hint">まだ記録がありません。</p>
      ) : (
        <ol className="race-history">
          {recordedRaces.map(race => (
            <li key={race.id} className="race-history__item">
              <span className="race-history__no">{race.race_no ?? '-'}</span>
              <span className="race-history__name">{targetName(race)}</span>
              {race.warning_flags && race.warning_flags.length > 0 && (
                <span className="race-history__warn" title={race.warning_flags.join(', ')}>
                  ⚠
                </span>
              )}
              {race.placement != null && (
                <span className="race-history__delta">{race.placement}位</span>
              )}
              {race.score != null && (
                <span className="race-history__delta">{race.score}pt</span>
              )}
              {race.rating_delta !== null && (
                <span className="race-history__delta">
                  {race.rating_delta >= 0 ? `+${race.rating_delta}` : race.rating_delta}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}

      <div className="btn-row btn-row--end">
        <button
          className="btn"
          disabled={disabled || busy === 'undo' || !canUndo}
          onClick={onUndo}
        >
          直前のレースをUndo
        </button>
        <button
          className="btn btn--danger"
          disabled={disabled || busy === 'finish'}
          onClick={onFinish}
        >
          マッチ終了
        </button>
      </div>
    </div>
  )
}
