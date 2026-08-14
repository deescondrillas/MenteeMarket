// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import './ChipDetail.css'

// Los digitos con lada de Mexico por defecto, para que el enlace de
// WhatsApp funcione con un numero escrito como "55 1234 5678".
function waLink(phone) {
  const digits = String(phone ?? '').replace(/[^0-9]/g, '')
  if (!digits) return null
  return `https://wa.me/${digits.length === 10 ? `52${digits}` : digits}`
}

function Row({ label, value, href }) {
  if (!value) return null
  return (
    <li className="data-row">
      <span className="data-label">{label}</span>
      <span className="data-value">
        {href ? <a href={href} target="_blank" rel="noreferrer">{value}</a> : value}
      </span>
    </li>
  )
}

// El detalle completo de un chip: el Mentee arriba, el Peer que lo publico
// abajo. El telefono del Mentee solo existe si el chip es una oferta.
export default function ChipDetail({ menteeUniId, menteeName, menteePhone, peerName, peerUniId, peerPhone, peerLabel = 'Peer', children }) {
  return (
    <div className="chip-detail-body">
      <ul className="data-list">
        <Row label="Matricula" value={menteeUniId}/>
        <Row label="Mentee" value={menteeName}/>
        <Row label="Telefono" value={menteePhone} href={waLink(menteePhone)}/>
      </ul>

      {peerUniId && (
        <>
          <p className="chip-detail-heading">{peerLabel}</p>
          <ul className="data-list">
            <Row label="Nombre" value={peerName}/>
            <Row label="Matricula" value={peerUniId}/>
            <Row label="WhatsApp" value={peerPhone} href={waLink(peerPhone)}/>
          </ul>
        </>
      )}

      {children && <div className="chip-detail-actions">{children}</div>}
    </div>
  )
}
