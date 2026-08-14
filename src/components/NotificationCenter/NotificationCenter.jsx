// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import ChipDetail from '../ChipDetail/ChipDetail.jsx'
import Modal from '../Modal/Modal.jsx'
import './NotificationCenter.css'

const HEADLINE = {
  match: 'Cruce encontrado',
  closed: 'Interaccion cerrada',
  rejected: 'El dato no era correcto',
}

function explain(item) {
  if (item.type === 'match') {
    return item.i_am_requester
      ? 'Alguien tiene el telefono del Mentee que buscabas.'
      : 'Alguien esta buscando al Mentee que ofreciste.'
  }
  if (item.type === 'closed') {
    return 'El otro Peer confirmo que ya tiene los datos. Los dos chips salieron del market.'
  }
  return 'El Peer que lo pedia marco el telefono como incorrecto. Tu oferta se retiro del market.'
}

// La campana. Cada notificacion trae ya resueltos los datos del otro Peer,
// que es justo lo que hace falta para escribirle por WhatsApp.
export default function NotificationCenter({ open, items, onClose, onCloseMatch }) {
  return (
    <Modal open={open} title="Notificaciones" onClose={onClose}>
      {items.length === 0 && (
        <p className="empty-state">
          Todavia no hay nada. Aqui te avisamos en cuanto un chip tuyo se cruce con otro.
        </p>
      )}

      <ul className="notif-list">
        {items.map((item) => (
          <li key={item.id} className={`notif notif-${item.type}${item.read_at ? '' : ' notif-unread'}`}>
            <p className="notif-head">
              {HEADLINE[item.type]}
              <span className="notif-mentee">{item.mentee_uni_id}</span>
            </p>
            <p className="notif-text">{explain(item)}</p>

            <ChipDetail
              menteeUniId={item.mentee_uni_id}
              menteeName={item.mentee_name}
              menteePhone={item.type === 'rejected' ? null : item.mentee_phone}
              peerLabel={item.i_am_requester ? 'Peer que lo ofrecio' : 'Peer que lo pedia'}
              peerName={item.counterpart_name}
              peerUniId={item.counterpart_uni_id}
              peerPhone={item.counterpart_phone}
            >
              {item.type === 'match' && item.match_status === 'open' && (
                <button className="btn btn-primary" onClick={() => onCloseMatch(item)}>
                  Ya tengo los datos
                </button>
              )}
            </ChipDetail>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
