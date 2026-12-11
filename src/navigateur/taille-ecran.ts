/**
 * La taille de l'écran, pour les mises en page dont la structure change (l'écran de l'Animateur : une colonne à droite
 * sur un projecteur, une simple ligne en haut sur un téléphone). Quand seules les tailles changent, une règle @media
 * dans la feuille de style suffit.
 */
import { useCallback, useSyncExternalStore } from 'react'

/**
 * Un petit écran : moins de 1000 px de large, ou moins de 500 px de haut (un téléphone en paysage, même très large).
 * ModeAnimation.css emploie la condition contraire pour l'écran projeté : les deux vont ensemble.
 */
export const PETIT_ECRAN = '(max-width: 999.98px), (max-height: 499.98px)'
export const PORTRAIT = '(orientation: portrait)'
/** Un téléphone tenu debout : assez étroit pour qu'on propose de le tourner (pas une tablette). */
export const TELEPHONE_DEBOUT = '(orientation: portrait) and (max-width: 599.98px)'

/** L'écran répond-il à cette condition ? Se met à jour tout seul (téléphone tourné, fenêtre agrandie). */
export function useMedia(requete: string): boolean {
  const abonner = useCallback(
    (prevenir: () => void) => {
      const liste = window.matchMedia?.(requete)
      liste?.addEventListener?.('change', prevenir)
      return () => liste?.removeEventListener?.('change', prevenir)
    },
    [requete],
  )
  return useSyncExternalStore(abonner, () => window.matchMedia?.(requete).matches ?? false)
}
