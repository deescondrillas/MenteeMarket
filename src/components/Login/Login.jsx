// v2.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { useState } from 'react'
import { FcGoogle } from 'react-icons/fc'

import { signInWithGoogle } from '../../services/auth.js'
import logo from '../../assets/logo_dark.png'
import './Login.css'

export default function Login({ error, onClearError }) {
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState(null)

  const handleClick = async () => {
    setBusy(true)
    setLocalError(null)
    onClearError?.()
    try {
      await signInWithGoogle()
    } catch (err) {
      console.error(err)
      setLocalError('No se pudo abrir el servicio. Intenta de nuevo.')
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <div className="login-box glass">
        {/* width/height reservan el lugar: el logo entra sin empujar nada. */}
        <img
          className="login-logo"
          src={logo}
          width="120"
          height="120"
          alt=""
        />

        <h1 className="login-title">MenteeMarket</h1>
        <p className="login-lead">
          ¡Encuentra los datos de contacto de tus Mentees, y ayuda a otros Peers a encontrar los suyos!
        </p>

        {(error || localError) && <p className="form-error">{error || localError}</p>}

        <button className="btn login-google" onClick={handleClick} disabled={busy}>
          <FcGoogle size={20} aria-hidden="true"/>
          {busy ? 'Abriendo Google...' : 'Entrar con Google'}
        </button>

        <p className="login-note">
          Al usar la app, acepto que estoy trabajando con datos sensibles y me comprometo a no compartirlos con terceros.
        </p>
      </div>
    </main>
  )
}
