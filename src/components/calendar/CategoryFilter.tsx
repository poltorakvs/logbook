import { ChevronDown } from 'lucide-react'
import { toggleCategoryFilter, type CategoryOption } from './categories'

export function CategoryFilter({ categories, selected, onChange }: {
  categories: CategoryOption[]
  selected: string[]
  onChange: (ids: string[]) => void
}) {
  const single = selected.length === 1 ? categories.find(({ id }) => id === selected[0]) : undefined
  const label = single?.path.join(' / ') ??
    (selected.length ? selected.length + ' categories selected' : 'All Categories')

  return (
    <details className="category-toolbar">
      <summary>
        <span className="category-filter-label">Categories</span>
        <span className="category-filter-value">{label}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <fieldset>
        <legend className="sr-only">Filter calendar categories</legend>
        <div className="category-filter-options">
          {categories.map((category) => {
            const { id, name, path, color, lineage } = category
            const checked = lineage.some((ancestorId) => selected.includes(ancestorId))
            return (
              <label key={id}
                style={{ paddingInlineStart: Math.min(path.length - 1, 4) * 12 + 8 }}>
                <input type="checkbox" aria-label={path.join(' / ')} checked={checked}
                  onChange={() => onChange(toggleCategoryFilter(categories, selected, category))} />
                <span className="category-mark" style={{ backgroundColor: color }} />
                <span>{name}</span>
              </label>
            )
          })}
        </div>
        {selected.length > 0 && (
          <button className="today-button" type="button" onClick={() => onChange([])}>Clear filters</button>
        )}
      </fieldset>
    </details>
  )
}
