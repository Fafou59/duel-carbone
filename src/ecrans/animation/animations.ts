/**
 * Les animations de l'écran commun (issue 179) : leurs durées, réunies ici pour se régler d'un seul endroit, et ce dont
 * elles se servent (confettis, lignes qui glissent). Quand les jouer : src/navigateur/etape-en-direct.ts. Leur dessin :
 * Animations.css.
 */
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { lancerEclat } from '../../composants/eclat.ts'
import type { DuelDePartie } from '../../domaine/partie.ts'
import type { VueAnimateur } from '../../domaine/seance-messages.ts'
import { glisserDepuis } from '../../navigateur/glissement.ts'

/** La carte ★ d'un Duel thématique reste au centre ce temps-là, puis se range dans le bandeau bleu. */
export const CARTE_THEMATIQUE_MS = 4000
/** La révélation : les barres de la salle montent, le bon Geste s'allume, puis le « ×N » défile. */
export const REVELATION_MS = 2500
/** Sans réponse de la salle (discussion collective), pas de barres à attendre : la révélation est plus courte. */
export const REVELATION_SANS_REPONSE_MS = 1500
/** Le classement intermédiaire : l'ancien ordre, les scores qui montent, les lignes qui glissent. */
export const CLASSEMENT_MS = 2000
/** Le podium, du rang 3 au rang 1, avant le reste de l'écran final. */
export const PODIUM_MS = 4000

/** Le moment où le bon Geste s'allume, dans la révélation. */
export const allumage = (avecReponses: boolean) => (avecReponses ? 1000 : 200)
/** Le temps que met le « ×N » à défiler jusqu'à sa valeur, une fois le bon Geste allumé. */
export const DEFILEMENT_DU_RAPPORT_MS = 1100
/** Dans le classement intermédiaire : quand les scores montent, puis quand les lignes glissent. */
export const MONTEE_DES_SCORES_MS = 400
export const GLISSEMENT_MS = 1150

/** Combien de temps dure l'animation de l'étape affichée ; 0 si elle n'en a pas. */
export function dureeDeLAnimation(vue: VueAnimateur, duels: DuelDePartie[]): number {
  const { etape } = vue
  switch (etape.phase) {
    case 'duel':
      return duels[etape.index].thematique ? CARTE_THEMATIQUE_MS : 0
    case 'revelation':
      return vue.salle[etape.index]?.reponses ? REVELATION_MS : REVELATION_SANS_REPONSE_MS
    case 'classement':
      return vue.classement ? CLASSEMENT_MS : 0
    case 'fin':
      return vue.classement ? PODIUM_MS : 0
    default:
      return 0
  }
}

/**
 * Quand dévoiler chaque médaille du podium, de la dernière à la première : le rang 1 se fait toujours attendre le plus.
 * Deux Participants au même rang ont la même médaille, ils apparaissent donc ensemble.
 */
export function momentsDuPodium(medailles: (string | null)[]): Map<string, number> {
  const presentes = ['bronze', 'argent', 'or'].filter((m) => medailles.includes(m))
  const moments = [[], [1200], [700, 2200], [500, 1400, 2500]][presentes.length]
  return new Map(presentes.map((m, i) => [m, moments[i]]))
}

/**
 * Lance des confettis depuis `origine`, `delai` ms après que `lancer` est devenu vrai. Terminer l'animation avant ce
 * moment les annule ; une fois partis, ils retombent jusqu'au bout, sauf si l'étape change (`cle`).
 */
export function useConfettis(
  origine: RefObject<HTMLElement | null>,
  { lancer, delai, sorte, cle }: { lancer: boolean; delai: number; sorte: 'salle' | 'podium'; cle: string },
) {
  const arreter = useRef(() => {})
  useEffect(() => () => arreter.current(), [cle])
  useEffect(() => {
    if (!lancer) return
    const minuteur = window.setTimeout(() => {
      if (origine.current) arreter.current = lancerEclat(origine.current.getBoundingClientRect(), sorte)
    }, delai)
    return () => window.clearTimeout(minuteur)
  }, [origine, lancer, delai, sorte])
}

/**
 * Une liste dont les lignes (`data-numero`) glissent à leur nouvelle place quand `moment` change. Avec une durée nulle,
 * elles y vont d'un coup, même en plein glissement.
 */
export function useLignesQuiGlissent(moment: string, duree: number): RefObject<HTMLOListElement | null> {
  const liste = useRef<HTMLOListElement>(null)
  const places = useRef<{ moment: string; parNumero: Map<string, DOMRect> } | null>(null)
  useLayoutEffect(() => {
    const lignes = [...(liste.current?.children ?? [])] as HTMLElement[]
    const avant = places.current
    places.current = { moment, parNumero: new Map(lignes.map((li) => [li.dataset.numero ?? '', li.getBoundingClientRect()])) }
    if (!avant || avant.moment === moment || duree === 0) return
    const arrets = lignes.map((li) => glisserDepuis(li, avant.parNumero.get(li.dataset.numero ?? '') ?? null, duree))
    return () => arrets.forEach((arreter) => arreter())
  }, [moment, duree])
  return liste
}
