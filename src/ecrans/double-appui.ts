import { useLayoutEffect, useRef } from 'react'

/**
 * Un appui arrivé moins de 0,4 s après un changement d'écran est ignoré (issue 222).
 *
 * « Duel suivant » est fixé en bas de l'écran et disparaît au premier appui : le second appui d'un double appui tombait
 * sur ce qui se trouve dessous, une carte (le Duel d'après était répondu, sans retour possible) ou un lien du pied de
 * page. Les deux appuis d'un double appui sont séparés de 0,1 à 0,3 s ; personne ne lit deux Gestes et ne choisit en
 * moins de 0,4 s. Même idée du côté de l'Animateur : DELAI_ENTRE_DEUX_APPUIS_MS (animation/EcranSeance.tsx).
 */
export const DELAI_APRES_CHANGEMENT_MS = 400

/**
 * Protège toute la page, pied de page compris, pendant DELAI_APRES_CHANGEMENT_MS après chaque changement d'`etape`,
 * mais pas à l'arrivée dans la Partie, où un appui rapide peut être voulu (« En savoir plus », par exemple). Le clavier
 * n'est jamais freiné, et rien ne change à l'écran.
 */
export function useProtectionDoubleAppui(etape: string): void {
  const arrivee = useRef(etape)
  // useLayoutEffect : la protection est en place avant que le nouvel écran s'affiche.
  useLayoutEffect(() => {
    if (etape === arrivee.current) return
    const changeeLe = performance.now()
    const surClic = (evenement: MouseEvent) => {
      // detail compte les appuis du doigt ou de la souris : 0 quand le clic vient du clavier (Entrée sur un bouton).
      if (evenement.detail === 0) return
      // timeStamp est l'heure de l'appui lui-même : un téléphone lent, qui le traite en retard, ne fausse pas le calcul.
      if (evenement.timeStamp - changeeLe >= DELAI_APRES_CHANGEMENT_MS) return
      evenement.preventDefault()
      evenement.stopPropagation()
    }
    // « true » : la page voit l'appui avant la carte, le bouton ou le lien touché, et peut donc l'arrêter.
    window.addEventListener('click', surClic, true)
    return () => window.removeEventListener('click', surClic, true)
  }, [etape])
}
