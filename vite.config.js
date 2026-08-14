// v1.0.0 | 2026-08-13 | Franco De Escondrillas · ft Claude Code

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base tiene que coincidir con la ruta de GitHub Pages del repo, y con la
// URL de redireccion registrada en Supabase (ver SETUP.md).
export default defineConfig({
  plugins: [react()],
  base: '/MenteeMarket/',
})
