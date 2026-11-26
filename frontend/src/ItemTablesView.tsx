import { useState } from 'react'
import {
  ITEM_TABLE_EXTRA,
  ITEM_TABLE_PHASES,
  ITEM_TABLE_SOURCE,
  ITEM_TABLE_SOURCE_REVISION,
  ITEM_TABLE_VERSION,
  type ItemTablePhase,
} from './itemTables'

type FilterTab = 'all' | ItemTablePhase | 'extra'

function ItemImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <p className="hint">画像を読み込めませんでした。</p>
  return (
    <img
      className="items-view__image"
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
    />
  )
}

export default function ItemTablesView() {
  const [tab, setTab] = useState<FilterTab>('all')

  const showPhase = (key: ItemTablePhase) => tab === 'all' || tab === key
  const showExtra = tab === 'all' || tab === 'extra'

  return (
    <div className="items-view">
      <div className="page-head">
        <div className="page-head__titles">
          <h1 className="page-head__title">アイテムテーブル</h1>
          <div className="items-view__source">
            <span className="tag tag--version">{ITEM_TABLE_VERSION} 参考表</span>
            <span>出典更新: {ITEM_TABLE_SOURCE_REVISION}</span>
            <span>12人・24人の順位を併記</span>
            <a href={ITEM_TABLE_SOURCE} target="_blank" rel="noopener noreferrer">
              出典ページを開く
            </a>
          </div>
        </div>
        <div className="seg" role="tablist" aria-label="時間帯フィルタ">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'all'}
            className={`seg__btn${tab === 'all' ? ' seg__btn--on' : ''}`}
            onClick={() => setTab('all')}
          >
            すべて
          </button>
          {ITEM_TABLE_PHASES.map(phase => (
            <button
              key={phase.key}
              type="button"
              role="tab"
              aria-selected={tab === phase.key}
              className={`seg__btn${tab === phase.key ? ' seg__btn--on' : ''}`}
              onClick={() => setTab(phase.key)}
            >
              {phase.label}
            </button>
          ))}
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'extra'}
            className={`seg__btn${tab === 'extra' ? ' seg__btn--on' : ''}`}
            onClick={() => setTab('extra')}
          >
            追加出現
          </button>
        </div>
      </div>

      <p className="notice notice--warn">
        同梱画像は <strong>{ITEM_TABLE_VERSION}</strong> 時点のコミュニティ調査に基づく参考表です。
        Ver.1.8.0 / Ver.1.9.0 でアイテム出現調整が入っているため、最新版の目安は出典ページもあわせて確認してください。
        確率・距離条件は未確定で、時刻は概算です。
      </p>

      {ITEM_TABLE_PHASES.filter(phase => showPhase(phase.key)).map(phase => (
        <section key={phase.key} className="items-view__section panel">
          <div className="panel__head">
            <h2 className="panel__title">{phase.label}</h2>
            <span className="tag tag--version">{ITEM_TABLE_VERSION}</span>
          </div>
          <p className="hint">{phase.description}</p>
          <ItemImage src={phase.src} alt={`${phase.label} アイテムテーブル（12人・24人）`} />
        </section>
      ))}

      {showExtra && (
        <section className="items-view__section panel">
          <div className="panel__head">
            <h2 className="panel__title">{ITEM_TABLE_EXTRA.label}</h2>
            <span className="tag tag--version">{ITEM_TABLE_VERSION}</span>
          </div>
          <p className="hint">条件付きで追加出現するアイテム（確率表ではありません）。</p>
          <ItemImage src={ITEM_TABLE_EXTRA.src} alt="追加出現アイテム" />
        </section>
      )}
    </div>
  )
}
