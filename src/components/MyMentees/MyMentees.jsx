// v2.5.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code

import { useState } from 'react'

import { FiEdit3 } from 'react-icons/fi'

import { WANTED, closeMatch, deleteListing, rejectMatch } from '../../services/listings.js'
import ChipDetail from '../ChipDetail/ChipDetail.jsx'
import Chip from '../Chip/Chip.jsx'
import { formatPhone } from '../../lib/phone.js'
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog.jsx'
import ListingEditForm from '../ListingEditForm/ListingEditForm.jsx'
import Modal from '../Modal/Modal.jsx'
import './MyMentees.css'

// Estos chips no desaparecen nunca: son la historia de cada Mentee cuyo
// contacto has solicitado. Azul cuando ya traen teléfono, gris mientras no.
function toneFor(item) {
  if (item.mentee_phone) return 'resolved'
  return item.listing_status === 'closed' ? 'closed' : 'neutral'
}

function statusFor(item) {
  if (item.match_status === 'open') return 'Match!'
  if (item.match_status === 'closed') return 'Resuelto'
  return 'Pendiente'
}

export default function MyMentees({ myMentees, loading, onChanged }) {
  const [detail, setDetail] = useState(null)
  const [closing, setClosing] = useState(null)
  const [rejecting, setRejecting] = useState(null)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)

  const afterChange = async () => {
    setDetail(null)
    setEditing(null)
    await onChanged()
  }

  // Estos chips son siempre peticiones propias, así que nunca traen teléfono
  // que corregir. Y solo se editan mientras siguen abiertas: en cuanto se
  // cruzan, quien manda es cerrar o marcar el dato como incorrecto.
  const toolsFor = (item) => item.listing_status !== 'open' ? null : (
    <button
      className="icon-btn icon-btn-community"
      onClick={() => { setEditing(item); setDetail(null) }}
      title="Editar la solicitud"
      aria-label={`Editar la solicitud de ${item.mentee_uni_id}`}
    >
      <FiEdit3 size={15} aria-hidden="true"/>
    </button>
  )

  return (
    <>
      <div className="view-pad">
        <h2 className="section-title">Mis Mentees</h2>
        <p className="hint">
          Contactos que he solicitado
        </p>

        {loading && <p className="empty-state">Cargando...</p>}

        {!loading && myMentees.length === 0 && (
          <p className="empty-state">
            Publica una solicitud desde el Market con el botón +
          </p>
        )}

        <ul className="chip-list">
          {myMentees.map((item) => (
            <Chip
              key={item.listing_id}
              uniId={item.mentee_uni_id}
              name={item.mentee_name}
              community={item.mentee_community}
              tone={toneFor(item)}
              status={statusFor(item)}
              detail={formatPhone(item.mentee_phone)}
              onOpen={() => setDetail(item)}
            >
              {item.match_status === 'open' && (
                <>
                  <button className="btn-small" onClick={() => setClosing(item)}>Marcar como resuelto</button>
                  <button className="btn-small btn-small-danger" onClick={() => setRejecting(item)}>
                    El dato es incorrecto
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
            menteeCommunity={detail.mentee_community}
            peerLabel="Peer que compartió el contacto"
            peerName={detail.offer_peer_name}
            peerUniId={detail.offer_peer_uni_id}
            peerPhone={detail.offer_peer_phone}
            peerCommunity={detail.offer_peer_community}
            tools={toolsFor(detail)}
          >
            {!detail.mentee_phone && (
              <p className="hint">
                Tu solicitud sigue publicada en el Market. Te avisaremos en cuanto
                alguien comparta el contacto.
              </p>
            )}
            {detail.match_status === 'open' && (
              <>
                <button className="btn btn-primary" onClick={() => setClosing(detail)}>
                  Marcar como resuelto
                </button>
                <button className="btn btn-danger" onClick={() => setRejecting(detail)}>
                  El dato es incorrecto
                </button>
              </>
            )}
          </ChipDetail>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(closing)}
        title="Cerrar interacción"
        question="¿Seguro que quieres cerrar esta interacción?"
        detail="Los dos chips salen del Market. Este permanece aquí con el teléfono."
        confirmLabel="Sí, marcarlo como resuelto"
        onConfirm={async () => { await closeMatch(closing.match_id); await afterChange() }}
        onClose={() => setClosing(null)}
      />

      <ConfirmDialog
        open={Boolean(rejecting)}
        title="Dato incorrecto"
        question="¿Marcar este teléfono como incorrecto?"
        detail="La publicación se retira del Market junto con el teléfono, se notifica al Peer que la publicó y tu chip vuelve a quedar como 'Pendiente'."
        confirmLabel="Sí, el dato es incorrecto"
        tone="danger"
        onConfirm={async () => { await rejectMatch(rejecting.match_id); await afterChange() }}
        onClose={() => setRejecting(null)}
      />

      <Modal
        open={Boolean(editing)}
        title="Editar solicitud"
        onClose={() => setEditing(null)}
      >
        {editing && (
          <ChipDetail
            menteeUniId={editing.mentee_uni_id}
            menteeName={editing.mentee_name}
            menteeCommunity={editing.mentee_community}
          >
            <ListingEditForm
              key={editing.listing_id}
              listingId={editing.listing_id}
              kind={WANTED}
              uniId={editing.mentee_uni_id}
              name={editing.mentee_name}
              community={editing.mentee_community}
              onDone={afterChange}
              onDelete={() => setDeleting(editing)}
            />
          </ChipDetail>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Eliminar solicitud"
        question="¿Seguro que quieres eliminar esta solicitud?"
        detail="El chip sale del Market y de esta lista. Puedes volver a solicitar el contacto cuando quieras."
        confirmLabel="Sí, eliminarla"
        tone="danger"
        onConfirm={async () => { await deleteListing(deleting.listing_id); await afterChange() }}
        onClose={() => setDeleting(null)}
      />
    </>
  )
}
