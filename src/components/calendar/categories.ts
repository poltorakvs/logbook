export const categories = [
  { id: 'study', path: ['Study'], color: '#a5b4fc' },
  { id: 'maths', path: ['Study', 'Maths'], color: '#c4b5fd' },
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

export type SampleCategory = (typeof categories)[number]

export function matchesCategory(category: SampleCategory, filter?: SampleCategory) {
  return !filter || filter.path.every((segment, index) => category.path[index] === segment)
}

export function dateCircleBackground(colors: string[]) {
  const distinct = [...new Set(colors)]
  if (distinct.length < 2) return distinct[0]
  const bands = distinct.map((color, index) => `${color} ${index * 6}px ${(index + 1) * 6}px`)
  return `repeating-linear-gradient(135deg, ${bands.join(', ')})`
}
