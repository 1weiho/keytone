import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { boards } from './layout.js'
import { start, mute, getVolume, setVolume, subscribeVolume, attachMeter } from './sound.js'
import { Tabs, Gallery } from './Gallery.jsx'
import { Specs, About, Choice } from './Specs.jsx'
import { Icon, IconButton } from './ui.jsx'

const lights = ['關閉', '觸發光波', '彩虹', '冰白']
const views = [
  ['cube', '立體視角'],
  ['top', '俯視'],
  ['side', '低角度'],
]
const bars = [3, 5, 8, 5, 13, 23, 15, 7, 14, 26, 34, 20, 10, 16, 8, 18, 26, 13, 7, 11, 6, 4, 3]

function Sound({ onInfo }) {
  const volume = useSyncExternalStore(subscribeVolume, getVolume)
  return (
    <div className="sound">
      <IconButton
        id="mute"
        name={volume ? 'volume' : 'muted'}
        label={volume ? '靜音' : '取消靜音'}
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
        aria-label="音量"
        style={{ '--v': volume * 100 + '%' }}
        onChange={(e) => {
          start()
          setVolume(+e.target.value / 100)
        }}
      />
      <span className="sep" />
      <IconButton id="info" label="操作與音源" name="info" onClick={onInfo} />
    </div>
  )
}

function Tools({ studio, view, light, menu, toggle, toast }) {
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
    if (document.body.classList.toggle('focus')) toast('點右下角退出專注模式')
  }

  return (
    <aside className="tools" aria-label="檢視工具">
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
        label={'背光・' + lights[light]}
        className={light >= 2 ? 'on' : ''}
        aria-expanded={menu === 'light'}
        onClick={() => toggle('light')}
      />
      <IconButton
        id="reset"
        name="reset"
        label="重設視角"
        onClick={() => {
          studio.reset()
          toast('已重設視角', 750)
        }}
      />
      <IconButton
        id="expand"
        name={expanded ? 'shrink' : 'expand'}
        label={expanded ? '退出全螢幕' : '全螢幕'}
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
  const [playing, setPlaying] = useState(false)
  const [view, setView] = useState(0)
  useEffect(() => {
    let active = true
    let engine
    async function mount() {
      const [{ createStudio }] = await Promise.all([
        import('./studio.js'),
        Promise.allSettled([
          document.fonts.load('550 38px Inter'),
          document.fonts.load('400 28px Zh'),
        ]),
      ])
      if (!active) return
      engine = createStudio(canvas.current, {
        toast,
        onPlaying: setPlaying,
        onLight: setLight,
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
      if (active) toast('無法載入鍵盤，請重新整理', 6000)
    })
    return () => {
      active = false
      engine?.destroy()
      document.body.classList.remove('focus')
    }
  }, [canvas, toast])
  return { studio, spec, recent, light, playing, view }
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
  const { studio, spec, recent, light, playing, view } = useStudio(canvas, toast)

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
        <div id="stage" aria-label="可旋轉的 3D 鍵盤，點選任一鍵帽或使用實體鍵盤試敲">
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
              點按試敲　·　拖曳旋轉　·　雙指縮放
            </div>
            <footer>
              <Specs {...spec} studio={studio} menu={menu} toggle={toggle} />
              <Tools
                studio={studio}
                view={view}
                light={light}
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
                <button id="play" onClick={studio.demo}>
                  <span id="playIcon">
                    <Icon name={playing ? 'stop' : 'play'} />
                  </span>
                  <span id="playLabel">{playing ? '停止試敲' : '自動試敲'}</span>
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
