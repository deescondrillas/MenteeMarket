// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { useState } from 'react'

import Modal from '../Modal/Modal.jsx'
import { readableError } from '../../lib/supabase.js'
import './ConfirmDialog.css'

export default function ConfirmDialog({ open, title, question, detail, confirmLabel, tone = 'primary', onConfirm, onClose }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const handleConfirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await onConfirm()
      onClose()
    } catch (err) {
      setError(readableError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleClose = () => {
    if (busy) return
    setError(null)
    onClose()
  }

  return (
    <Modal open={open} title={title} onClose={handleClose}>
      <p className="confirm-question">{question}</p>
      {detail && <p className="hint confirm-detail">{detail}</p>}
      {error && <p className="form-error">{error}</p>}

      <div className="btn-row">
        <button className="btn btn-secondary" onClick={handleClose} disabled={busy}>
          Cancelar
        </button>
        <button className={`btn btn-${tone}`} onClick={handleConfirm} disabled={busy}>
          {busy ? 'Un momento...' : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
