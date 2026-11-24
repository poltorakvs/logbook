import type { CustomField } from '../../core/fields.ts'

const defaults = [
  { id: 'study', path: ['Study'], color: '#a5b4fc' },
  { id: 'maths', path: ['Study', 'Maths'], color: '#5eead4' },
  { id: 'linear-algebra', path: ['Study', 'Maths', 'Linear algebra'], color: '#a5b4fc' },
  { id: 'analysis', path: ['Study', 'Maths', 'Analysis'], color: '#c4b5fd' },
  { id: 'physics', path: ['Study', 'Physics'], color: '#7dd3fc' },
  { id: 'programming', path: ['Study', 'Programming'], color: '#f9a8d4' },
  { id: 'training', path: ['Training'], color: '#6ee7b7' },
  { id: 'gym', path: ['Training', 'Gym'], color: '#6ee7b7' },
  { id: 'running', path: ['Training', 'Running'], color: '#bef264' },
  { id: 'personal', path: ['Personal'], color: '#fcd38d' },
  { id: 'reading', path: ['Personal', 'Reading'], color: '#fcd38d' },
  { id: 'journal', path: ['Personal', 'Journal'], color: '#fdba74' },
] as const

export interface Category {
  id: string
  parentId: string | null
  name: string
  color: string
  icon?: string
  description?: string
  inheritColor?: boolean
  order?: number
  fields?: CustomField[]
}

export type CategoryOption = Category & { ownColor: string; path: string[]; lineage: string[] }

export function categoryRecords(saved: Category[]) {
  const records = new Map<string, Category>(defaults.map(({ id, path, color }, order) => [
    id, { id, order, name: path.at(-1)!, color, parentId: defaults.find((item) =>
      item.path.length === path.length - 1 && item.path.every((name, i) => name === path[i]))?.id ?? null },
  ]))
  for (const category of saved) {
    records.set(category.id, { ...category, order: category.order ?? records.get(category.id)?.order })
  }
  return [...records.values()]
}

export function categoryOptions(records: Category[]) {
  const byId = new Map(records.map((item) => [item.id, item]))
  const sorted = [...records].sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity))
  const options = sorted.map((item): CategoryOption => {
    const ancestry = [item]
    let parent = item.parentId ? byId.get(item.parentId) : undefined
    while (parent && !ancestry.includes(parent)) {
      ancestry.unshift(parent)
      parent = parent.parentId ? byId.get(parent.parentId) : undefined
    }
    return {
      ...item,
      ownColor: item.color,
      color: [...ancestry].reverse().find((category) => !category.inheritColor || !category.parentId)?.color ?? item.color,
      path: ancestry.map(({ name }) => name),
      lineage: ancestry.map(({ id }) => id),
    }
  })
  const children = new Map<string | null, CategoryOption[]>()
  for (const option of options) {
    const siblings = children.get(option.parentId) ?? []
    siblings.push(option)
    children.set(option.parentId, siblings)
  }
  function branch(parentId: string | null): CategoryOption[] {
    return (children.get(parentId) ?? []).flatMap((option) => [option, ...branch(option.id)])
  }
  return branch(null)
}

export function matchesCategories(category: CategoryOption | undefined, selectedIds: string[]) {
  return selectedIds.length === 0 || selectedIds.some((id) => category?.lineage.includes(id))
}

export function toggleCategoryFilter(categories: CategoryOption[], selected: string[], category: CategoryOption) {
  const { id, lineage } = category
  const coveringIndex = lineage.findIndex((ancestorId) => selected.includes(ancestorId))
  const subtree = new Set(categories.filter((item) => item.lineage.includes(id)).map((item) => item.id))
  const remaining = selected.filter((selectedId) => !subtree.has(selectedId) && !lineage.includes(selectedId))
  if (coveringIndex === -1) return [...remaining, id]

  // Replace the covering parent with sibling branches along the path to the exclusion.
  const siblings = categories.filter((item) => {
    const pathIndex = item.lineage.length - 1
    return pathIndex > coveringIndex && pathIndex < lineage.length &&
      item.parentId === lineage[pathIndex - 1] && item.id !== lineage[pathIndex]
  })
  return [...new Set([...remaining, ...siblings.map((item) => item.id)])]
}
export function dateCircleBackground(colors: string[]) {
  const distinct = [...new Set(colors)]
  if (distinct.length < 2) return distinct[0]
  const bands = distinct.map((color, index) => `${color} ${index * 6}px ${(index + 1) * 6}px`)
  return `repeating-linear-gradient(135deg, ${bands.join(', ')})`
}
