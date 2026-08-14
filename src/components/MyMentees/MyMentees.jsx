// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { useState } from 'react'

import { closeMatch, rejectMatch } from '../../services/listings.js'
import ChipDetail from '../ChipDetail/ChipDetail.jsx'
import Chip from '../Chip/Chip.jsx'
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog.jsx'
import Modal from '../Modal/Modal.jsx'
import './MyMentees.css'

// Estos chips no desaparecen nunca: son la historia de cada Mentee que has
// pedido. Azul cuando ya traen telefono, gris mientras sigues buscando.
function toneFor(item) {
  if (item.mentee_phone) return 'resolved'
  return item.listing_status === 'closed' ? 'closed' : 'neutral'
}

function statusFor(item) {
  if (item.match_status === 'open') return 'Cruzado'
  if (item.match_status === 'closed') return 'Resuelto'
  return 'Sigo buscando'
}

export default function MyMentees({ myMentees, loading, onChanged }) {
  const [detail, setDetail] = useState(null)
  const [closing, setClosing] = useState(null)
  const [rejecting, setRejecting] = useState(null)

  const afterChange = async () => {
    setDetail(null)
    await onChanged()
  }

  return (
    <>
      <div className="view-pad">
        <h2 className="section-title">Mis mentees</h2>
        <p className="hint">
          Cada Mentee que has pedido. El chip se queda aqui para siempre y se
          pone azul con su telefono cuando alguien lo ofrece.
        </p>

        {loading && <p className="empty-state">Cargando...</p>}

        {!loading && myMentees.length === 0 && (
          <p className="empty-state">
            Aun no has pedido a ningun Mentee. Publica uno desde el Market con
            el boton +.
          </p>
        )}

        <ul className="chip-list">
          {myMentees.map((item) => (
            <Chip
              key={item.listing_id}
              uniId={item.mentee_uni_id}
              name={item.mentee_name}
              tone={toneFor(item)}
              status={statusFor(item)}
              detail={item.mentee_phone}
              onOpen={() => setDetail(item)}
            >
              {item.match_status === 'open' && (
                <>
                  <button className="btn-small" onClick={() => setClosing(item)}>Ya tengo los datos</button>
                  <button className="btn-small btn-small-danger" onClick={() => setRejecting(item)}>
                    El dato no servia
                  </button>
                </>
              )}
            </Chip>
          ))}
        </ul>
      </div>

      <Modal open={Boolean(detail)} title="Tu Mentee" onClose={() => setDetail(null)}>
        {detail && (
          <ChipDetail
            menteeUniId={detail.mentee_uni_id}
            menteeName={detail.mentee_name}
            menteePhone={detail.mentee_phone}
            peerLabel="Peer que lo ofrecio"
            peerName={detail.offer_peer_name}
            peerUniId={detail.offer_peer_uni_id}
            peerPhone={detail.offer_peer_phone}
          >
            {!detail.mentee_phone && (
              <p className="hint">
                Sigue publicado en el Market. Te avisamos en cuanto alguien lo ofrezca.
              </p>
            )}
            {detail.match_status === 'open' && (
              <>
                <button className="btn btn-primary" onClick={() => setClosing(detail)}>
                  Ya tengo los datos
                </button>
                <button className="btn btn-danger" onClick={() => setRejecting(detail)}>
                  El dato no servia
                </button>
              </>
            )}
          </ChipDetail>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(closing)}
        title="Cerrar interaccion"
        question="Seguro que quieres cerrar esta interaccion?"
        detail="Los dos chips salen del Market. Este se queda aqui con el telefono."
        confirmLabel="Si, ya los tengo"
        onConfirm={async () => { await closeMatch(closing.match_id); await afterChange() }}
        onClose={() => setClosing(null)}
      />

      <ConfirmDialog
        open={Boolean(rejecting)}
        title="El dato no era correcto"
        question="Marcar este telefono como incorrecto?"
        detail="La oferta se retira del Market con todo y telefono, se le avisa al Peer que la publico, y tu chip vuelve a quedar como 'sigo buscando'."
        confirmLabel="Si, el dato no servia"
        tone="danger"
        onConfirm={async () => { await rejectMatch(rejecting.match_id); await afterChange() }}
        onClose={() => setRejecting(null)}
      />
    </>
  )
}
