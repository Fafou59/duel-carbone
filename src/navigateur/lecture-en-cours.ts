/**
 * La lecture commencée avant l'arrivée du jeu (#240).
 *
 * Une page fixe (src/pages-fixes) montre son texte tout de suite ; le jeu arrive ensuite et remplace toute la page par
 * la même, devenue interactive. Sur un réseau lent, on a déjà pu descendre dans le texte, ou ouvrir un lien vers une
 * partie (« /groupe#lecture-distance ») : la page doit rester au même endroit, et le clavier aussi.
 *
 * Garder seulement la hauteur de défilement ne suffit pas : le jeu ajoute des passages propres à l'appareil (le réglage
 * du Rappel, le guide d'installation), qui poussent le texte vers le bas. On retient donc le premier passage visible.
 */
import { CHANGEMENT_D_ADRESSE } from './adresse.ts'

/** Les passages qui servent de repère, dans une page à lire. */
const PASSAGES = '.lecture :is(h2, h3, h4, p, li)'

let texteDejaLa = false

/**
 * Vrai tant qu'on lit la page dont le texte était affiché avant le jeu : elle ne remonte pas en haut et ne prend pas le
 * focus. Faux dès le premier changement de page, où l'on repart du haut comme d'habitude.
 */
export const laPageEtaitDejaLa = (): boolean => texteDejaLa

/** Oublie la page déjà là : la prochaine s'ouvre comme d'habitude. */
export function oublierLaPageDejaLa(): void {
  texteDejaLa = false
}

/** Le premier passage visible dont le texte est unique dans la page, et sa hauteur à l'écran. */
function premierPassageVisible(racine: Element): { texte: string; haut: number } | null {
  const passages = [...racine.querySelectorAll(PASSAGES)]
  const combien = new Map<string, number>()
  for (const { textContent } of passages) combien.set(textContent, (combien.get(textContent) ?? 0) + 1)
  for (const passage of passages) {
    const { top, bottom } = passage.getBoundingClientRect()
    if (bottom > 0 && combien.get(passage.textContent) === 1) return { texte: passage.textContent, haut: top }
  }
  return null
}

/** Comment retrouver, dans la nouvelle page, l'élément où est le clavier : par son identifiant ou l'adresse du lien. */
function elementActif(racine: Element): string | null {
  const actif = document.activeElement
  if (!actif || !racine.contains(actif)) return null
  if (actif.id) return `#${CSS.escape(actif.id)}`
  const adresse = actif.getAttribute('href')
  return adresse ? `a[href="${CSS.escape(adresse)}"]` : null
}

/** La partie demandée par l'adresse (« #lecture-distance »), si elle existe dans la page. */
function partieDemandee(racine: Element): Element | null {
  const { hash } = window.location
  return hash.startsWith('#lecture-') ? racine.querySelector(`#${CSS.escape(hash.slice(1))}`) : null
}

/**
 * Affiche le jeu à la place d'une page fixe, sans déranger la lecture. `afficher` doit remplacer la page avant de
 * rendre la main (flushSync) : le navigateur ne montre alors jamais la page au mauvais endroit.
 */
export function remplacerSansDeranger(racine: Element, afficher: () => void): void {
  const passage = premierPassageVisible(racine)
  const actif = elementActif(racine)
  const enHaut = window.scrollY === 0

  texteDejaLa = true
  // Écoutés avant ceux de React (posés par `afficher`) : au changement de page, elle s'affiche déjà comme d'habitude.
  window.addEventListener('popstate', oublierLaPageDejaLa, { once: true })
  window.addEventListener(CHANGEMENT_D_ADRESSE, oublierLaPageDejaLa, { once: true })
  afficher()

  if (actif) racine.querySelector<HTMLElement>(actif)?.focus({ preventScroll: true })
  if (enHaut) {
    // Le jeu est arrivé avant que le navigateur descende à la partie demandée : on y va à sa place.
    partieDemandee(racine)?.scrollIntoView({ behavior: 'instant', block: 'start' })
    return
  }
  const retrouve = passage && [...racine.querySelectorAll(PASSAGES)].find((p) => p.textContent === passage.texte)
  if (retrouve) {
    window.scrollBy({ top: retrouve.getBoundingClientRect().top - passage.haut, behavior: 'instant' })
  }
}
