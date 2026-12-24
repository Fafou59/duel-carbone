import { createEvent, fireEvent } from '@testing-library/react'

/**
 * Touche un élément du doigt, `apresMs` après l'instant présent (l'heure arrêtée de `vi.useFakeTimers()`).
 *
 * `fireEvent.click` seul ressemble à un clic du clavier (detail: 0). Un vrai toucher a detail: 1, et porte l'heure de
 * l'appui, que jsdom compte autrement que les navigateurs : on l'écrit donc à la main.
 * Renvoie false si le toucher a été annulé (un lien touché ne s'ouvre pas).
 */
export function toucher(element: Element, apresMs: number, { detail = 1 } = {}): boolean {
  const evenement = createEvent.click(element, { detail })
  Object.defineProperty(evenement, 'timeStamp', { value: performance.now() + apresMs })
  return fireEvent(element, evenement)
}
