import { sections } from './sections'

export function Navigation({ active }: { active: (typeof sections)[number]['id'] }) {
  return (
    <nav className="navigation" aria-label="Main navigation">
      {sections.map(({ id, label, icon: Icon }) => (
        <a key={id} href={'#' + id} aria-current={active === id ? 'page' : undefined}>
          <Icon size={20} aria-hidden="true" />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  )
}
