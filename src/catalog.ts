import { boards, banks } from './layout.ts'
import type { SwitchType } from './types.ts'

const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u3400-\u9fff%]+/g, '')

export const catalog = boards.map((b, i) => {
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
        b.low || i < 2 ? 'low profile' : '',
        i === 2 ? '100%' : '',
        b.knob || !i ? 'knob' : '',
      ].join(' '),
    ),
  }
})

export type Entry = (typeof catalog)[number]
export interface BrandGroup {
  brand: string
  items: Entry[]
}

// Largest brands first, so that groups of the same width share rows in the gallery.
const size = (brand: string) => catalog.filter((b) => b.brand === brand).length
export const brands = [...new Set(catalog.map((b) => b.brand))].sort(
  (a, b) => size(b) - size(a) || a.localeCompare(b, 'en'),
)

export function search(query: string, tech: SwitchType | 'All') {
  const words = query.trim().split(/\s+/).map(clean)
  return catalog.filter(
    (b) => (tech === 'All' || b.tech === tech) && words.every((t) => b.query.includes(t)),
  )
}

export function groupByBrand(entries: Entry[]): BrandGroup[] {
  return brands
    .map((brand) => ({ brand, items: entries.filter((b) => b.brand === brand) }))
    .filter((group) => group.items.length)
}
