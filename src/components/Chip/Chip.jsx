// v2.1.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code

import { PiSealWarningBold } from 'react-icons/pi'

import { communityStyle } from '../../lib/communities.js'
import './Chip.css'

// La matrícula en negritas como título y el nombre del Mentee como
// subtítulo. tone pinta el estado: neutral, matched (cruzado), resolved
// (ya trae teléfono) y closed (historia).
//
// community es opcional. Cuando viene, tiñe el fondo y pinta un pill con el
// nombre; el color nunca va solo, siempre lleva su etiqueta al lado.
//
// flagged marca que alguien dijo que el dato no cuadra. No esconde el chip:
// solo lo señala hasta que su dueño lo corrija.
export default function Chip({ uniId, name, community, tone = 'neutral', status, detail, flagged = false, onOpen, children }) {
  const style = communityStyle(community)

  return (
    <li className="chip-item">
      <button
        className={`chip chip-${tone}${style ? ' has-community' : ''}${flagged ? ' chip-flagged' : ''}`}
        style={style}
        onClick={onOpen}
        aria-label={`Ver los datos de ${uniId}, ${name}`}
      >
        <span className="chip-head">
          <span className="chip-id">{uniId}</span>
          {flagged && (
            <span className="chip-flag">
              <PiSealWarningBold aria-hidden="true"/>
              Reportado
            </span>
          )}
          {status && <span className="chip-status">{status}</span>}
        </span>
        <span className="chip-name">{name}</span>
        {community && <span className="community-pill chip-community">{community}</span>}
        {detail && <span className="chip-detail">{detail}</span>}
      </button>
      {children && <div className="chip-actions">{children}</div>}
    </li>
  )
}
