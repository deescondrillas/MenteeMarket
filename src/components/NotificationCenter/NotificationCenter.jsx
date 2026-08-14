// v1.2.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code

import ChipDetail from '../ChipDetail/ChipDetail.jsx'
import Modal from '../Modal/Modal.jsx'
import './NotificationCenter.css'

const HEADLINE = {
  match: 'Match encontrado',
  closed: 'Interacción cerrada',
  rejected: 'Dato incorrecto',
  flagged: 'Dato reportado',
}

function explain(item) {
  if (item.type === 'match') {
    return item.i_am_requester
      ? 'Un Peer compartió el teléfono del Mentee que solicitaste.'
      : 'Un Peer solicitó el contacto que compartiste.'
  }
  if (item.type === 'closed') {
    return 'El otro Peer confirmó que ya tiene los datos. Los dos chips salieron del Market.'
  }
  // Sin remitente a propósito: el aviso sirve para revisar el dato, no para
  // saber con quién discutirlo.
  if (item.type === 'flagged') {
    return 'Un Peer indicó que los datos de esta publicación no son correctos. Revísala desde el Market para corregirla o eliminarla.'
  }
  return 'El Peer que lo solicitó marcó el teléfono como incorrecto. Tu publicación se retiró del Market.'
}

// La campana. Cada notificación trae ya resueltos los datos del otro Peer,
// que es justo lo que hace falta para escribirle por WhatsApp.
export default function NotificationCenter({ open, items, onClose, onCloseMatch }) {
  return (
    <Modal open={open} title="Notificaciones" onClose={onClose}>
      {items.length === 0 && (
        <p className="empty-state">
          No hay notificaciones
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
              menteeCommunity={item.mentee_community}
              menteePhone={item.type === 'rejected' ? null : item.mentee_phone}
              peerLabel={item.i_am_requester ? 'Peer que comparte el contacto' : 'Peer que lo solicita'}
              peerName={item.counterpart_name}
              peerUniId={item.counterpart_uni_id}
              peerPhone={item.counterpart_phone}
              peerCommunity={item.counterpart_community}
            >
              {item.type === 'match' && item.match_status === 'open' && (
                <button className="btn btn-primary" onClick={() => onCloseMatch(item)}>
                  Marcar como resuelto
                </button>
              )}
            </ChipDetail>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
