import { useRef, type ReactNode, type RefObject } from 'react'
import { banks } from './layout.ts'
import { track } from './analytics.ts'
import { Icon, IconButton, closeOnBackdrop } from './ui.tsx'
import type { Studio } from './studio.ts'
import type { Spec } from './types.ts'

export type Menu = 'light' | 'size' | 'sound' | null
export interface Selection {
  board: Spec
  bank: string
}

function Link({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener">
      {children}
    </a>
  )
}

function ProRecording() {
  return (
    <Link href="https://www.youtube.com/watch?v=SOaqNubYe8Q&t=375s">
      Hear the original One 3 Pro
    </Link>
  )
}

function Recording({ bank }: { bank: string }) {
  if (bank.startsWith('custom'))
    return 'This recording stays on your device and clears when you reload.'
  return <Link href={banks[bank][4]}>{banks[bank][3]}</Link>
}

function Description({ board, bank }: Selection) {
  const note = bank.startsWith('custom')
    ? ''
    : board.idx === 2
      ? 'Both layouts use a One 3 SF recording with MX Silent Red switches.'
      : board.idx === 1
        ? 'Recorded on a K3 Max with an ISO layout.'
        : board.idx > 2
          ? board.tech + ' · ' + board.color
          : ''
  return (
    <div className="desc">
      {note && (
        <>
          {note}
          <br />
        </>
      )}
      <Recording bank={bank} />
      {board.idx === 2 && (
        <>
          <br />
          <ProRecording />
        </>
      )}
    </div>
  )
}

function Swatch({ id }: { id: string }) {
  const [name, , color] = banks[id]
  return (
    <>
      <i className="swatch" style={{ background: color }} />
      {name}
    </>
  )
}

interface ChoiceProps {
  selected?: boolean
  onClick: () => void
  children: ReactNode
}

export function Choice({ selected, onClick, children }: ChoiceProps) {
  return (
    <button className={selected ? 'selected' : ''} onClick={onClick}>
      {children}
      {selected && <Icon name="check" />}
    </button>
  )
}

interface SpecsProps extends Selection {
  studio: Studio
  menu: Menu
  toggle: (name: Menu) => void
}

export function Specs({ board, bank, studio, menu, toggle }: SpecsProps) {
  const file = useRef<HTMLInputElement>(null)
  const title = board.brand + ' ' + board.name
  const fit = board.idx === 2
  return (
    <section className="spec">
      <input
        id="localAudio"
        type="file"
        accept="audio/*,.wav,.mp3,.m4a"
        ref={file}
        hidden
        onChange={(e) => {
          studio.importRecording(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <h1 id="model" className={title.length > 21 ? 'long' : title.length > 17 ? 'medium' : ''}>
        {title}
      </h1>
      <div className="sub">
        <button
          id="size"
          aria-label={`Keyboard layout: ${board.size}`}
          disabled={!fit}
          aria-expanded={menu === 'size'}
          onClick={() => toggle('size')}
        >
          {board.size} layout{fit && <Icon name="chevron" />}
        </button>
        <span className="dot">·</span>
        <button
          id="sw"
          aria-label={`Switch and sound: ${banks[bank][0]}`}
          aria-expanded={menu === 'sound'}
          onClick={() => toggle('sound')}
        >
          <Swatch id={bank} />
          <Icon name="chevron" />
        </button>
        <span id="similar" hidden={!fit || bank.startsWith('custom')}>
          Similar sound
        </span>
      </div>
      {menu === 'size' && (
        <div className="popover" id="choices">
          {[false, true].map((full) => (
            <Choice
              key={String(full)}
              selected={full === (board.size === '100%')}
              onClick={() => {
                studio.setFull(full)
                toggle(null)
              }}
            >
              {full ? '100% · 108 keys' : '60% · 61 keys'}
            </Choice>
          ))}
        </div>
      )}
      {menu === 'sound' && (
        <div className="popover" id="choices">
          {board.banks.map((id) => (
            <Choice
              key={id}
              selected={bank === id}
              onClick={() => {
                studio.setBank(id)
                track('sound_selected', { keyboard: board.id, sound: id })
                toggle(null)
              }}
            >
              <Swatch id={id} />
              <small>{banks[id][1]}</small>
            </Choice>
          ))}
          <Choice
            onClick={() => {
              file.current!.click()
              toggle(null)
            }}
          >
            Import recording<small>Local only</small>
          </Choice>
          <Description board={board} bank={bank} />
        </div>
      )}
    </section>
  )
}

interface AboutProps extends Selection {
  dialog: RefObject<HTMLDialogElement | null>
}

export function About({ dialog, board, bank }: AboutProps) {
  const note =
    board.idx === 2
      ? 'Both layouts use the One 3 SF as a close match.'
      : board.idx === 1
        ? 'Recorded on the ISO model.'
        : board.id === 'raycast'
          ? 'Cut from the switch sound preview on the Raycast product page.'
          : board.id === 'glorious'
          ? 'The recording label and the review disagree on the switch name. This preview uses the mechanical switch sample.'
          : board.idx > 2
            ? 'The recorded keyboard may have a different layout or color.'
            : ''
  return (
    <dialog id="about" ref={dialog} onClick={closeOnBackdrop}>
      <div className="top">
        <h2>Quick guide</h2>
        <IconButton
          name="close"
          label="Close guide"
          id="close"
          onClick={() => dialog.current!.close()}
        />
      </div>
      <div className="instructions">
        <div>
          <span data-ico="keyboard">
            <Icon name="keyboard" />
          </span>
          <p>
            Type or tap a key. Hold it down and release it to see it spring back. Your browser may
            reserve some shortcuts.
          </p>
        </div>
        <div>
          <span data-ico="cube">
            <Icon name="cube" />
          </span>
          <p>
            Drag to rotate. Scroll or pinch to zoom. Drag with the right mouse button or two fingers
            to pan. Double-click an empty area to reset the view.
          </p>
        </div>
        <div>
          <span data-ico="volume">
            <Icon name="volume" />
          </span>
          <p>
            Select <strong>Play demo</strong> to compare keyboards at the same typing speed, or the
            text button beside it to have your own text typed. Press Escape to stop. Tap a speaker in
            the library for a quick preview. On models with a knob, drag it to adjust the volume.
          </p>
        </div>
      </div>

      <section className="sources">
        <h3>Keyboard and sound sources</h3>
        <div id="source">
          <p>
            <Link href={board.link}>
              {board.brand} {board.name}
            </Link>{' '}
            · {board.color} · {board.keyCount} keys
          </p>
          <p>
            {board.widthMM || board.width} × {board.depthMM || board.depth} mm
          </p>
          <p>
            {bank.startsWith('custom') ? (
              'Your custom recording stays on this device.'
            ) : (
              <>
                {banks[bank][0]} sample from <Recording bank={bank} />. {note}
              </>
            )}
            {board.idx === 2 && (
              <>
                <br />
                <ProRecording />
              </>
            )}
          </p>
        </div>
      </section>
      <p className="footnote">
        The 3D models approximate the layouts, colors, and details shown in public photos and
        specifications. Keys share samples cut from recordings and adjusted for volume. Recording
        conditions vary, so playback volume does not reflect how loud each keyboard is in person.
      </p>
      <p className="credit">
        Crafted with 🤍 by <Link href="https://1wei.dev/">Yiwei</Link>.
      </p>
    </dialog>
  )
}
