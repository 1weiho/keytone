import { boards } from './layout.ts'

const KEY = 'keytone-recent'

export interface Recent {
  // Board indexes in the order they are shown.
  tabs: number[]
  // The same boards, last used first.
  used: number[]
}

export const initial: Recent = { tabs: [0, 1, 2], used: [0, 1, 2] }

// A board that has no tab takes the place of the least recently used one.
export function markUsed(recent: Recent, index: number): Recent {
  const { tabs, used } = recent
  if (used[0] === index) return recent
  if (tabs.includes(index)) return { tabs, used: [index, ...used.filter((i) => i !== index)] }
  const oldest = used.at(-1)
  return {
    tabs: tabs.map((i) => (i === oldest ? index : i)),
    used: [index, ...used.slice(0, -1)],
  }
}

// Stored by ID, because indexes shift when boards are added.
export function serialize({ tabs, used }: Recent) {
  const ids = (list: number[]) => list.map((i) => boards[i].id)
  return JSON.stringify({ tabs: ids(tabs), used: ids(used) })
}

export function parse(text: string | null): Recent {
  try {
    const data = JSON.parse(text!)
    const indexes = (ids: unknown[]) => ids.map((id) => boards.findIndex((b) => b.id === id))
    const tabs = indexes(data.tabs)
    const used = indexes(data.used)
    const valid =
      tabs.length === initial.tabs.length &&
      used.length === tabs.length &&
      new Set(tabs).size === tabs.length &&
      !tabs.includes(-1) &&
      tabs.every((i) => used.includes(i))
    return valid ? { tabs, used } : initial
  } catch {
    return initial
  }
}

export function loadRecent() {
  try {
    return parse(localStorage.getItem(KEY))
  } catch {
    return initial
  }
}

export function saveRecent(recent: Recent) {
  try {
    localStorage.setItem(KEY, serialize(recent))
  } catch {
    // Storage can be blocked or full. The tabs still work until the page is reloaded.
  }
}
