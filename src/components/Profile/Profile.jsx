// v2.3.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code

import { useEffect, useState } from 'react'

import { readableError } from '../../lib/supabase.js'
import { setMyCommunity, setMyPhone, signOut } from '../../services/auth.js'
import { COMMUNITIES } from '../../lib/communities.js'
import { PHONE_LENGTH, fromStoredPhone, isPhoneComplete, toPhoneDigits } from '../../lib/phone.js'
import CommunitySelect from '../CommunitySelect/CommunitySelect.jsx'
import './Profile.css'

// La matrícula, el nombre y el correo vienen de la cuenta de Google y no se
// pueden editar: así un Peer no puede publicar en nombre de otro. Lo único
// que se escribe aquí es el WhatsApp y la comunidad.
export default function Profile({ profile, onSaved, onPick }) {
  const saizedPhone = fromStoredPhone(profile?.phone)
  const saizedCommunity = profile?.community ?? ''
  const [phone, setPhone] = useState(saizedPhone)
  const [community, setCommunity] = useState(saizedCommunity)
  const [synced, setSynced] = useState(`${saizedPhone}|${saizedCommunity}`)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)

  // Si lo guardado cambia (al guardarlo, o al recargar el perfil), los campos
  // se ponen al día durante el render, sin efecto de por medio.
  const fromServer = `${saizedPhone}|${saizedCommunity}`
  if (synced !== fromServer) {
    setSynced(fromServer)
    setPhone(saizedPhone)
    setCommunity(saizedCommunity)
  }

  const first = !saizedPhone
  const dirty = phone !== saizedPhone || community !== saizedCommunity

  // Mientras el perfil está abierto, el acento de la app sigue al selector;
  // al cerrarlo se avisa con null y App vuelve a la comunidad guardada.
  useEffect(() => {
    onPick?.(community)
    return () => onPick?.(null)
  }, [community, onPick])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      // El teléfono primero: si algo falla, el perfil no queda a medias con
      // una comunidad nueva y un teléfono viejo.
      if (phone !== saizedPhone) await setMyPhone(phone)
      if (community !== saizedCommunity) await setMyCommunity(community)
      await onSaved?.()
      setSaved(true)
    } catch (err) {
      setError(readableError(err))
    } finally {
      setBusy(false)
    }
  }

  const color = COMMUNITIES[saizedCommunity]

  return (
    <div className="view-pad profile">
      <div
        className={`profile-head${color ? ' has-community' : ''}`}
        style={color ? { '--c': color } : undefined}
      >
        <h2 className="section-title">Tu perfil</h2>
        {saizedCommunity && <span className="community-pill">{saizedCommunity}</span>}
      </div>
      <p className="hint">
        {first
          ? 'Agrega tu número para que otros Peers puedan contactarte' : ' '}
      </p>

      <ul className="data-list profile-data">
        <li className="data-row">
          <span className="data-label">Matrícula</span>
          <span className="data-value">{profile?.uni_id}</span>
        </li>
        <li className="data-row">
          <span className="data-label">Nombre</span>
          <span className="data-value">{profile?.full_name}</span>
        </li>
        <li className="data-row">
          <span className="data-label">Correo</span>
          <span className="data-value">{profile?.email}</span>
        </li>
      </ul>

      <form onSubmit={handleSubmit}>
        {error && <p className="form-error">{error}</p>}

        <div className="field">
          <label htmlFor="phone">Teléfono</label>
          <input
            id="phone"
            type="tel"
            value={phone}
            onChange={(event) => { setPhone(toPhoneDigits(event.target.value)); setSaved(false) }}
            placeholder="5512345678"
            inputMode="numeric"
            autoComplete="tel"
            maxLength={PHONE_LENGTH}
            required
          />
          <span className="field-note"> </span>
        </div>

        <CommunitySelect
          id="peer-community"
          value={community}
          onChange={(value) => { setCommunity(value); setSaved(false) }}
          label="Tu comunidad"
          note=" "
        />

        <button
          className="btn btn-primary"
          type="submit"
          disabled={busy || !dirty || !isPhoneComplete(phone)}
        >
          {busy ? 'Guardando...' : 'Guardar cambios'}
        </button>
        {saved && <p className="profile-saved" role="status">Datos guardados</p>}
      </form>

      <button className="btn btn-secondary profile-signout" onClick={() => signOut()}>
        Cerrar sesión
      </button>
    </div>
  )
}
