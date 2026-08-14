// v2.4.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code

import { useMemo, useState } from 'react'
import { FaRegEye } from 'react-icons/fa'
import { FiEdit3 } from 'react-icons/fi'
import { MdAdd } from 'react-icons/md'
import { PiSealWarningBold } from 'react-icons/pi'

import { OFFERED, WANTED, closeMatch, deleteListing, flagListing } from '../../services/listings.js'
import ChipDetail from '../ChipDetail/ChipDetail.jsx'
import Chip from '../Chip/Chip.jsx'
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog.jsx'
import ListingEditForm from '../ListingEditForm/ListingEditForm.jsx'
import Modal from '../Modal/Modal.jsx'
import NewListingForm from '../NewListingForm/NewListingForm.jsx'
import SearchBar from '../SearchBar/SearchBar.jsx'
import './Market.css'

const MATRICULA = /^[A-Z]{1,2}[0-9]{6,10}$/

function matches(item, query) {
  if (!query) return true
  const needle = query.trim().toLowerCase()
  return item.mentee_uni_id.toLowerCase().includes(needle)
    || item.mentee_name.toLowerCase().includes(needle)
}

function toneFor(item) {
  if (item.status === 'matched') return 'matched'
  return item.is_mine ? 'mine' : 'neutral'
}

// 'Tuyo' se fue: el icono de la esquina ya lo dice — lápiz si es tuya, ojo
// si es de alguien más. Queda el match, que es lo único que el icono no
// puede contar.
function statusFor(item) {
  return item.status === 'matched' ? 'Match!' : null
}

export default function Market({ market, loading, onChanged }) {
  const [query, setQuery] = useState('')
  const [column, setColumn] = useState(WANTED)
  const [detail, setDetail] = useState(null)
  const [form, setForm] = useState(null)
  const [closing, setClosing] = useState(null)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [flagging, setFlagging] = useState(null)

  const { wanted, offered } = useMemo(() => ({
    wanted: market.filter((item) => item.kind === WANTED && matches(item, query)),
    offered: market.filter((item) => item.kind === OFFERED && matches(item, query)),
  }), [market, query])

  const nothingFound = query.trim().length > 0 && wanted.length === 0 && offered.length === 0
  const typedId = query.trim().toUpperCase()

  const afterChange = async () => {
    setForm(null)
    setDetail(null)
    setEditing(null)
    await onChanged()
  }

  // El atajo del buscador es exactamente la misma publicación que hace el
  // botón +: por eso hereda el cruce y el aviso sin código extra.
  const offerFor = (item) => setForm({
    kind: OFFERED,
    lockMentee: true,
    prefill: {
      menteeUniId: item.mentee_uni_id,
      menteeName: item.mentee_name,
      menteeCommunity: item.mentee_community,
    },
  })

  const requestFor = (item) => setForm({
    kind: WANTED,
    lockMentee: true,
    prefill: {
      menteeUniId: item.mentee_uni_id,
      menteeName: item.mentee_name,
      menteeCommunity: item.mentee_community,
    },
  })

  const editButton = (item) => (
    <button
      className="icon-btn icon-btn-community"
      onClick={() => { setEditing(item); setDetail(null) }}
      title="Editar la publicación"
      aria-label={`Editar la publicación de ${item.mentee_uni_id}`}
    >
      <FiEdit3 size={15} aria-hidden="true"/>
    </button>
  )

  // La esquina del chip solo invita a mirar: el ojo, del color del Mentee, en
  // lugar de los botones de compartir y solicitar que antes colgaban debajo.
  // Publicar y reportar son decisiones, y las decisiones se toman con la
  // ficha abierta, no de pasada en una lista.
  const chipToolFor = (item) => {
    if (item.is_mine && item.status === 'open') return editButton(item)

    return (
      <button
        className="icon-btn icon-btn-community"
        onClick={() => setDetail(item)}
        title="Ver los datos"
        aria-label={`Ver los datos de ${item.mentee_uni_id}`}
      >
        <FaRegEye size={15} aria-hidden="true"/>
      </button>
    )
  }

  // Editar lo propio o reportar lo ajeno, nunca las dos. Solo mientras la
  // publicación sigue abierta: ya cruzada manda el flujo de cerrar/rechazar.
  const detailToolFor = (item) => {
    if (item.status !== 'open') return null
    if (item.is_mine) return editButton(item)

    const flagged = item.i_flagged ? 'Ya reportaste este dato' : 'Reportar el dato'

    return (
      <button
        className="icon-btn icon-btn-danger"
        onClick={() => setFlagging(item)}
        disabled={item.i_flagged}
        title={flagged}
        aria-label={`${flagged} de ${item.mentee_uni_id}`}
      >
        <PiSealWarningBold size={15} aria-hidden="true"/>
      </button>
    )
  }

  const renderColumn = (kind, items, title, hint) => (
    <section className={`market-col${column === kind ? '' : ' is-hidden'}`}>
      <div className="market-col-head">
        <h2 className="section-title">{title}</h2>
        <span className="market-count">{items.length}</span>
      </div>
      <p className="hint">{hint}</p>

      {items.length === 0 && (
        <p className="empty-state">
          {query ? 'Sin resultados para esa búsqueda' : 'Todavía no hay publicaciones aquí'}
        </p>
      )}

      <ul className="chip-list">
        {items.map((item) => (
          <Chip
            key={item.id}
            uniId={item.mentee_uni_id}
            name={item.mentee_name}
            community={item.mentee_community}
            tone={toneFor(item)}
            status={statusFor(item)}
            flagged={item.flags_count > 0}
            tool={chipToolFor(item)}
            onOpen={() => setDetail(item)}
          />
        ))}
      </ul>
    </section>
  )

  return (
    <>
      <div className="market-search view-pad">
        <SearchBar value={query} onChange={setQuery}/>

        <div className="market-switch" role="tablist" aria-label="Columna">
          <button
            className={`market-switch-btn${column === WANTED ? ' active' : ''}`}
            onClick={() => setColumn(WANTED)}
            role="tab"
            aria-selected={column === WANTED}
          >
            Solicitados ({wanted.length})
          </button>
          <button
            className={`market-switch-btn${column === OFFERED ? ' active' : ''}`}
            onClick={() => setColumn(OFFERED)}
            role="tab"
            aria-selected={column === OFFERED}
          >
            Disponibles ({offered.length})
          </button>
        </div>
      </div>

      {nothingFound && (
        <div className="view-pad market-nothing">
          <p className="hint">
            Aún no hay publicaciones para <strong>{typedId}</strong>. Publica la tuya y
            te avisaremos en cuanto aparezca la contraparte.
          </p>
          {MATRICULA.test(typedId) && (
            <div className="btn-row market-nothing-actions">
              <button
                className="btn btn-secondary"
                onClick={() => setForm({ kind: WANTED, prefill: { menteeUniId: typedId } })}
              >
                Solicitar contacto
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => setForm({ kind: OFFERED, prefill: { menteeUniId: typedId } })}
              >
                Compartir contacto
              </button>
            </div>
          )}
        </div>
      )}

      {loading && <p className="empty-state">Cargando el market...</p>}

      <div className="market-cols view-pad">
        {renderColumn(WANTED, wanted, 'Solicitados', ' ')}
        {renderColumn(OFFERED, offered, 'Disponibles', ' ')}
      </div>

      <button
        className="fab fab--new"
        onClick={() => setForm({ kind: WANTED })}
        aria-label="Nueva publicación"
      >
        <MdAdd size={26} aria-hidden="true"/>
      </button>

      <Modal
        open={Boolean(detail)}
        title={detail?.kind === WANTED ? 'Contacto solicitado' : 'Contacto disponible'}
        onClose={() => setDetail(null)}
      >
        {detail && (
          <ChipDetail
            menteeUniId={detail.mentee_uni_id}
            menteeName={detail.mentee_name}
            menteePhone={detail.mentee_phone}
            menteeCommunity={detail.mentee_community}
            peerLabel={detail.is_mine ? 'Publicado por ti' : 'Publicado por'}
            peerName={detail.peer_name}
            peerUniId={detail.peer_uni_id}
            peerPhone={detail.peer_phone}
            peerCommunity={detail.peer_community}
            tools={detailToolFor(detail)}
          >
            {!detail.is_mine && detail.status === 'open' && (
              detail.kind === WANTED
                ? <button className="btn btn-primary" onClick={() => offerFor(detail)}>Compartir contacto</button>
                : <button className="btn btn-primary" onClick={() => requestFor(detail)}>Solicitar contacto</button>
            )}
            {detail.is_mine && detail.status === 'matched' && detail.match_id && (
              <button className="btn btn-primary" onClick={() => setClosing(detail)}>
                Marcar como resuelto
              </button>
            )}
          </ChipDetail>
        )}
      </Modal>

      <Modal
        open={Boolean(form)}
        title={form?.lockMentee
          ? (form.kind === OFFERED ? 'Compartir contacto' : 'Solicitar contacto')
          : 'Nueva publicación'}
        onClose={() => setForm(null)}
      >
        {form && (
          <>
            {!form.lockMentee && (
              <div className="market-kind" role="tablist" aria-label="Tipo de publicación">
                <button
                  className={`market-kind-btn${form.kind === WANTED ? ' active' : ''}`}
                  onClick={() => setForm({ ...form, kind: WANTED })}
                  role="tab"
                  aria-selected={form.kind === WANTED}
                >
                  Solicitar
                </button>
                <button
                  className={`market-kind-btn${form.kind === OFFERED ? ' active' : ''}`}
                  onClick={() => setForm({ ...form, kind: OFFERED })}
                  role="tab"
                  aria-selected={form.kind === OFFERED}
                >
                  Compartir
                </button>
              </div>
            )}
            <NewListingForm
              key={form.prefill?.menteeUniId ?? 'nuevo'}
              kind={form.kind}
              prefill={form.prefill}
              lockMentee={form.lockMentee}
              onDone={afterChange}
            />
          </>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(closing)}
        title="Cerrar interacción"
        question="¿Seguro que quieres cerrar esta interacción?"
        detail="Los dos chips salen del Market. El de Mis Mentees conserva el teléfono."
        confirmLabel="Sí, marcarlo como resuelto"
        onConfirm={async () => { await closeMatch(closing.match_id); await afterChange() }}
        onClose={() => setClosing(null)}
      />

      {/* Editar es la misma tarjeta del detalle, con los campos y el bote de
          basura debajo: se ve a quién se está corrigiendo mientras se escribe. */}
      <Modal
        open={Boolean(editing)}
        title="Editar publicación"
        onClose={() => setEditing(null)}
      >
        {editing && (
          <ChipDetail
            menteeUniId={editing.mentee_uni_id}
            menteeName={editing.mentee_name}
            menteeCommunity={editing.mentee_community}
          >
            <ListingEditForm
              key={editing.id}
              listingId={editing.id}
              kind={editing.kind}
              uniId={editing.mentee_uni_id}
              name={editing.mentee_name}
              community={editing.mentee_community}
              phone={editing.mentee_phone}
              onDone={afterChange}
              onDelete={() => setDeleting(editing)}
            />
          </ChipDetail>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Eliminar publicación"
        detail="Puedes volver a publicar a este Mentee cuando quieras"
        confirmLabel="Sí, eliminarla"
        tone="danger"
        onConfirm={async () => { await deleteListing(deleting.id); await afterChange() }}
        onClose={() => setDeleting(null)}
      />

      <ConfirmDialog
        open={Boolean(flagging)}
        title="Reportar el dato"
        detail="Se avisará al Peer que los datos de esta publicación no son correctos"
        confirmLabel="Sí, reportar"
        tone="danger"
        onConfirm={async () => { await flagListing(flagging.id); await afterChange() }}
        onClose={() => setFlagging(null)}
      />
    </>
  )
}
