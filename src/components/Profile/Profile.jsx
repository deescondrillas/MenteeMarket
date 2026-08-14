// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { useState } from 'react'

import { readableError } from '../../lib/supabase.js'
import { setMyPhone, signOut } from '../../services/auth.js'
import './Profile.css'

// La matricula, el nombre y el correo vienen de la cuenta de Google y no se
// pueden editar: asi un Peer no puede publicar en nombre de otro. Lo unico
// que se escribe aqui es el WhatsApp.
export default function Profile({ profile, onSaved }) {
  const saizedPhone = profile?.phone ?? ''
  const [phone, setPhone] = useState(saizedPhone)
  const [synced, setSynced] = useState(saizedPhone)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)

  // Si el telefono guardado cambia (al guardarlo, o al recargar el perfil),
  // el campo se pone al dia durante el render, sin efecto de por medio.
  if (synced !== saizedPhone) {
    setSynced(saizedPhone)
    setPhone(saizedPhone)
  }

  const first = !saizedPhone
  const dirty = phone.trim() !== saizedPhone

  const handleSubmit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      await setMyPhone(phone)
      await onSaved?.()
      setSaved(true)
    } catch (err) {
      setError(readableError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="view-pad profile">
      <h2 className="section-title">Tu perfil</h2>
      <p className="hint">
        {first
          ? 'Agrega tu WhatsApp para poder publicar. Es el numero que vera el otro Peer cuando haya un cruce.'
          : 'Estos son los datos que ve el otro Peer cuando tu chip se cruza con el suyo.'}
      </p>

      <ul className="data-list profile-data">
        <li className="data-row">
          <span className="data-label">Matricula</span>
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
          <label htmlFor="phone">WhatsApp</label>
          <input
            id="phone"
            type="tel"
            value={phone}
            onChange={(event) => { setPhone(event.target.value); setSaved(false) }}
            placeholder="55 1234 5678"
            inputMode="tel"
            autoComplete="tel"
            required
          />
          <span className="field-note">Entre 10 y 15 digitos.</span>
        </div>

        <button className="btn btn-primary" type="submit" disabled={busy || !dirty}>
          {busy ? 'Guardando...' : 'Guardar telefono'}
        </button>
        {saved && <p className="profile-saved" role="status">Listo, tu telefono quedo guardado.</p>}
      </form>

      <button className="btn btn-secondary profile-signout" onClick={() => signOut()}>
        Cerrar sesion
      </button>
    </div>
  )
}
