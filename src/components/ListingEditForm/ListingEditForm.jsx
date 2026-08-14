// v1.1.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code

import { useState } from 'react'
import { FaRegTrashCan } from 'react-icons/fa6'

import { OFFERED, updateListing } from '../../services/listings.js'
import { readableError } from '../../lib/supabase.js'
import { PHONE_LENGTH, fromStoredPhone, isPhoneComplete, toPhoneDigits } from '../../lib/phone.js'
import CommunitySelect from '../CommunitySelect/CommunitySelect.jsx'
import './ListingEditForm.css'

export default function ListingEditForm({ listingId, kind, uniId, name, community, phone, onDone, onDelete }) {
  const [form, setForm] = useState(() => ({
    name: name ?? '',
    community: community ?? '',
    phone: fromStoredPhone(phone),
  }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }))
  const setPhone = (event) => setForm((prev) => ({ ...prev, phone: toPhoneDigits(event.target.value) }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await updateListing({
        listingId,
        menteeName: form.name.trim(),
        community: form.community,
        phone: kind === OFFERED ? form.phone : null,
      })
      onDone?.()
    } catch (err) {
      setError(readableError(err))
    } finally {
      setBusy(false)
    }
  }

  const ready = form.name.trim().length > 1
    && (kind !== OFFERED || isPhoneComplete(form.phone))

  return (
    <form className="listing-form" onSubmit={handleSubmit}>
      <p className="hint">
        Corrige los datos de tu publicación. El nombre y la comunidad del
        Mentee se corrigen para todos los Peers.
      </p>

      {error && <p className="form-error">{error}</p>}

      <div className="field">
        <label htmlFor="edit-mentee-id">Matrícula del Mentee</label>
        <input id="edit-mentee-id" value={uniId} disabled/>
        <span className="field-note">
          No se puede cambiar. Si está equivocada, elimina la publicación y vuelve a hacerla.
        </span>
      </div>

      <div className="field">
        <label htmlFor="edit-mentee-name">Nombre completo del Mentee</label>
        <input
          id="edit-mentee-name"
          value={form.name}
          onChange={set('name')}
          placeholder="Ana Ruiz López"
          autoComplete="off"
          required
        />
      </div>

      <CommunitySelect
        id="edit-mentee-community"
        value={form.community}
        onChange={(value) => setForm((prev) => ({ ...prev, community: value }))}
        label="Comunidad del Mentee"
        note="Opcional. Solo pinta su chip, no cambia el cruce."
      />

      {kind === OFFERED && (
        <div className="field">
          <label htmlFor="edit-mentee-phone">Teléfono del Mentee</label>
          <input
            id="edit-mentee-phone"
            type="tel"
            value={form.phone}
            onChange={setPhone}
            placeholder="5512345678"
            inputMode="numeric"
            autoComplete="off"
            maxLength={PHONE_LENGTH}
            required
          />
          <span className="field-note">10 dígitos, sin espacios ni lada de país.</span>
        </div>
      )}

      <button className="btn btn-primary" type="submit" disabled={busy || !ready}>
        {busy ? 'Guardando...' : 'Guardar cambios'}
      </button>

      <button
        className="btn btn-danger listing-form-delete"
        type="button"
        onClick={onDelete}
        disabled={busy}
      >
        <FaRegTrashCan size={16} aria-hidden="true"/>
        Eliminar publicación
      </button>
    </form>
  )
}
