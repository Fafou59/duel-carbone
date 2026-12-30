/**
 * Les pages fixes, fabriquées au build (scripts/pages-fixes.ts) : En savoir plus, Mentions légales, les Pages de
 * présentation (pour la classe, pour les groupes) et la page « introuvable ». Chacune est le même écran React que dans le jeu, affiché une fois pour toutes dans Node et écrit
 * dans un fichier HTML. Le texte n'existe donc qu'à un seul endroit, l'écran.
 *
 * Ce fichier n'est jamais chargé par le navigateur.
 */
import type { ReactNode } from 'react'
import { renderToString } from 'react-dom/server'
import { ContexteDuRenduFixe } from '../composants/rendu-fixe.ts'
import { EcranClasse } from '../ecrans/EcranClasse.tsx'
import { EcranEnSavoirPlus } from '../ecrans/EcranEnSavoirPlus.tsx'
import { EcranGroupe } from '../ecrans/EcranGroupe.tsx'
import { EcranIntrouvable } from '../ecrans/EcranIntrouvable.tsx'
import { EcranMentionsLegales } from '../ecrans/EcranMentionsLegales.tsx'
import { PAGES_FIXES, type PageFixe } from '../referencement.ts'
import { Coquille } from './Coquille.tsx'
import { composerPageFixe, type FichiersDeLaPage } from './composer.ts'

const ECRANS: Record<PageFixe['page'], () => ReactNode> = {
  enSavoirPlus: () => <EcranEnSavoirPlus />,
  mentionsLegales: () => <EcranMentionsLegales />,
  classe: () => <EcranClasse />,
  groupe: () => <EcranGroupe />,
  introuvable: () => <EcranIntrouvable />,
}

/** Le texte HTML d'une page fixe : son écran dans la coquille du jeu, sans ce qui dépend de l'appareil. */
export function rendrePageFixe(page: PageFixe['page']): string {
  return renderToString(
    <ContexteDuRenduFixe.Provider value={true}>
      <Coquille>{ECRANS[page]()}</Coquille>
    </ContexteDuRenduFixe.Provider>,
  )
}

/**
 * Toutes les pages fixes, à partir de index.html tel que Vite l'a construit : le nom du fichier et son contenu.
 * `fichiers` : pour chaque page chargée à part, ses styles et son code, tels que le build les a nommés.
 */
export function fabriquerLesPagesFixes(
  gabarit: string,
  fichiers: Partial<Record<PageFixe['page'], FichiersDeLaPage>> = {},
): { fichier: string; html: string }[] {
  return PAGES_FIXES.map((page) => ({
    fichier: page.fichier,
    html: composerPageFixe(gabarit, page, rendrePageFixe(page.page), fichiers[page.page]),
  }))
}
