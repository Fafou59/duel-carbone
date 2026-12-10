/**
 * Quand jouer l'animation d'une étape de la Séance (issue 179) : seulement si cet écran a vu l'étape changer sous ses
 * yeux. Une page rechargée, ou un téléphone qui se reconnecte, reçoit d'abord l'état où en est la Séance : il l'affiche
 * tout de suite, sans rejouer ce que la salle a déjà vu.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { EtatDeConnexion } from './seance.ts'

/**
 * Suit les étapes reçues du serveur. `surEtat` se branche sur la connexion, `surEtape` sur chaque vue reçue (avec la
 * clé de son étape : « duel-3 »). `enDirect` est la clé de l'étape vue arriver en direct, ou null.
 */
export function useEtapeEnDirect() {
  const [enDirect, setEnDirect] = useState<string | null>(null)
  // La dernière étape reçue par la connexion en cours ; null tant qu'elle n'en a donné aucune.
  const derniere = useRef<string | null>(null)

  const surEtat = useCallback((etat: EtatDeConnexion) => {
    if (etat !== 'connecte') derniere.current = null
  }, [])

  const surEtape = useCallback((cle: string) => {
    const precedente = derniere.current
    derniere.current = cle
    if (precedente === null) setEnDirect(null)
    else if (precedente !== cle) setEnDirect(cle)
    // La même étape, renvoyée parce que quelqu'un a répondu ou est arrivé : l'animation en cours continue.
  }, [])

  return { enDirect, surEtat, surEtape }
}

/**
 * Une animation de `duree` ms, une seule fois pour cette clé. `enCours` passe à faux tout seul à la fin, ou dès que l'on
 * appelle `finir`. Pas d'animation sans clé, ou avec une durée nulle.
 */
export function useAnimation(cle: string | null, duree: number): { enCours: boolean; finir: () => void } {
  const [finie, setFinie] = useState<string | null>(null)
  const enCours = cle !== null && duree > 0 && finie !== cle
  useEffect(() => {
    if (!enCours) return
    const minuteur = window.setTimeout(() => setFinie(cle), duree)
    return () => window.clearTimeout(minuteur)
  }, [enCours, cle, duree])
  return { enCours, finir: () => setFinie(cle) }
}
