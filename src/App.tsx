import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react'
import { boards } from './layout.ts'
import { lighting, type Effect } from './lighting.ts'
import { start, mute, getVolume, setVolume, subscribeVolume, attachMeter } from './sound.ts'
import { Typist } from './Typist.tsx'
import { Tabs, Gallery } from './Gallery.tsx'
import { loadRecent, markUsed, saveRecent } from './recent.ts'
import { loadNight, saveNight } from './scene.ts'
import { track } from './analytics.ts'
import { Specs, About, Choice, type Menu, type Selection } from './Specs.tsx'
import { Icon, IconButton, IconLink, isMac, type IconName } from './ui.tsx'
import type { Studio } from './studio.ts'
import type { Timer, Toast } from './types.ts'

const views: [IconName, string][] = [
  ['cube', '3D view'],
  ['top', 'Top view'],
  ['side', 'Low angle'],
]
const bars = [3, 5, 8, 5, 13, 23, 15, 7, 14, 26, 34, 20, 10, 16, 8, 18, 26, 13, 7, 11, 6, 4, 3]

function Sound({ onInfo }: { onInfo: () => void }) {
  const volume = useSyncExternalStore(subscribeVolume, getVolume)
  return (
    <div className="sound">
      <IconButton
        id="mute"
        name={volume ? 'volume' : 'muted'}
        label={volume ? 'Mute' : 'Unmute'}
        onClick={() => {
          start()
          mute()
        }}
      />
      <input
        type="range"
        id="volume"
        min="0"
        max="100"
        value={volume * 100}
        aria-label="Volume"
        style={{ '--v': volume * 100 + '%' } as CSSProperties}
        onChange={(e) => {
          start()
          setVolume(+e.target.value / 100)
        }}
      />
      <span className="sep" />
      <IconButton id="info" label="Controls and sound sources" name="info" onClick={onInfo} />
      <IconLink
        id="github"
        name="github"
        label="View on GitHub"
        href="https://github.com/1weiho/keytone"
      />
      <IconLink id="x" name="x" label="Follow on X" href="https://x.com/1weiho" />
    </div>
  )
}

// A small preview of the colors in an effect.
function swatch({ colors, under, sat = 1 }: Effect) {
  const stops = colors
    ? [...(under?.colors ?? []), ...colors]
    : [0, 60, 120, 180, 240, 300].map((hue) => `hsl(${hue} 100% ${100 - 50 * sat}%)`)
  return `conic-gradient(${[...stops, stops[0]].join(',')})`
}

interface ToolsProps {
  studio: Studio
  board: string
  view: number
  light: number
  hologram: boolean
  night: boolean
  setNight: (night: boolean) => void
  menu: Menu
  toggle: (name: Menu) => void
  toast: Toast
}

function Tools(props: ToolsProps) {
  const { studio, board, view, light, hologram, night, setNight, menu, toggle, toast } = props
  const [expanded, setExpanded] = useState(false)
  const { effects, note } = lighting[board]
  useEffect(() => {
    const sync = () => setExpanded(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  async function expand() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
        return
      }
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen()
        return
      }
    } catch {
      // Fall back to hiding the controls when fullscreen is unavailable.
    }
    if (document.body.classList.toggle('focus'))
      toast('Tap the bottom-right button to exit focus mode.')
  }

  return (
    <aside className="tools" aria-label="View controls">
      {views.map(([name, label], i) => (
        <IconButton
          key={name}
          name={name}
          label={label}
          data-view={i}
          aria-pressed={view === i}
          onClick={() => studio.reset(i)}
        />
      ))}
      <span className="sep" />
      <IconButton
        id="light"
        name="light"
        label={effects.length ? 'Backlight: ' + (effects[light - 1]?.name ?? 'Off') : 'No backlight'}
        className={light ? 'on' : ''}
        aria-expanded={menu === 'light'}
        onClick={() => toggle('light')}
      />
      <IconButton
        id="night"
        name="moon"
        label="Night scene"
        aria-pressed={night}
        onClick={() => {
          setNight(!night)
          toast(night ? 'Day scene' : 'Night scene', 750)
        }}
      />
      <IconButton
        id="hologram"
        name="hologram"
        label="Hologram"
        aria-pressed={hologram}
        onClick={() => {
          studio.setHologram(!hologram)
          toast(hologram ? 'Hologram off' : 'Hologram on', 750)
        }}
      />
      <IconButton
        id="reset"
        name="reset"
        label="Reset view"
        onClick={() => {
          studio.reset()
          toast('View reset', 750)
        }}
      />
      <IconButton
        id="expand"
        name={expanded ? 'shrink' : 'expand'}
        label={expanded ? 'Exit full screen' : 'Full screen'}
        onClick={expand}
      />
      {menu === 'light' && (
        <div className="popover" id="lights">
          {effects.length > 0 &&
            [undefined, ...effects].map((effect, i) => (
              <Choice
                key={effect?.name ?? 'Off'}
                selected={light === i}
                onClick={() => {
                  studio.setLight(i)
                  toggle(null)
                }}
              >
                <i
                  className="swatch"
                  style={{ background: effect ? swatch(effect) : '#d5d8d9' }}
                />
                {effect?.name ?? 'Off'}
              </Choice>
            ))}
          <div className="desc">{note}</div>
        </div>
      )}
    </aside>
  )
}

function Tooltip() {
  const tip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = tip.current!
    let timer: Timer | undefined
    function hide() {
      clearTimeout(timer)
      node.hidden = true
    }
    function show(e: PointerEvent) {
      const button = (e.target as Element).closest<HTMLElement>('.tools>.icon,.sound .icon,.listen .icon')
      if (!button || button.contains(e.relatedTarget as Node | null) || e.pointerType !== 'mouse') return
      hide()
      timer = setTimeout(() => {
        const a = button.getBoundingClientRect()
        node.textContent = button.getAttribute('aria-label')
        node.hidden = false
        node.style.left =
          Math.min(innerWidth - node.offsetWidth / 2 - 6, a.left + a.width / 2) + 'px'
        node.style.top = (a.top > 100 ? a.top - 15 : a.bottom + 46) + 'px'
      }, 420)
    }
    function leave(e: PointerEvent) {
      const button = (e.target as Element).closest('.icon')
      if (!button?.contains(e.relatedTarget as Node | null)) hide()
    }
    document.addEventListener('pointerover', show)
    document.addEventListener('pointerout', leave)
    document.addEventListener('pointerdown', hide)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('pointerover', show)
      document.removeEventListener('pointerout', leave)
      document.removeEventListener('pointerdown', hide)
    }
  }, [])
  return <div id="tip" ref={tip} hidden />
}

function useStudio(canvas: RefObject<HTMLCanvasElement | null>, toast: Toast) {
  const [studio, setStudio] = useState<Studio | null>(null)
  const [spec, setSpec] = useState<Selection | null>(null)
  const [recent, setRecent] = useState(loadRecent)
  const [light, setLight] = useState(1)
  const [hologram, setHologram] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [view, setView] = useState(0)
  useEffect(() => saveRecent(recent), [recent])
  useEffect(() => {
    let active = true
    let engine: Studio | undefined
    async function mount() {
      const [{ createStudio }] = await Promise.all([
        import('./studio.ts'),
        document.fonts.load('550 38px Inter').catch(() => []),
      ])
      if (!active) return
      engine = createStudio(canvas.current!, {
        toast,
        onPlaying: setPlaying,
        onLight: setLight,
        onHologram: setHologram,
        onView: setView,
        onSpec(board, bank) {
          setSpec({ board, bank })
          setRecent((prev) => markUsed(prev, board.idx))
        },
      })
      setStudio(engine)
    }
    mount().catch((error) => {
      console.error(error)
      if (active) toast('Could not load the keyboard. Refresh the page to try again.', 6000)
    })
    return () => {
      active = false
      engine?.destroy()
      document.body.classList.remove('focus')
    }
  }, [canvas, toast])
  return { studio, spec, recent, light, hologram, playing, view }
}

function useNight(studio: Studio | null) {
  const [night, setNight] = useState(loadNight)
  useLayoutEffect(() => {
    document.documentElement.dataset.scene = night ? 'night' : 'day'
    document
      .querySelector('meta[name=theme-color]')
      ?.setAttribute('content', night ? '#0b0d12' : '#eef0f1')
    saveNight(night)
  }, [night])
  useEffect(() => studio?.setNight(night), [studio, night])
  return [night, setNight] as const
}

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const catalog = useRef<HTMLDialogElement>(null)
  const about = useRef<HTMLDialogElement>(null)
  const typist = useRef<HTMLDialogElement>(null)
  const timer = useRef<Timer>(undefined)
  const [message, setMessage] = useState('')
  const [menu, setMenu] = useState<Menu>(null)
  const toggle = (name: Menu) => setMenu((old) => (old === name ? null : name))
  const toast = useCallback<Toast>((text, ms = 1300) => {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = setTimeout(() => setMessage(''), ms)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  const { studio, spec, recent, light, hologram, playing, view } = useStudio(canvas, toast)
  // Runs before the effect that selects the first keyboard, so it appears in the right scene.
  const [night, setNight] = useNight(studio)
  const demoLabel = playing ? 'Stop typing' : 'Play demo'
  const keyboard = spec?.board.id
  const brand = spec?.board.brand
  useEffect(() => {
    if (keyboard && brand) track('keyboard_viewed', { keyboard, brand })
  }, [keyboard, brand])

  const select = useCallback(
    (i: number) => {
      setMenu(null)
      studio?.select(i)
      const hash = '#' + boards[i].id
      if (location.hash !== hash) history.replaceState(null, '', hash)
    },
    [studio],
  )

  const openLibrary = useCallback(() => {
    setMenu(null)
    studio?.pause()
    const dialog = catalog.current!
    if (!dialog.open) dialog.showModal()
    if (matchMedia('(pointer:fine)').matches) {
      const search = dialog.querySelector('input')!
      search.focus({ preventScroll: true })
      search.select()
    } else dialog.querySelector<HTMLElement>('#dismiss')!.focus({ preventScroll: true })
  }, [studio])

  useEffect(() => {
    if (!studio) return
    function fromURL() {
      const id = location.hash.slice(1)
      const index = boards.findIndex((b) => b.id === id)
      select(index < 0 ? loadRecent().used[0] : index)
      if (id === 'library') openLibrary()
    }
    fromURL()
    window.addEventListener('hashchange', fromURL)
    return () => window.removeEventListener('hashchange', fromURL)
  }, [studio, select, openLibrary])

  useEffect(() => {
    if (!studio) return
    function shortcut(e: KeyboardEvent) {
      // Ctrl+K deletes to the end of the line in macOS text fields, so only Command counts there.
      const held = isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey
      if (e.code !== 'KeyK' || !held || e.altKey || e.shiftKey) return
      e.preventDefault()
      if (e.repeat) return
      about.current?.close()
      typist.current?.close()
      openLibrary()
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [studio, openLibrary])

  useEffect(() => {
    if (!menu) return
    function escape(e: KeyboardEvent) {
      if (e.code === 'Escape') {
        e.preventDefault()
        setMenu(null)
      }
    }
    window.addEventListener('keydown', escape, true)
    return () => window.removeEventListener('keydown', escape, true)
  }, [menu])

  function dismiss(e: ReactPointerEvent) {
    if (!(e.target as Element).closest('.popover,#sw,#size,#light')) setMenu(null)
  }
  // Runs before the button's own handler, so a dialog it opens has no button to refocus on close.
  // Links lose focus too, so typing Enter after a click plays the key instead of reopening the page.
  function blurButton(e: ReactMouseEvent) {
    if (e.detail) (e.target as Element).closest<HTMLElement>('button,a')?.blur()
  }

  return (
    <div onPointerDownCapture={dismiss} onClickCapture={blurButton}>
      <main id="room">
        <div id="stage" aria-label="Interactive 3D keyboard. Click a key or type on your keyboard.">
          <canvas id="scene" ref={canvas} />
        </div>
        {studio && spec && (
          <>
            <header>
              <div className="logo">
                <svg width="37" height="36" viewBox="0 0 37 36" fill="none" aria-hidden="true">
                  <g
                    stroke="currentColor"
                    strokeWidth="5.1"
                    strokeLinecap="round"
                    transform="translate(5 0) skewX(-9)"
                  >
                    <path d="M2.8 14v9m8-16v22m8-19v16m8-11v6" />
                  </g>
                </svg>
                Keytone
              </div>
              <Tabs
                recent={recent.tabs}
                current={spec.board.idx}
                onOpen={openLibrary}
                onSelect={select}
              />
              <Sound
                onInfo={() => {
                  studio.pause()
                  setMenu(null)
                  about.current!.showModal()
                }}
              />
            </header>
            <div className="touchHint" aria-hidden="true" hidden={view < 0}>
              Tap to play · Drag to rotate · Pinch to zoom
            </div>
            <footer>
              <Specs {...spec} studio={studio} menu={menu} toggle={toggle} />
              <Tools
                studio={studio}
                board={spec.board.id}
                view={view}
                light={light}
                hologram={hologram}
                night={night}
                setNight={setNight}
                menu={menu}
                toggle={toggle}
                toast={toast}
              />
              <div className="listen">
                <div id="meter" aria-hidden="true" ref={attachMeter}>
                  {bars.map((h, i) => (
                    <i key={i} data-h={h} />
                  ))}
                </div>
                <IconButton
                  id="type"
                  name="text"
                  label="Type your text"
                  onClick={() => {
                    studio.pause()
                    setMenu(null)
                    typist.current!.showModal()
                    typist.current!.querySelector('textarea')!.select()
                  }}
                />
                <button
                  id="play"
                  aria-label={demoLabel}
                  onClick={() => {
                    if (!playing) track('demo_played', { keyboard: spec.board.id })
                    studio.demo()
                  }}
                >
                  <span id="playIcon">
                    <Icon name={playing ? 'stop' : 'play'} />
                  </span>
                  <span id="playLabel">{playing ? 'Stop' : 'Play demo'}</span>
                </button>
              </div>
            </footer>
            <Tooltip />
          </>
        )}
        <div id="toast" role="status" className={message ? 'show' : ''}>
          {message}
        </div>
      </main>
      <Gallery dialog={catalog} current={spec?.board.idx} onSelect={select} />
      {spec && <About dialog={about} {...spec} />}
      {studio && spec && <Typist dialog={typist} studio={studio} keyboard={spec.board.id} />}
    </div>
  )
}
