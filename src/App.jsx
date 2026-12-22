import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { boards } from './layout.js'
import { start, mute, getVolume, setVolume, subscribeVolume, attachMeter } from './sound.js'
import { Tabs, Gallery } from './Gallery.jsx'
import { Specs, About, Choice } from './Specs.jsx'
import { Icon, IconButton } from './ui.jsx'

const lights = ['Off', 'Ripple', 'Rainbow', 'Cool white']
const views = [
  ['cube', '3D view'],
  ['top', 'Top view'],
  ['side', 'Low angle'],
]
const bars = [3, 5, 8, 5, 13, 23, 15, 7, 14, 26, 34, 20, 10, 16, 8, 18, 26, 13, 7, 11, 6, 4, 3]

function Sound({ onInfo }) {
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
        style={{ '--v': volume * 100 + '%' }}
        onChange={(e) => {
          start()
          setVolume(+e.target.value / 100)
        }}
      />
      <span className="sep" />
      <IconButton id="info" label="Controls and sound sources" name="info" onClick={onInfo} />
    </div>
  )
}

function Tools({ studio, view, light, hologram, menu, toggle, toast }) {
  const [expanded, setExpanded] = useState(false)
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
        label={'Backlight: ' + lights[light]}
        className={light >= 2 ? 'on' : ''}
        aria-expanded={menu === 'light'}
        onClick={() => toggle('light')}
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
          {lights.map((name, i) => (
            <Choice
              key={name}
              selected={light === i}
              onClick={() => {
                studio.setLight(i)
                toggle(null)
              }}
            >
              {name}
            </Choice>
          ))}
        </div>
      )}
    </aside>
  )
}

function Tooltip() {
  const tip = useRef(null)
  useEffect(() => {
    const node = tip.current
    let timer
    function hide() {
      clearTimeout(timer)
      node.hidden = true
    }
    function show(e) {
      const button = e.target.closest('.tools>.icon,.sound .icon')
      if (!button || button.contains(e.relatedTarget) || e.pointerType !== 'mouse') return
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
    function leave(e) {
      if (!e.target.closest('.icon')?.contains(e.relatedTarget)) hide()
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

function useStudio(canvas, toast) {
  const [studio, setStudio] = useState(null)
  const [spec, setSpec] = useState(null)
  const [recent, setRecent] = useState([0, 1, 2])
  const [light, setLight] = useState(1)
  const [hologram, setHologram] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [view, setView] = useState(0)
  useEffect(() => {
    let active = true
    let engine
    async function mount() {
      const [{ createStudio }] = await Promise.all([
        import('./studio.js'),
        document.fonts.load('550 38px Inter').catch(() => []),
      ])
      if (!active) return
      engine = createStudio(canvas.current, {
        toast,
        onPlaying: setPlaying,
        onLight: setLight,
        onHologram: setHologram,
        onView: setView,
        onSpec(board, bank) {
          setSpec({ board, bank })
          setRecent((prev) => (prev.includes(board.idx) ? prev : [board.idx, ...prev.slice(0, 2)]))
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

export default function App() {
  const canvas = useRef(null)
  const catalog = useRef(null)
  const about = useRef(null)
  const timer = useRef()
  const [message, setMessage] = useState('')
  const [menu, setMenu] = useState(null)
  const toggle = (name) => setMenu((old) => (old === name ? null : name))
  const toast = useCallback((text, ms = 1300) => {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = setTimeout(() => setMessage(''), ms)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  const { studio, spec, recent, light, hologram, playing, view } = useStudio(canvas, toast)
  const demoLabel = playing ? 'Stop demo' : 'Play demo'

  const select = useCallback(
    (i) => {
      setMenu(null)
      studio.select(i)
      const hash = '#' + boards[i].id
      if (location.hash !== hash) history.replaceState(null, '', hash)
    },
    [studio],
  )

  const openLibrary = useCallback(() => {
    setMenu(null)
    studio.pause()
    const dialog = catalog.current
    if (!dialog.open) dialog.showModal()
    if (matchMedia('(pointer:fine)').matches) {
      const search = dialog.querySelector('input')
      search.focus({ preventScroll: true })
      search.select()
    } else dialog.querySelector('#dismiss').focus({ preventScroll: true })
  }, [studio])

  useEffect(() => {
    if (!studio) return
    function fromURL() {
      const id = location.hash.slice(1)
      select(
        Math.max(
          0,
          boards.findIndex((b) => b.id === id),
        ),
      )
      if (id === 'library') openLibrary()
    }
    fromURL()
    window.addEventListener('hashchange', fromURL)
    return () => window.removeEventListener('hashchange', fromURL)
  }, [studio, select, openLibrary])

  useEffect(() => {
    if (!menu) return
    function escape(e) {
      if (e.code === 'Escape') {
        e.preventDefault()
        setMenu(null)
      }
    }
    window.addEventListener('keydown', escape, true)
    return () => window.removeEventListener('keydown', escape, true)
  }, [menu])

  function dismiss(e) {
    if (!e.target.closest('.popover,#sw,#size,#light')) setMenu(null)
  }
  function blurButton(e) {
    if (e.detail) e.target.closest('button')?.blur()
  }

  return (
    <div onPointerDownCapture={dismiss} onClick={blurButton}>
      <main id="room">
        <div id="stage" aria-label="Interactive 3D keyboard. Click a key or type on your keyboard.">
          <canvas id="scene" ref={canvas} />
        </div>
        {spec && (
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
                recent={recent}
                current={spec.board.idx}
                onOpen={openLibrary}
                onSelect={select}
              />
              <Sound
                onInfo={() => {
                  studio.pause()
                  setMenu(null)
                  about.current.showModal()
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
                view={view}
                light={light}
                hologram={hologram}
                menu={menu}
                toggle={toggle}
                toast={toast}
              />
              <div className="listen">
                <div id="meter" aria-hidden="true" ref={attachMeter}>
                  {bars.map((h, i) => (
                    <i key={i} data-h={h} style={{ height: h }} />
                  ))}
                </div>
                <button id="play" aria-label={demoLabel} onClick={studio.demo}>
                  <span id="playIcon">
                    <Icon name={playing ? 'stop' : 'play'} />
                  </span>
                  <span id="playLabel">{demoLabel}</span>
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
    </div>
  )
}
