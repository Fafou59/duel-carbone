import { useContext, type ReactNode } from 'react'
import { ContexteDuRenduFixe } from './rendu-fixe.ts'

/**
 * Ce qui dépend de l'appareil du joueur (le réglage du Rappel, le guide d'installation) : absent de la page fixe, où
 * il n'aurait aucun sens, et affiché dès que le jeu s'ouvre dans le navigateur. Le texte qui l'explique, lui, est
 * dans la page fixe.
 */
export function SeulementDansLeNavigateur({ children }: { children: ReactNode }) {
  return useContext(ContexteDuRenduFixe) ? null : children
}
