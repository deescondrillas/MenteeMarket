// v3.1.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code

import { IoPersonCircleOutline } from 'react-icons/io5'

import { communityStyle } from '../../lib/communities.js'
import { formatPhone } from '../../lib/phone.js'
import './ChipDetail.css'

// Los dígitos con lada de México por defecto, para que el enlace de
// WhatsApp funcione con un número guardado como "5512345678".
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

// El detalle completo de un chip: el Mentee arriba, en una tarjeta que toma
// prestado el color de su comunidad, y el Peer que lo publicó abajo. El
// teléfono del Mentee solo existe si el chip ofrece el contacto.
//
// tools son las acciones sobre la publicación (editar, reportar); children,
// las del cruce. Van separadas porque no significan lo mismo ni pesan igual.
export default function ChipDetail({ menteeUniId, menteeName, menteePhone, menteeCommunity, peerName, peerUniId, peerPhone, peerCommunity, peerLabel = 'Peer', tools, children }) {
  return (
    <div className="chip-detail-body">
      <article className="mentee-card" style={communityStyle(menteeCommunity)}>
        <IoPersonCircleOutline className="mentee-card-avatar" aria-hidden="true"/>
        <p className="mentee-card-id">{menteeUniId}</p>
        <p className="mentee-card-name">{menteeName}</p>
        {menteeCommunity && <span className="community-pill">{menteeCommunity}</span>}

        {menteePhone && (
          <ul className="data-list mentee-card-data">
            <Row label="Teléfono" value={formatPhone(menteePhone)} href={waLink(menteePhone)}/>
          </ul>
        )}
      </article>

      {tools && <div className="mentee-card-tools">{tools}</div>}

      {peerUniId && (
        <>
          <p className="chip-detail-heading">{peerLabel}</p>
          <ul className="data-list">
            <Row label="Nombre" value={peerName}/>
            <Row label="Matrícula" value={peerUniId}/>
            <Row label="Comunidad" value={peerCommunity}/>
            <Row label="WhatsApp" value={formatPhone(peerPhone)} href={waLink(peerPhone)}/>
          </ul>
        </>
      )}

      {children && <div className="chip-detail-actions">{children}</div>}
    </div>
  )
}
