import type { FormEvent, KeyboardEvent, RefObject } from 'react'
import { track } from './analytics.ts'
import { Icon, IconButton, closeOnBackdrop, isMac } from './ui.tsx'
import type { Studio } from './studio.ts'

interface TypistProps {
  dialog: RefObject<HTMLDialogElement | null>
  studio: Studio
  keyboard: string
}

// Takes a piece of text for the keyboard to type by itself.
export function Typist({ dialog, studio, keyboard }: TypistProps) {
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const field = e.currentTarget.querySelector('textarea')!
    field.setCustomValidity('')
    if (!field.reportValidity()) return
    if (studio.type(field.value)) {
      dialog.current!.close()
      track('text_typed', { keyboard })
      return
    }
    field.setCustomValidity('This keyboard can only type English letters, numbers, and symbols.')
    field.reportValidity()
  }
  function shortcut(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== 'Enter' || !(isMac ? e.metaKey : e.ctrlKey) || e.nativeEvent.isComposing) return
    e.preventDefault()
    e.currentTarget.form!.requestSubmit()
  }
  return (
    <dialog id="typist" ref={dialog} aria-labelledby="typist-title" onClick={closeOnBackdrop}>
      <div className="top">
        <h2 id="typist-title">Type your text</h2>
        <IconButton
          name="close"
          label="Close"
          className="close"
          onClick={() => dialog.current!.close()}
        />
      </div>
      <form noValidate onSubmit={submit}>
        {/* The class keeps analytics away from the text. */}
        <textarea
          className="ph-no-capture"
          aria-label="Text to type"
          placeholder="Type or paste some text, and the keyboard will type it for you."
          rows={6}
          required
          spellCheck={false}
          onInput={(e) => e.currentTarget.setCustomValidity('')}
          onKeyDown={shortcut}
        />
        <button type="submit" className="start">
          <Icon name="play" />
          Start typing
        </button>
      </form>
    </dialog>
  )
}
