// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { useState } from 'react'
import { FcGoogle } from 'react-icons/fc'

import { signInWithGoogle } from '../../services/auth.js'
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
      setLocalError('No pudimos abrir la ventana de Google. Intenta de nuevo.')
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <div className="login-box">
        <h1 className="login-title">MenteeMarket</h1>
        <p className="login-lead">
          El lugar donde los Peers se pasan los datos de los Mentees que la
          administracion movio de lugar.
        </p>

        {(error || localError) && <p className="form-error">{error || localError}</p>}

        <button className="btn btn-primary login-btn" onClick={handleClick} disabled={busy}>
          <FcGoogle size={20} aria-hidden="true"/>
          {busy ? 'Abriendo Google...' : 'Entrar con Google'}
        </button>

        <p className="login-note">
          Solo cuentas <strong>@tec.mx</strong>. Aqui se manejan telefonos de
          Mentees reales, por eso la puerta esta cerrada.
        </p>
      </div>
    </main>
  )
}
