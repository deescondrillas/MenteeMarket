// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { useEffect, useRef } from 'react'
import { MdClose } from 'react-icons/md'

import './Modal.css'

// <dialog> nativo: trae la trampa de foco y el cierre con Esc sin que
// tengamos que escribirlos ni mantenerlos.
export default function Modal({ open, title, onClose, children }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  const handleCancel = (event) => {
    event.preventDefault()
    onClose()
  }

  // Clic en el fondo, no en el panel.
  const handleClick = (event) => {
    if (event.target === ref.current) onClose()
  }

  return (
    <dialog className="modal" ref={ref} onCancel={handleCancel} onClick={handleClick}>
      {open && (
        <div className="modal-panel">
          <div className="modal-head">
            <h2 className="modal-title">{title}</h2>
            <button className="modal-close" onClick={onClose} aria-label="Cerrar">
              <MdClose size={22} aria-hidden="true"/>
            </button>
          </div>
          <div className="modal-body">{children}</div>
        </div>
      )}
    </dialog>
  )
}
