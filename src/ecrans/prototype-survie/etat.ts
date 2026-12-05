/**
 * PROTOTYPE (jetable, branche prototype/survie-ecrans, issue 168) : les réglages du prototype, lus dans l'adresse
 * (« ?suivi=B&boss=A… ») pour qu'un lien partagé montre exactement la même chose.
 */
import { useSyncExternalStore } from 'react'

export const QUESTIONS = {
  suivi: { titre: 'Suivi pendant la Survie', variantes: { A: 'Barre de Palier', B: 'Compteur', C: 'Sentier' } },
  boss: { titre: 'Annonce du Boss', variantes: { A: 'Carte et bandeau', B: 'Plein écran', C: 'Dans le Duel' } },
  palier: { titre: 'Passage de Palier', variantes: { A: 'Écran « Palier 3 »', B: 'Dans la révélation', C: 'Bilan du Palier' } },
  fin: { titre: 'Fin de Survie', variantes: { A: 'Comme une Partie', B: 'Par Paliers' } },
} as const

export type Question = keyof typeof QUESTIONS

const EVENEMENT = 'prototype-survie'

export function changerParametre(nom: string, valeur: string) {
  const adresse = new URL(window.location.href)
  adresse.searchParams.set(nom, valeur)
  window.history.replaceState(null, '', adresse)
  window.dispatchEvent(new Event(EVENEMENT))
}

const surveiller = (prevenir: () => void) => {
  window.addEventListener(EVENEMENT, prevenir)
  window.addEventListener('popstate', prevenir)
  return () => {
    window.removeEventListener(EVENEMENT, prevenir)
    window.removeEventListener('popstate', prevenir)
  }
}

export function useParametre(nom: string, defaut: string): string {
  return useSyncExternalStore(surveiller, () => new URLSearchParams(window.location.search).get(nom) ?? defaut)
}

/** La variante choisie pour une question (A par défaut). */
export function useVariante(question: Question): string {
  const valeur = useParametre(question, 'A')
  return valeur in QUESTIONS[question].variantes ? valeur : 'A'
}

export const useRecord = (): number => Number(useParametre('record', '12')) || 0
