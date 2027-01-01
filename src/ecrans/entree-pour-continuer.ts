import { useEffect, useRef } from 'react'

/**
 * Raccourci clavier : tant que `actif` est vrai, Entrée passe à la suite (Duel suivant, score, Palier), où que soit le
 * focus. Une touche tenue enfoncée est ignorée : celle qui vient de quitter un écran ne saute pas le suivant.
 */
export function useEntreePourContinuer(actif: boolean, continuer: () => void): void {
  // La fonction reçue peut changer à chaque affichage : on garde la dernière, sans rebrancher l'écoute du clavier.
  const continuerAJour = useRef(continuer)
  useEffect(() => {
    continuerAJour.current = continuer
  })
  useEffect(() => {
    if (!actif) return
    const surTouche = (evenement: KeyboardEvent) => {
      if (evenement.key !== 'Enter' || evenement.repeat || evenement.defaultPrevented) return
      if (evenement.altKey || evenement.ctrlKey || evenement.metaKey || evenement.shiftKey) return
      // Sur un lien ou un bouton, Entrée garde son rôle habituel (ouvrir le lien, cliquer le bouton). Sauf sur la carte
      // qu'on vient de choisir : elle garde le focus, mais ne fait plus rien.
      const cible = evenement.target
      if (cible instanceof Element && cible.closest('a, button:not([aria-disabled="true"]), input, select, textarea, [contenteditable]')) return
      // On « consomme » la touche : Firefox active un bouton avec Entrée un instant après l'appui (« keypress »).
      // Sans cela, l'Entrée qui ouvre un Duel thématique cliquait aussitôt « Au Duel ! » et fermait l'annonce.
      evenement.preventDefault()
      continuerAJour.current()
    }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [actif])
}
