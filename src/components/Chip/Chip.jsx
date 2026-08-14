/* v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code */

import './Chip.css'

// La matricula en negritas como titulo y el nombre del Mentee como
// subtitulo. tone pinta el estado: neutral, matched (cruzado), resolved
// (ya trae telefono) y closed (historia).
export default function Chip({ uniId, name, tone = 'neutral', status, detail, onOpen, children }) {
  return (
    <li className="chip-item">
      <button
        className={`chip chip-${tone}`}
        onClick={onOpen}
        aria-label={`Ver los datos de ${uniId}, ${name}`}
      >
        <span className="chip-head">
          <span className="chip-id">{uniId}</span>
          {status && <span className="chip-status">{status}</span>}
        </span>
        <span className="chip-name">{name}</span>
        {detail && <span className="chip-detail">{detail}</span>}
      </button>
      {children && <div className="chip-actions">{children}</div>}
    </li>
  )
}
