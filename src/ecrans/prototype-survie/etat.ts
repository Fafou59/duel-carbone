/**
 * PROTOTYPE (jetable, branche prototype/survie-ecrans, issue 168) : les réglages du prototype, lus dans l'adresse
 * (« ?record=20&aide=oui ») pour qu'un lien partagé montre exactement la même chose.
 */
import { useSyncExternalStore } from 'react'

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

export const useRecord = (): number => Number(useParametre('record', '12')) || 0
