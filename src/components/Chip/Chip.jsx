// v2.3.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code

import { PiSealWarningBold } from 'react-icons/pi'

import { communityStyle } from '../../lib/communities.js'
import './Chip.css'

// La matrícula en negritas como título y el nombre del Mentee como
// subtítulo. tone pinta el estado: neutral, matched (cruzado), resolved
// (ya trae teléfono) y closed (historia).
//
// community es opcional. Cuando viene, ES el color del chip: tiñe fondo y
// borde, sin pill con el nombre al lado. El nombre no se pierde — va en el
// aria-label y en el title, y el detalle lo trae escrito al abrirlo.
//
// flagged marca que alguien dijo que el dato no cuadra. No esconde el chip:
// solo lo señala hasta que su dueño lo corrija.
//
// tool es la acción sobre la publicación — editar la propia, reportar la
// ajena — y va en la esquina, encima del chip. Vive fuera del <button> a
// propósito: un botón dentro de otro no es HTML válido.
export default function Chip({ uniId, name, community, tone = 'neutral', status, detail, flagged = false, tool, onOpen, children }) {
  const style = communityStyle(community)

  // --c vive en el <li> y no en el <button>: el botón de la esquina es
  // hermano del chip, no hijo, y también se pinta con la comunidad.
  return (
    <li className={`chip-item${style ? ' has-community' : ''}`} style={style}>
      <button
        className={`chip chip-${tone}${flagged ? ' chip-flagged' : ''}${tool ? ' has-tool' : ''}`}
        onClick={onOpen}
        title={community || undefined}
        aria-label={`Ver los datos de ${uniId}, ${name}${community ? `, comunidad ${community}` : ''}`}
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
        {detail && <span className="chip-detail">{detail}</span>}
      </button>
      {tool && <div className="chip-tool">{tool}</div>}
      {children && <div className="chip-actions">{children}</div>}
    </li>
  )
}
