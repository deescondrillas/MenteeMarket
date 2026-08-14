// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import './TabNav.css'

const TABS = [
  { key: 'market', label: 'Market' },
  { key: 'mentees', label: 'Mis mentees' },
  { key: 'profile', label: 'Perfil' },
]

export default function TabNav({ active, onChange }) {
  return (
    <nav className="tab-nav" aria-label="Secciones">
      {TABS.map((tab) => (
        <button
          key={tab.key}
          className={`tab${tab.key === active ? ' active' : ''}`}
          onClick={() => onChange(tab.key)}
          aria-current={tab.key === active ? 'page' : undefined}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  )
}
