// v1.0.0 | 2026-08-14 | Franco De Escondrillas · ft Claude Code

import { useEffect } from 'react'

import { communityAccent } from '../lib/communities.js'

// Pinta la app entera del color de la comunidad. Solo escribe --accent en el
// <html>: los demás tokens de acento (borde, relleno, tinta y el halo del
// fondo) salen de ahí con color-mix en index.css, así que con una línea se
// retiñe el encabezado, la nav, el FAB, los botones y los enlaces.
//
// Va en el <html> y no en un div porque el degradado ambiental vive en <body>,
// que está fuera de #root y no vería una variable puesta más adentro.
export function useCommunityTheme(community) {
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--accent', communityAccent(community))
    // Al desmontar (cerrar sesión) se quita la línea y vuelve el azul del CSS.
    return () => root.style.removeProperty('--accent')
  }, [community])
}
