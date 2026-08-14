// v3.0.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code

import { HiShoppingCart } from 'react-icons/hi2'
import { IoPeople, IoPersonCircleSharp } from 'react-icons/io5'

import './TabNav.css'

const TABS = [
  { key: 'mentees', label: 'Mentees', Icon: IoPeople },
  { key: 'market', label: 'Market', Icon: HiShoppingCart },
  { key: 'profile', label: 'Perfil', Icon: IoPersonCircleSharp },
]

export default function TabNav({ active, onChange }) {
  return (
    <nav className="tab-nav" aria-label="Secciones">
      {TABS.map(({ key, label, Icon }) => (
        <button
          key={key}
          className={`tab${key === active ? ' active' : ''}`}
          onClick={() => onChange(key)}
          aria-current={key === active ? 'page' : undefined}
        >
          <Icon className="tab-icon" aria-hidden="true"/>
          <span className="tab-label">{label}</span>
        </button>
      ))}
    </nav>
  )
}
