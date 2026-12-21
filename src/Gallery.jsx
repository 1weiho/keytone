import { useEffect, useRef, useState } from 'react'
import { boards, banks, layout } from './layout.js'
import { start, getVolume, mute, preload, sample } from './sound.js'
import { Icon, IconButton, closeOnBackdrop } from './ui.jsx'

const matches = (x, query) => query.every((t) => x.includes(t))
const clean = (s) => s.toLowerCase().replace(/[^a-z0-9\u3400-\u9fff%]+/g, '')
const catalog = boards.map((b, i) => {
  const state = b.banks.flatMap((id) => banks[id].slice(0, 2)).join(' ')
  return {
    ...b,
    i,
    query: clean(
      [
        b.brand,
        b.name,
        b.color,
        b.size,
        b.tech,
        state,
        b.low || i < 2 ? '矮軸' : '',
        i === 2 ? '100%' : '',
        b.knob || !i ? '旋鈕' : '',
      ].join(' '),
    ),
  }
})

function tabLabel(board, recent) {
  if (!recent.some((i) => i !== board.i && boards[i].brand === board.brand)) return board.brand
  return board.name
    .replace('ROG ', '')
    .replace('PRO X ', '')
    .replace('LIGHTSPEED', '')
    .replace('Huntsman ', '')
    .replace('One 3 ', '')
    .replace('Mechanical Mini', 'Mini')
    .trim()
}

export function Tabs({ recent, current, onSelect, onOpen }) {
  return (
    <nav aria-label="切換鍵盤" id="tabs">
      {recent.map((i) => {
        const board = catalog[i]
        const title = board.brand + ' ' + board.name
        return (
          <button
            key={i}
            aria-pressed={current === i}
            aria-label={title}
            title={title}
            onClick={() => onSelect(i)}
          >
            <img alt="" src={'previews/' + i + '.webp'} />
            <span>{tabLabel(board, recent)}</span>
          </button>
        )
      })}
      <button id="library" aria-label="鍵盤庫" aria-haspopup="dialog" onClick={onOpen}>
        <Icon name="grid" />
        <span>鍵盤庫</span>
        <em>{boards.length}</em>
      </button>
    </nav>
  )
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function usePreview() {
  const token = useRef(0)
  const timer = useRef()
  const [preview, setPreview] = useState({})
  useEffect(
    () => () => {
      token.current++
      clearTimeout(timer.current)
    },
    [],
  )

  function stop() {
    token.current++
    clearTimeout(timer.current)
    setPreview({})
  }

  async function play(index) {
    start()
    stop()
    if (!getVolume()) mute()
    const id = token.current
    const board = layout(index)
    const bank = board.banks[0]
    setPreview({ index, status: 'listening' })
    try {
      await preload(bank)
      for (const code of ['KeyT', 'KeyY', 'KeyP', 'KeyE', 'Space']) {
        if (token.current !== id) return
        const key = board.list.find((k) => k.code === code)
        await sample(key, board, bank)
        await delay(69)
        if (token.current !== id) return
        await sample(key, board, bank, true)
        await delay(65)
      }
      if (token.current === id) stop()
    } catch {
      if (token.current !== id) return
      setPreview({ index, status: 'failed' })
      timer.current = setTimeout(stop, 1400)
    }
  }
  return { preview, play, stop }
}

function Card({ board, chosen, onSelect, play, status }) {
  const { i, brand, name, size } = board
  const title = brand + ' ' + name
  const [sound, , color] = banks[board.banks[0]]
  return (
    <article id={'card-' + i} className={chosen ? 'chosen' : ''}>
      <button
        className="choose"
        aria-pressed={chosen}
        aria-label={title}
        onClick={() => onSelect(i)}
      >
        <div className="shot">
          <img src={'previews/' + i + '.webp'} loading="lazy" alt="" />
          <i>
            <Icon name="check" />
          </i>
        </div>
        <div className="summary">
          <small>
            {brand}
            <span>·</span>
            {i === 2 ? '60% / 100%' : size}
          </small>
          <strong>{name}</strong>
          <div className="switch">
            <i className="swatch" style={{ background: color }} />
            {sound}
            {board.banks.length > 1 ? '  +' + (board.banks.length - 1) : i === 2 ? ' · 近似音' : ''}
          </div>
        </div>
      </button>
      <button
        className={'hear ' + (status || '')}
        aria-label={'試聽 ' + title}
        title={'試聽 ' + sound}
        onClick={() => play(i)}
      >
        <Icon name="volume" />
      </button>
    </article>
  )
}

export function Gallery({ dialog, current, onSelect }) {
  const search = useRef(null)
  const results = useRef(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('全部')
  const { preview, play, stop } = usePreview()
  const words = query.trim().split(/\s+/).map(clean)
  const visible = catalog.filter(
    (b) => (filter === '全部' || b.tech === filter) && matches(b.query, words),
  )

  function choose(index) {
    dialog.current.close()
    onSelect(index)
  }

  useEffect(() => {
    results.current.scrollTop = 0
  }, [query, filter])

  return (
    <dialog
      id="catalog"
      ref={dialog}
      aria-labelledby="gallery-title"
      onClose={stop}
      onClick={closeOnBackdrop}
    >
      <div className="toolbar">
        <div className="top">
          <h2 id="gallery-title">
            鍵盤庫{' '}
            <span id="matches" aria-live="polite">
              {visible.length} 款
            </span>
          </h2>
          <label className="find">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <circle cx="10.5" cy="10.5" r="7.25" />
              <path d="m16 16 5 5" />
            </svg>
            <input
              id="search"
              type="search"
              placeholder="搜尋品牌、型號、配列或軸體"
              aria-label="搜尋鍵盤"
              autoComplete="off"
              spellCheck={false}
              ref={search}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && visible.length)
                  choose(visible[0].i)
              }}
            />
          </label>
          <IconButton
            id="dismiss"
            name="close"
            label="關閉鍵盤庫"
            onClick={() => dialog.current.close()}
          />
        </div>
        <div id="filters" aria-label="依軸體類型篩選">
          {['全部', '機械軸', '磁軸', '光軸', '靜電容'].map((kind) => (
            <button key={kind} aria-pressed={kind === filter} onClick={() => setFilter(kind)}>
              {kind}
            </button>
          ))}
        </div>
      </div>
      <div id="results" ref={results}>
        <section id="cards">
          {visible.map((b) => (
            <Card
              key={b.i}
              board={b}
              chosen={b.i === current}
              onSelect={choose}
              play={play}
              status={preview.index === b.i ? preview.status : null}
            />
          ))}
        </section>
        <div id="empty" hidden={visible.length > 0}>
          找不到符合的鍵盤
          <button
            id="clear"
            onClick={() => {
              setQuery('')
              setFilter('全部')
              search.current.focus()
            }}
          >
            清除搜尋與篩選
          </button>
        </div>
      </div>
    </dialog>
  )
}
