import { useEffect, useRef, type RefObject } from 'react'

/**
 * À chaque nouvelle étape d'une Partie ou d'une Survie (Duel, passage de Palier, fin), on remonte en haut de page et on
 * place le focus sur la position (« Duel 3/10 ») ou sur le titre, pour que clavier et lecteur d'écran repartent du bon
 * endroit.
 *
 * Au lancement aussi (#236) : le bouton touché disparaît avec l'accueil, et le focus se perdrait. On attend alors
 * l'image suivante : une fenêtre qui se ferme en lançant la Partie (« Comment ça marche ? ») rend d'abord le focus de
 * son côté. Une Partie rouverte derrière une page à lire est cachée : le navigateur ne lui donne pas le focus.
 */
export function useRepartirDuHaut(etape: string | number, position: RefObject<HTMLElement | null>): void {
  const lancement = useRef(true)
  useEffect(() => {
    if (lancement.current) {
      lancement.current = false
      const image = requestAnimationFrame(() => position.current?.focus())
      return () => cancelAnimationFrame(image)
    }
    window.scrollTo({ top: 0 })
    position.current?.focus()
  }, [etape, position])
}
