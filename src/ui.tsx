import type { ComponentProps, MouseEvent } from 'react'

export const isMac = /Mac|iPhone|iPad/.test(navigator.platform)

const paths = {
  volume: (
    <>
      <path d="M11 4 5.5 9H2v6h3.5l5.5 5zM15 8a5.4 5.4 0 0 1 0 8M18 4.8a9.4 9.4 0 0 1 0 14.4" />
    </>
  ),
  muted: (
    <>
      <path d="M11 4 5.5 9H2v6h3.5l5.5 5zM16 9l6 6m-6 0 6-6" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9.25" />
      <path d="M12 11v5.2" />
      <circle cx="12" cy="7.7" r="1.15" fill="currentColor" stroke="none" />
    </>
  ),
  cube: (
    <>
      <path d="m12 2 9 5v10l-9 5-9-5V7zM3.3 7.2l8.7 5 8.7-5M12 12v10" />
    </>
  ),
  top: (
    <>
      <rect width="20" height="14" x="2" y="5" rx="2.8" />
      <path d="M5.7 9H7m4.3 0h1.3M17 9h1.3M6 12h2m3 0h2m3 0h2M9 15h6" />
    </>
  ),
  side: (
    <>
      <path d="M2 14.5 20.5 11q1.5-.3 1.5 1v4q0 1-1.5 1H3.4Q2 17 2 16zM5 10.5 4.8 9l4-.8.3 1.4m3.3-.6-.2-1.5 4-.8.3 1.5" />
    </>
  ),
  light: (
    <>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M2 12h2.2M19.8 12H22M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6m11 11 1.6 1.6m0-14.2-1.6 1.6m-11 11-1.6 1.6" />
    </>
  ),
  moon: (
    <>
      <path d="M20.5 14.2A8.7 8.7 0 0 1 9.8 3.5a8.7 8.7 0 1 0 10.7 10.7z" />
    </>
  ),
  hologram: (
    <>
      <path d="M7.5 20.5h9M9.5 17 3.5 4.5h17l-6 12.5M8.5 8.5h7M10 12h4" />
    </>
  ),
  reset: (
    <>
      <path d="M3.5 10.3a8.7 8.7 0 1 1 1.6 7.2M3.5 4.5v5.8h5.8" />
    </>
  ),
  expand: (
    <>
      <path d="M3.5 9V4.5q0-1 1-1H9M15 3.5h4.5q1 0 1 1V9M20.5 15v4.5q0 1-1 1H15M9 20.5H4.5q-1 0-1-1V15" />
    </>
  ),
  shrink: (
    <>
      <path d="M9 3v6H3M15 3v6h6M21 15h-6v6M9 21v-6H3" />
    </>
  ),
  text: (
    <>
      <path d="M4.5 7.5v-3h15v3M12 4.5v15M9 19.5h6" />
    </>
  ),
  play: (
    <>
      <path
        fill="currentColor"
        stroke="none"
        d="M5.5 4.9q0-2.9 2.7-1.45L20 10.4q2.7 1.6 0 3.2L8.2 20.55q-2.7 1.45-2.7-1.45z"
      />
    </>
  ),
  stop: (
    <>
      <rect x="4.3" y="4.3" width="15.4" height="15.4" rx="3" fill="currentColor" stroke="none" />
    </>
  ),
  chevron: (
    <>
      <path d="m6 9 6 6 6-6" />
    </>
  ),
  close: (
    <>
      <path d="m6 6 12 12M6 18 18 6" />
    </>
  ),
  github: (
    <>
      <path
        fill="currentColor"
        stroke="none"
        d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
      />
    </>
  ),
  x: (
    <>
      <path
        fill="currentColor"
        stroke="none"
        d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"
      />
    </>
  ),
  check: (
    <>
      <path d="m4 12 5 5L20 6" />
    </>
  ),
}
const icons = { ...paths, keyboard: paths.top }

export type IconName = keyof typeof icons | 'grid'

export function Icon({ name }: { name: IconName }) {
  if (name === 'grid')
    return (
      <svg
        width="17"
        height="17"
        viewBox="0 0 18 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.55"
        aria-hidden="true"
      >
        <rect x="1.5" y="1.5" width="5.7" height="5.7" rx="1.55" />
        <rect x="10.8" y="1.5" width="5.7" height="5.7" rx="1.55" />
        <rect x="1.5" y="10.8" width="5.7" height="5.7" rx="1.55" />
        <rect x="10.8" y="10.8" width="5.7" height="5.7" rx="1.55" />
      </svg>
    )
  return (
    <svg
      viewBox="0 0 24 24"
      width="21"
      height="21"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  )
}

interface IconButtonProps extends Omit<ComponentProps<'button'>, 'name'> {
  name: IconName
  label: string
}

export function IconButton({ name, label, className = '', ...props }: IconButtonProps) {
  return (
    <button className={'icon ' + className} aria-label={label} data-ico={name} {...props}>
      <Icon name={name} />
    </button>
  )
}

interface IconLinkProps extends ComponentProps<'a'> {
  name: IconName
  label: string
}

export function IconLink({ name, label, className = '', ...props }: IconLinkProps) {
  return (
    <a
      className={'icon ' + className}
      aria-label={label}
      target="_blank"
      rel="noreferrer"
      {...props}
    >
      <Icon name={name} />
    </a>
  )
}

export function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
  const dialog = event.currentTarget
  const r = dialog.getBoundingClientRect()
  const { clientX: x, clientY: y } = event
  if (event.target === dialog && (x < r.left || x > r.right || y < r.top || y > r.bottom))
    dialog.close()
}
