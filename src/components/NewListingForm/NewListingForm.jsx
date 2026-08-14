// v2.2.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code

import { useEffect, useRef, useState } from 'react'

import { OFFERED, WANTED, createListing } from '../../services/listings.js'
import { readableError } from '../../lib/supabase.js'
import { PHONE_LENGTH, isPhoneComplete, toPhoneDigits } from '../../lib/phone.js'
import CommunitySelect from '../CommunitySelect/CommunitySelect.jsx'
import './NewListingForm.css'

// Un solo formulario para las tres puertas: el botón +, "Compartir contacto"
// y "Solicitar contacto". Cuando llega desde el buscador, prefill trae los
// datos del Mentee y solo queda escribir lo que falta.
export default function NewListingForm({ kind, prefill, lockMentee = false, onDone }) {
  // El padre remonta con key cuando cambia el Mentee, así que basta con
  // sembrar el estado una vez.
  const [form, setForm] = useState(() => ({
    menteeUniId: prefill?.menteeUniId ?? '',
    menteeName: prefill?.menteeName ?? '',
    community: prefill?.menteeCommunity ?? '',
    phone: '',
  }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const phoneRef = useRef(null)

  // Llegando por "Compartir contacto" el Mentee ya viene escrito y lo único
  // que falta es el teléfono: el cursor arranca ahí y no hay que buscarlo.
  //
  // Va en un rAF porque <dialog>.showModal() se lleva el foco al primer
  // control enfocable, y el efecto del Modal corre DESPUÉS que el de este
  // hijo. Esperar al siguiente cuadro deja que lo mueva y luego lo trae.
  useEffect(() => {
    if (kind !== OFFERED || !lockMentee) return undefined
    const frame = requestAnimationFrame(() => phoneRef.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [kind, lockMentee])

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }))
  const setPhone = (event) => setForm((prev) => ({ ...prev, phone: toPhoneDigits(event.target.value) }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await createListing({
        menteeUniId: form.menteeUniId.trim().toUpperCase(),
        menteeName: form.menteeName.trim(),
        kind,
        phone: kind === OFFERED ? form.phone : null,
        community: form.community,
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
    && (kind === WANTED || isPhoneComplete(form.phone))

  return (
    <form className="listing-form" onSubmit={handleSubmit}>
      <p className="hint">
        {kind === WANTED
          ? 'Es tu Mentee pero no tienes cómo contactarlo. Te avisaremos en cuanto alguien comparta su contacto.'
          : 'Tienes su teléfono pero ya no es tu Mentee. Te avisaremos en cuanto alguien lo solicite.'}
      </p>

      {error && <p className="form-error">{error}</p>}

      <div className="field">
        <label htmlFor="mentee-id">Matrícula del Mentee</label>
        <input
          id="mentee-id"
          value={form.menteeUniId}
          onChange={set('menteeUniId')}
          placeholder="A01803567"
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
          placeholder="Ana Ruiz López"
          autoComplete="off"
          disabled={lockMentee}
          required
        />
      </div>

      <CommunitySelect
        id="mentee-community"
        value={form.community}
        onChange={(value) => setForm((prev) => ({ ...prev, community: value }))}
        label="Comunidad del Mentee"
      />

      {kind === OFFERED && (
        <div className="field">
          <label htmlFor="mentee-phone">Teléfono del Mentee</label>
          <input
            id="mentee-phone"
            ref={phoneRef}
            type="tel"
            value={form.phone}
            onChange={setPhone}
            placeholder="2229386771"
            inputMode="numeric"
            autoComplete="off"
            maxLength={PHONE_LENGTH}
            required
          />
        </div>
      )}

      <p className="field-note listing-form-note">
        Tus datos de Peer se toman de tu perfil y se incluyen en la publicación.
      </p>

      <button className="btn btn-primary" type="submit" disabled={busy || !ready}>
        {busy ? 'Publicando...' : kind === WANTED ? 'Publicar solicitud' : 'Publicar contacto'}
      </button>
    </form>
  )
}
