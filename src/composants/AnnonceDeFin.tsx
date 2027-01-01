import { useEffect, useState } from 'react'

/** Le temps que le titre de la fin, qui reçoit le focus, commence à être lu : l'annonce vient à sa suite. */
export const DELAI_DE_L_ANNONCE_MS = 500

/**
 * À la fin d'une Partie ou d'une Survie, le focus va sur le titre, et un lecteur d'écran ne lit que lui. Cette annonce,
 * invisible, dit la suite : le score, la série ou le record, et ce qu'on trouve plus bas (#236). La zone est vide à
 * l'arrivée, car un lecteur d'écran n'annonce que ce qui change dedans.
 */
export function AnnonceDeFin({ texte }: { texte: string }) {
  const [annonce, setAnnonce] = useState('')
  useEffect(() => {
    const minuteur = window.setTimeout(() => setAnnonce(texte), DELAI_DE_L_ANNONCE_MS)
    return () => window.clearTimeout(minuteur)
  }, [texte])
  return (
    <p className="visuellement-cache" aria-live="polite">
      {annonce}
    </p>
  )
}
