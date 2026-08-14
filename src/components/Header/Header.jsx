// v2.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { GiShoppingBag } from 'react-icons/gi'
import { MdNotificationsNone } from 'react-icons/md'

import './Header.css'

export default function Header({ unread, onOpenNotifications }) {
  const label = unread > 0
    ? `Notificaciones, ${unread} sin leer`
    : 'Notificaciones'

  return (
    <header className="app-header">
      <div className="app-brand">
        <GiShoppingBag className="app-mark" aria-hidden="true"/>
        <h1 className="app-title">MenteeMarket</h1>
      </div>
      <button className="bell" onClick={onOpenNotifications} aria-label={label}>
        <MdNotificationsNone size={24} aria-hidden="true"/>
        {unread > 0 && <span className="bell-badge">{unread > 9 ? '9+' : unread}</span>}
      </button>
    </header>
  )
}
