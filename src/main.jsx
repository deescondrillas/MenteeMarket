// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { createRoot } from 'react-dom/client'
import { StrictMode } from 'react'

import './styles/index.css'
import './styles/theme.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(<StrictMode><App/></StrictMode>)
