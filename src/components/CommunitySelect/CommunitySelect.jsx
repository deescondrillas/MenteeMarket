// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { COMMUNITIES, COMMUNITY_NAMES } from '../../lib/communities.js'
import './CommunitySelect.css'

export default function CommunitySelect({ id, value, onChange, label = 'Comunidad', note }) {
  const color = COMMUNITIES[value]

  return (
    <div className="field community-field">
      <label htmlFor={id}>{label}</label>
      <div className="community-input" style={color ? { '--c': color } : undefined}>
        <span className="community-dot" aria-hidden="true"/>
        <select id={id} value={value ?? ''} onChange={(event) => onChange(event.target.value)}>
          <option value="">Sin comunidad</option>
          {COMMUNITY_NAMES.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </select>
      </div>
      {note && <span className="field-note">{note}</span>}
    </div>
  )
}
