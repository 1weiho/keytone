import { useRef } from 'react'
import { banks } from './layout.js'
import { Icon, IconButton, closeOnBackdrop } from './ui.jsx'

function Link({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener">
      {children}
    </a>
  )
}

function ProRecording() {
  return (
    <Link href="https://www.youtube.com/watch?v=SOaqNubYe8Q&t=375s">聽 One 3 Pro 原機試打</Link>
  )
}

function Recording({ bank }) {
  if (bank.startsWith('custom')) return '本機錄音，重新整理後清除。'
  return <Link href={banks[bank][4]}>{banks[bank][3]}</Link>
}

function Description({ board, bank }) {
  const note = bank.startsWith('custom')
    ? ''
    : board.idx === 2
      ? '兩種配列共用 One 3 SF 靜音紅軸實錄。'
      : board.idx === 1
        ? 'K3 Max 歐規版實錄，台灣注音配列。'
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

function Swatch({ id }) {
  const [name, , color] = banks[id]
  return (
    <>
      <i className="swatch" style={{ background: color }} />
      {name}
    </>
  )
}

export function Choice({ selected, onClick, children }) {
  return (
    <button className={selected ? 'selected' : ''} onClick={onClick}>
      {children}
      {selected && <Icon name="check" />}
    </button>
  )
}

export function Specs({ board, bank, studio, menu, toggle }) {
  const file = useRef(null)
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
          studio.importRecording(e.target.files[0])
          e.target.value = ''
        }}
      />
      <h1 id="model" className={title.length > 21 ? 'long' : title.length > 17 ? 'medium' : ''}>
        {title}
      </h1>
      <div className="sub">
        <button
          id="size"
          aria-label="鍵盤配列"
          disabled={!fit}
          aria-expanded={menu === 'size'}
          onClick={() => toggle('size')}
        >
          {board.size} 配列{fit && <Icon name="chevron" />}
        </button>
        <span className="dot">·</span>
        <button
          id="sw"
          aria-label="軸體與聲音"
          aria-expanded={menu === 'sound'}
          onClick={() => toggle('sound')}
        >
          <Swatch id={bank} />
          <Icon name="chevron" />
        </button>
        <span id="similar" hidden={!fit || bank.startsWith('custom')}>
          近似音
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
              {full ? '100%　108 鍵' : '60%　61 鍵'}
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
                toggle(null)
              }}
            >
              <Swatch id={id} />
              <small>{banks[id][1]}</small>
            </Choice>
          ))}
          <Choice
            onClick={() => {
              file.current.click()
              toggle(null)
            }}
          >
            匯入敲擊錄音<small>僅限本機</small>
          </Choice>
          <Description board={board} bank={bank} />
        </div>
      )}
    </section>
  )
}

export function About({ dialog, board, bank }) {
  const note =
    board.idx === 2
      ? '兩種配列採用同系列的 One 3 SF 近似。'
      : board.idx === 1
        ? '音源來自 ISO 版。'
        : board.id === 'glorious'
          ? '錄音標籤與評測內文對軸名的描述有出入，採用機械軸試聽。'
          : board.idx > 2
            ? '錄音所用的地區配列與配色可能不同。'
            : ''
  return (
    <dialog id="about" ref={dialog} onClick={closeOnBackdrop}>
      <div className="top">
        <h2>試敲指南</h2>
        <IconButton name="close" label="關閉" id="close" onClick={() => dialog.current.close()} />
      </div>
      <div className="instructions">
        <div>
          <span data-ico="keyboard">
            <Icon name="keyboard" />
          </span>
          <p>直接打字或點按鍵帽。按住時鍵帽會下沉，放開時回彈。部分系統快捷鍵由瀏覽器保留。</p>
        </div>
        <div>
          <span data-ico="cube">
            <Icon name="cube" />
          </span>
          <p>拖曳可旋轉，滾輪或雙指可縮放。按右鍵拖曳或用雙指移動，雙擊空白處可重設視角。</p>
        </div>
        <div>
          <span data-ico="volume">
            <Icon name="volume" />
          </span>
          <p>
            用「自動試敲」比較相同打字節奏。也可以點鍵盤庫中的喇叭快速試聽。拖曳圓形旋鈕可調整音量。
          </p>
        </div>
      </div>

      <section className="sources">
        <h3>模型與聲音</h3>
        <div id="source">
          <p>
            <Link href={board.link}>
              {board.brand} {board.name}
            </Link>{' '}
            ・ {board.color} ・ {board.keyCount} 鍵
          </p>
          <p>
            {board.widthMM || board.width} × {board.depthMM || board.depth} mm
          </p>
          <p>
            {bank.startsWith('custom') ? (
              '使用自訂錄音，未上傳音檔。'
            ) : (
              <>
                採樣自 <Recording bank={bank} />，{banks[bank][0]}。{note}
              </>
            )}
            {board.idx === 2 && <ProRecording />}
          </p>
        </div>
      </section>
      <p className="footnote">
        模型參考公開照片與尺寸，鍵位、配色及裝飾為近似重建。錄音經切片與音量調整，按鍵音依鍵位分配，不代表每顆鍵的個別實測。不同錄音環境的音量無法直接比較。
      </p>
    </dialog>
  )
}
