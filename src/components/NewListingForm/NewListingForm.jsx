// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { useState } from 'react'

import { OFFERED, WANTED, createListing } from '../../services/listings.js'
import { readableError } from '../../lib/supabase.js'
import './NewListingForm.css'

// Un solo formulario para las tres puertas: el boton +, "Tengo su telefono"
// y "Es mio". Cuando llega desde el buscador, prefill trae los datos del
// Mentee y solo queda escribir lo que falta.
export default function NewListingForm({ kind, prefill, lockMentee = false, onDone }) {
  // El padre remonta con key cuando cambia el Mentee, asi que basta con
  // sembrar el estado una vez.
  const [form, setForm] = useState(() => ({
    menteeUniId: prefill?.menteeUniId ?? '',
    menteeName: prefill?.menteeName ?? '',
    phone: '',
  }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await createListing({
        menteeUniId: form.menteeUniId.trim().toUpperCase(),
        menteeName: form.menteeName.trim(),
        kind,
        phone: kind === OFFERED ? form.phone.trim() : null,
      })
      onDone?.()
    } catch (err) {
      setError(readableError(err))
    } finally {
      setBusy(false)
    }
  }

  const ready = form.menteeUniId.trim().length > 3
    && form.menteeName.trim().length > 1
    && (kind === WANTED || form.phone.trim().length > 0)

  return (
    <form className="listing-form" onSubmit={handleSubmit}>
      <p className="hint">
        {kind === WANTED
          ? 'Es tu Mentee pero no tienes como contactarlo. Se avisa en cuanto alguien lo ofrezca.'
          : 'Tienes su telefono pero ya no es tu Mentee. Se avisa en cuanto alguien lo pida.'}
      </p>

      {error && <p className="form-error">{error}</p>}

      <div className="field">
        <label htmlFor="mentee-id">Matricula del Mentee</label>
        <input
          id="mentee-id"
          value={form.menteeUniId}
          onChange={set('menteeUniId')}
          placeholder="A01739410"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck="false"
          disabled={lockMentee}
          required
        />
      </div>

      <div className="field">
        <label htmlFor="mentee-name">Nombre completo del Mentee</label>
        <input
          id="mentee-name"
          value={form.menteeName}
          onChange={set('menteeName')}
          placeholder="Ana Ruiz Lopez"
          autoComplete="off"
          disabled={lockMentee}
          required
        />
      </div>

      {kind === OFFERED && (
        <div className="field">
          <label htmlFor="mentee-phone">Telefono del Mentee</label>
          <input
            id="mentee-phone"
            type="tel"
            value={form.phone}
            onChange={set('phone')}
            placeholder="55 1234 5678"
            inputMode="tel"
            autoComplete="off"
            required
          />
          <span className="field-note">Entre 10 y 15 digitos.</span>
        </div>
      )}

      <p className="field-note listing-form-note">
        Tus datos de Peer se toman de tu perfil y viajan con la publicacion.
      </p>

      <button className="btn btn-primary" type="submit" disabled={busy || !ready}>
        {busy ? 'Publicando...' : kind === WANTED ? 'Publicar que lo busco' : 'Publicar que lo tengo'}
      </button>
    </form>
  )
}
