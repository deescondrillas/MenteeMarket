// v1.2.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code

import { useState } from 'react'
import { FaRegTrashCan } from 'react-icons/fa6'

import { OFFERED, updateListing } from '../../services/listings.js'
import { readableError } from '../../lib/supabase.js'
import { PHONE_LENGTH, fromStoredPhone, isPhoneComplete, toPhoneDigits } from '../../lib/phone.js'
import CommunitySelect from '../CommunitySelect/CommunitySelect.jsx'
import './ListingEditForm.css'

export default function ListingEditForm({ listingId, kind, uniId, name, community, phone, onDone, onDelete }) {
  // Lo que ya estaba guardado. Sirve dos veces: es el estado inicial del
  // formulario y la vara contra la que se mide si de verdad cambió algo.
  // El formulario se remonta con key={listingId}, así que esto no se queda
  // viejo cuando el Peer abre otra publicación.
  const original = {
    name: (name ?? '').trim(),
    community: community ?? '',
    phone: fromStoredPhone(phone),
  }

  const [form, setForm] = useState(original)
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

  // Sin cambios no hay nada que guardar: el botón se apaga en vez de mandar
  // un RPC que reescribiría los mismos datos y borraría los reportes.
  const changed = form.name.trim() !== original.name
    || form.community !== original.community
    || form.phone !== original.phone

  return (
    <form className="listing-form" onSubmit={handleSubmit}>

      {error && <p className="form-error">{error}</p>}

      <div className="field">
        <label htmlFor="edit-mentee-id">Matrícula del Mentee</label>
        <input id="edit-mentee-id" value={uniId} disabled/>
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
        note="Para cambiar matrícula, elimina y crea una nueva publicación"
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
        </div>
      )}

      <button className="btn btn-primary" type="submit" disabled={busy || !ready || !changed}>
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
