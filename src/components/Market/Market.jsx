// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { useMemo, useState } from 'react'
import { MdAdd } from 'react-icons/md'

import { OFFERED, WANTED, closeMatch } from '../../services/listings.js'
import ChipDetail from '../ChipDetail/ChipDetail.jsx'
import Chip from '../Chip/Chip.jsx'
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog.jsx'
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

function statusFor(item) {
  if (item.status === 'matched') return 'Cruzado'
  return item.is_mine ? 'Tuyo' : null
}

export default function Market({ market, loading, onChanged }) {
  const [query, setQuery] = useState('')
  const [column, setColumn] = useState(WANTED)
  const [detail, setDetail] = useState(null)
  const [form, setForm] = useState(null)
  const [closing, setClosing] = useState(null)

  const { wanted, offered } = useMemo(() => ({
    wanted: market.filter((item) => item.kind === WANTED && matches(item, query)),
    offered: market.filter((item) => item.kind === OFFERED && matches(item, query)),
  }), [market, query])

  const nothingFound = query.trim().length > 0 && wanted.length === 0 && offered.length === 0
  const typedId = query.trim().toUpperCase()

  const afterChange = async () => {
    setForm(null)
    setDetail(null)
    await onChanged()
  }

  // El atajo del buscador es exactamente la misma publicacion que hace el
  // boton +: por eso hereda el cruce y el aviso sin codigo extra.
  const offerFor = (item) => setForm({
    kind: OFFERED,
    lockMentee: true,
    prefill: { menteeUniId: item.mentee_uni_id, menteeName: item.mentee_name },
  })

  const requestFor = (item) => setForm({
    kind: WANTED,
    lockMentee: true,
    prefill: { menteeUniId: item.mentee_uni_id, menteeName: item.mentee_name },
  })

  const renderColumn = (kind, items, title, hint) => (
    <section className={`market-col${column === kind ? '' : ' is-hidden'}`}>
      <div className="market-col-head">
        <h2 className="section-title">{title}</h2>
        <span className="market-count">{items.length}</span>
      </div>
      <p className="hint">{hint}</p>

      {items.length === 0 && (
        <p className="empty-state">
          {query ? 'Nada con esa busqueda.' : 'Todavia no hay chips aqui.'}
        </p>
      )}

      <ul className="chip-list">
        {items.map((item) => (
          <Chip
            key={item.id}
            uniId={item.mentee_uni_id}
            name={item.mentee_name}
            tone={toneFor(item)}
            status={statusFor(item)}
            onOpen={() => setDetail(item)}
          >
            {!item.is_mine && item.status === 'open' && (
              kind === WANTED
                ? <button className="btn-small" onClick={() => offerFor(item)}>Tengo su telefono</button>
                : <button className="btn-small" onClick={() => requestFor(item)}>Es mio</button>
            )}
          </Chip>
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
            Se buscan ({wanted.length})
          </button>
          <button
            className={`market-switch-btn${column === OFFERED ? ' active' : ''}`}
            onClick={() => setColumn(OFFERED)}
            role="tab"
            aria-selected={column === OFFERED}
          >
            Se ofrecen ({offered.length})
          </button>
        </div>
      </div>

      {nothingFound && (
        <div className="view-pad market-nothing">
          <p className="hint">
            Nadie ha publicado a <strong>{typedId}</strong>. Publicalo tu y te avisamos
            en cuanto aparezca el otro lado.
          </p>
          {MATRICULA.test(typedId) && (
            <div className="btn-row market-nothing-actions">
              <button
                className="btn btn-secondary"
                onClick={() => setForm({ kind: WANTED, prefill: { menteeUniId: typedId } })}
              >
                Lo busco
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => setForm({ kind: OFFERED, prefill: { menteeUniId: typedId } })}
              >
                Lo tengo
              </button>
            </div>
          )}
        </div>
      )}

      {loading && <p className="empty-state">Cargando el market...</p>}

      <div className="market-cols view-pad">
        {renderColumn(WANTED, wanted, 'Se buscan', 'Peers que tienen al Mentee asignado pero no como contactarlo.')}
        {renderColumn(OFFERED, offered, 'Se ofrecen', 'Peers que tienen el telefono de un Mentee que ya no les toca.')}
      </div>

      <button
        className="fab fab--new"
        onClick={() => setForm({ kind: WANTED })}
        aria-label="Publicar un Mentee"
      >
        <MdAdd size={28} aria-hidden="true"/>
      </button>

      <Modal
        open={Boolean(detail)}
        title={detail?.kind === WANTED ? 'Se busca' : 'Se ofrece'}
        onClose={() => setDetail(null)}
      >
        {detail && (
          <ChipDetail
            menteeUniId={detail.mentee_uni_id}
            menteeName={detail.mentee_name}
            menteePhone={detail.mentee_phone}
            peerLabel={detail.is_mine ? 'Publicado por ti' : 'Publicado por'}
            peerName={detail.peer_name}
            peerUniId={detail.peer_uni_id}
            peerPhone={detail.peer_phone}
          >
            {!detail.is_mine && detail.status === 'open' && (
              detail.kind === WANTED
                ? <button className="btn btn-primary" onClick={() => offerFor(detail)}>Tengo su telefono</button>
                : <button className="btn btn-primary" onClick={() => requestFor(detail)}>Es mio, lo necesito</button>
            )}
            {detail.is_mine && detail.status === 'matched' && detail.match_id && (
              <button className="btn btn-primary" onClick={() => setClosing(detail)}>
                Ya tengo los datos
              </button>
            )}
          </ChipDetail>
        )}
      </Modal>

      <Modal
        open={Boolean(form)}
        title={form?.lockMentee
          ? (form.kind === OFFERED ? 'Ofrecer este Mentee' : 'Pedir este Mentee')
          : 'Publicar un Mentee'}
        onClose={() => setForm(null)}
      >
        {form && (
          <>
            {!form.lockMentee && (
              <div className="market-kind" role="tablist" aria-label="Tipo de publicacion">
                <button
                  className={`market-kind-btn${form.kind === WANTED ? ' active' : ''}`}
                  onClick={() => setForm({ ...form, kind: WANTED })}
                  role="tab"
                  aria-selected={form.kind === WANTED}
                >
                  Lo busco
                </button>
                <button
                  className={`market-kind-btn${form.kind === OFFERED ? ' active' : ''}`}
                  onClick={() => setForm({ ...form, kind: OFFERED })}
                  role="tab"
                  aria-selected={form.kind === OFFERED}
                >
                  Lo tengo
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
        title="Cerrar interaccion"
        question="Seguro que quieres cerrar esta interaccion?"
        detail="Los dos chips salen del market. El de Mis mentees se queda con el telefono."
        confirmLabel="Si, ya los tengo"
        onConfirm={async () => { await closeMatch(closing.match_id); await afterChange() }}
        onClose={() => setClosing(null)}
      />
    </>
  )
}
