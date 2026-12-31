import type { ComponentType } from 'react'
import type { Page } from '../navigateur/adresse.ts'
import { ecranALaDemande } from '../navigateur/ecran-a-la-demande.ts'

/**
 * Les quatre pages à lire, chargées à part (#118) : un joueur qui vient jouer ne télécharge pas leur texte avant de
 * jouer. Le fichier de chacune est demandé quand on l'ouvre.
 */
const CHARGER = {
  enSavoirPlus: () => import('./EcranEnSavoirPlus.tsx').then((m) => m.EcranEnSavoirPlus),
  mentionsLegales: () => import('./EcranMentionsLegales.tsx').then((m) => m.EcranMentionsLegales),
  classe: () => import('./EcranClasse.tsx').then((m) => m.EcranClasse),
  groupe: () => import('./EcranGroupe.tsx').then((m) => m.EcranGroupe),
} satisfies Partial<Record<Page, () => Promise<ComponentType>>>

export type NomDePageALire = keyof typeof CHARGER

/** L'écran de chaque page : chargé quand on l'affiche, sauf celui que `preparerLaPage` a déjà apporté. */
export const ECRANS_A_LIRE: Record<NomDePageALire, ComponentType> = {
  enSavoirPlus: ecranALaDemande(CHARGER.enSavoirPlus),
  mentionsLegales: ecranALaDemande(CHARGER.mentionsLegales),
  classe: ecranALaDemande(CHARGER.classe),
  groupe: ecranALaDemande(CHARGER.groupe),
}

export const estUnePageALire = (page: Page): page is NomDePageALire => Object.hasOwn(CHARGER, page)

/**
 * À attendre avant de démarrer le jeu. Une page à lire ouverte par son adresse montre déjà son texte, écrit d'avance
 * dans son fichier HTML (src/pages-fixes) : démarrer sans elle remplacerait ce texte par un écran vide, le temps
 * qu'elle arrive. Pour une page du jeu, il n'y a rien à attendre. N'échoue jamais : si le fichier manque, le jeu démarre
 * quand même, et la barrière d'erreur prend le relais. Rend faux dans ce cas seulement : le texte déjà affiché va
 * disparaître.
 *
 * Seule cette fonction change `ECRANS_A_LIRE`, donc avant le premier affichage : changer de composant en cours de
 * lecture ferait repartir la page du début.
 */
export async function preparerLaPage(page: Page): Promise<boolean> {
  if (!estUnePageALire(page)) return true
  try {
    ECRANS_A_LIRE[page] = await CHARGER[page]()
    return true
  } catch {
    // Le jeu redemandera le fichier en affichant la page.
    return false
  }
}
