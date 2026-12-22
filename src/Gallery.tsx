import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { boards, banks, layout } from './layout.ts'
import { brands, catalog, groupByBrand, search, type Entry } from './catalog.ts'
import { switchTypes } from './collection.ts'
import { start, getVolume, mute, preload, sample } from './sound.ts'
import { track } from './analytics.ts'
import { Icon, IconButton, closeOnBackdrop, isMac } from './ui.tsx'
import type { SwitchType, Timer } from './types.ts'

function tabLabel(board: Entry, recent: number[]) {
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

interface TabsProps {
  recent: number[]
  current: number
  onSelect: (index: number) => void
  onOpen: () => void
}

export function Tabs({ recent, current, onSelect, onOpen }: TabsProps) {
  return (
    <nav aria-label="Switch keyboards" id="tabs">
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
            <img alt="" src={'previews/' + board.id + '.webp'} />
            <span>{tabLabel(board, recent)}</span>
          </button>
        )
      })}
      <button
        id="library"
        aria-label="Keyboard library"
        aria-haspopup="dialog"
        aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
        title={'Keyboard library (' + (isMac ? '⌘K' : 'Ctrl+K') + ')'}
        onClick={onOpen}
      >
        <Icon name="grid" />
        <span>Library</span>
        <em>{boards.length}</em>
      </button>
    </nav>
  )
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

interface Preview {
  index?: number
  status?: 'listening' | 'failed'
}

function usePreview() {
  const token = useRef(0)
  const timer = useRef<Timer>(undefined)
  const [preview, setPreview] = useState<Preview>({})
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

  async function play(index: number) {
    start()
    stop()
    if (!getVolume()) mute()
    const id = token.current
    const board = layout(index)
    const bank = board.banks[0]
    setPreview({ index, status: 'listening' })
    track('sound_previewed', { keyboard: board.id })
    try {
      await preload(bank)
      for (const code of ['KeyT', 'KeyY', 'KeyP', 'KeyE', 'Space']) {
        if (token.current !== id) return
        const key = board.list.find((k) => k.code === code)!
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

interface CardProps {
  board: Entry
  chosen: boolean
  onSelect: (index: number) => void
  play: (index: number) => void
  status: Preview['status']
}

function Card({ board, chosen, onSelect, play, status }: CardProps) {
  const { i, id, brand, name, size } = board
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
          <img src={'previews/' + id + '.webp'} loading="lazy" alt="" />
          <i>
            <Icon name="check" />
          </i>
        </div>
        <div className="summary">
          <strong>{name}</strong>
          <small>{i === 2 ? '60% / 100%' : size}</small>
          <div className="switch">
            <i className="swatch" style={{ background: color }} />
            {sound}
            {board.banks.length > 1
              ? '  +' + (board.banks.length - 1)
              : i === 2
                ? ' · similar sound'
                : ''}
          </div>
        </div>
      </button>
      <button
        className={'hear ' + (status || '')}
        aria-label={'Preview ' + title}
        title={'Preview ' + sound}
        onClick={() => play(i)}
      >
        <Icon name="volume" />
      </button>
    </article>
  )
}

interface BrandsProps {
  selected: string | null
  current: string | undefined
  counts: Map<string, number>
  total: number
  onSelect: (brand: string | null) => void
}

function Brands({ selected, current, counts, total, onSelect }: BrandsProps) {
  return (
    <div id="brands" role="group" aria-label="Filter by brand">
      <button aria-pressed={!selected} onClick={() => onSelect(null)}>
        <span>All brands</span>
        <em>{total}</em>
      </button>
      {brands.map((brand) => {
        const count = counts.get(brand) ?? 0
        return (
          <button
            key={brand}
            className={count ? '' : 'none'}
            aria-pressed={brand === selected}
            onClick={() => onSelect(brand === selected ? null : brand)}
          >
            <span>{brand}</span>
            {brand === current && <i role="img" aria-label="Current keyboard" />}
            <em>{count}</em>
          </button>
        )
      })}
    </div>
  )
}

// Finds the closest card in the nearest row above or below.
function neighbor(cards: HTMLElement[], from: HTMLElement, down: boolean) {
  const a = from.getBoundingClientRect()
  let best: HTMLElement | undefined
  let least = Infinity
  for (const card of cards) {
    const r = card.getBoundingClientRect()
    if (down ? r.top < a.bottom : r.bottom > a.top) continue
    const score = Math.abs(r.top - a.top) * 8 + Math.abs(r.left - a.left)
    if (score < least) {
      least = score
      best = card
    }
  }
  return best
}

interface GalleryProps {
  dialog: RefObject<HTMLDialogElement | null>
  current: number | undefined
  onSelect: (index: number) => void
}

export function Gallery({ dialog, current, onSelect }: GalleryProps) {
  const input = useRef<HTMLInputElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<SwitchType | 'All'>('All')
  const [brand, setBrand] = useState<string | null>(null)
  const { preview, play, stop } = usePreview()
  // Brand counts ignore the selected brand, so they show what switching to another one would give.
  const found = groupByBrand(search(query, filter))
  const counts = new Map(found.map((g) => [g.brand, g.items.length]))
  const groups = brand ? found.filter((g) => g.brand === brand) : found
  const visible = groups.flatMap((g) => g.items)
  const total = found.reduce((sum, g) => sum + g.items.length, 0)

  function choose(index: number) {
    dialog.current!.close()
    // Closing refocuses the Library button, and typing Space would then reopen the dialog.
    ;(document.activeElement as HTMLElement | null)?.blur()
    onSelect(index)
  }

  function navigate(e: KeyboardEvent<HTMLElement>) {
    if (e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    const cards = [...results.current!.querySelectorAll<HTMLElement>('.choose')]
    const target = e.target as HTMLElement
    let next: HTMLElement | null | undefined
    if (target === input.current) {
      if (e.key === 'ArrowDown') next = cards[0]
    } else {
      const from = target.closest('article')?.querySelector<HTMLElement>('.choose')
      if (!from) return
      const at = cards.indexOf(from)
      if (e.key === 'ArrowRight') next = cards[at + 1]
      else if (e.key === 'ArrowLeft') next = cards[at - 1]
      else if (e.key === 'ArrowDown') next = neighbor(cards, from, true)
      else if (e.key === 'ArrowUp') next = neighbor(cards, from, false) ?? input.current
    }
    if (!next) return
    e.preventDefault()
    next.focus()
  }

  useEffect(() => {
    results.current!.scrollTop = 0
  }, [query, filter, brand])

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
            Keyboard library{' '}
            <span id="matches" aria-live="polite">
              {visible.length} {visible.length === 1 ? 'model' : 'models'}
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
              placeholder="Brand, model, layout, or switch"
              aria-label="Search keyboards"
              autoComplete="off"
              spellCheck={false}
              ref={input}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                navigate(e)
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && visible.length)
                  choose(visible[0].i)
              }}
            />
          </label>
          <IconButton
            id="dismiss"
            name="close"
            label="Close keyboard library"
            onClick={() => dialog.current!.close()}
          />
        </div>
        <div id="filters" role="group" aria-label="Filter by switch type">
          {(['All', ...switchTypes] as const).map((kind) => (
            <button key={kind} aria-pressed={kind === filter} onClick={() => setFilter(kind)}>
              {kind}
            </button>
          ))}
        </div>
      </div>
      <div className="browse">
        <Brands
          selected={brand}
          current={current === undefined ? undefined : boards[current].brand}
          counts={counts}
          total={total}
          onSelect={setBrand}
        />
        <div id="results" ref={results} onKeyDown={navigate}>
          <div id="cards">
            {groups.map(({ brand, items }) => (
              <section
                key={brand}
                className={'group span' + Math.min(items.length, 4)}
                aria-label={brand}
              >
                <h3>
                  <span>{brand}</span>
                  {items.length > 1 && <em>{items.length}</em>}
                </h3>
                {items.map((b) => (
                  <Card
                    key={b.i}
                    board={b}
                    chosen={b.i === current}
                    onSelect={choose}
                    play={play}
                    status={preview.index === b.i ? preview.status : undefined}
                  />
                ))}
              </section>
            ))}
          </div>
          <div id="empty" hidden={visible.length > 0}>
            No matching keyboards
            <button
              id="clear"
              onClick={() => {
                setQuery('')
                setFilter('All')
                setBrand(null)
                input.current!.focus()
              }}
            >
              Clear search and filters
            </button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
