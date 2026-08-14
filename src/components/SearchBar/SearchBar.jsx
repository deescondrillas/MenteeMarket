// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { MdClose, MdSearch } from 'react-icons/md'

import './SearchBar.css'

export default function SearchBar({ value, onChange }) {
  return (
    <div className="search-bar">
      <MdSearch className="search-icon" size={20} aria-hidden="true"/>
      <input
        className="search-input"
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Busca por matricula o nombre"
        aria-label="Buscar un Mentee en el market"
        autoComplete="off"
        enterKeyHint="search"
      />
      {value && (
        <button className="search-clear" onClick={() => onChange('')} aria-label="Limpiar busqueda">
          <MdClose size={18} aria-hidden="true"/>
        </button>
      )}
    </div>
  )
}
