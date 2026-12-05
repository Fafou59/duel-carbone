/**
 * PROTOTYPE (jetable, branche prototype/carnet, issue 165) : l'écran du Carnet des Gestes.
 *
 * Les variantes de la page #carnet, choisies par « ?variante=D|E » dans l'adresse (la barre noire en bas de
 * l'écran la change), avec un Carnet de démonstration dont on choisit la taille (« ?carnet=47 »). Rien n'est gardé :
 * le Carnet est tiré d'une graine fixe, toujours le même pour une taille donnée.
 */
import { useSyncExternalStore } from 'react'
import { GESTES_CALCULES, INSTANTANE } from '../../donnees/index.ts'
import { THEMATIQUES } from '../../donnees/referentiel.ts'
import type { GesteCalcule } from '../../domaine/geste.ts'
import { hasardReproductible, melanger } from '../../domaine/hasard.ts'

/**
 * Deuxième tour (retours de Fabien sur le premier, du 05/12) : une seule page, qui reprend la grille d'icônes sans
 * texte (A), les ombres (C), la fiche en fenêtre sans Conseil (A) qu'on parcourt en glissant le doigt (C),
 * l'invitation au Compte de A et le compteur de C. Seule question encore ouverte : ranger ou non par Thématique.
 * Le premier tour (variantes A, B, C) reste dans l'historique de la branche (commit d77a0ef).
 */
export type Variante = 'D' | 'E'
export const VARIANTES: { cle: Variante; nom: string }[] = [
  { cle: 'E', nom: 'Une seule grille (ordre du catalogue), retenue' },
  { cle: 'D', nom: 'Une grille par Thématique' },
]
export const TAILLES = [0, 12, 47, 120, GESTES_CALCULES.length]

const EVENEMENT = 'prototype-carnet'
const surveiller = (prevenir: () => void) => {
  window.addEventListener(EVENEMENT, prevenir)
  window.addEventListener('popstate', prevenir)
  return () => {
    window.removeEventListener(EVENEMENT, prevenir)
    window.removeEventListener('popstate', prevenir)
  }
}
const parametre = (nom: string) => new URLSearchParams(window.location.search).get(nom)

const lireVariante = (): Variante => {
  // E par défaut : la grille unique, retenue par Fabien au troisième tour.
  return parametre('variante') === 'D' ? 'D' : 'E'
}
const lireTaille = (): number => {
  const n = Number(parametre('carnet') ?? 47)
  return Number.isFinite(n) ? Math.max(0, Math.min(GESTES_CALCULES.length, n)) : 47
}

export const useVariante = () => useSyncExternalStore(surveiller, lireVariante)

/** L'entrée de l'accueil et la ligne de fin de Partie, encore à choisir : celles du premier tour (« ?accroche=A|B|C »). */
export type Accroche = 'A' | 'B' | 'C'
const lireAccroche = (): Accroche => {
  const a = parametre('accroche')
  return a === 'B' || a === 'C' ? a : 'A'
}
export const useAccroche = () => useSyncExternalStore(surveiller, lireAccroche)
export const useTaille = () => useSyncExternalStore(surveiller, lireTaille)

/** Change un paramètre de l'adresse sans recharger la page ni toucher à l'ancre (#carnet…). */
export function changerParametre(nom: 'variante' | 'carnet' | 'accroche', valeur: string) {
  const adresse = new URL(window.location.href)
  adresse.searchParams.set(nom, valeur)
  window.history.replaceState(window.history.state, '', adresse)
  window.dispatchEvent(new Event(EVENEMENT))
}

/** Le Geste ouvert par l'adresse « #carnet/<id> », s'il y en a un. */
const lireGesteOuvert = () => {
  const ancre = window.location.hash
  return ancre.startsWith('#carnet/') ? decodeURIComponent(ancre.slice('#carnet/'.length)) : ''
}
const surveillerAncre = (prevenir: () => void) => {
  window.addEventListener('hashchange', prevenir)
  return () => window.removeEventListener('hashchange', prevenir)
}
export const useGesteOuvert = () => useSyncExternalStore(surveillerAncre, lireGesteOuvert)

// ─── Le Carnet de démonstration ───────────────────────────────────────────────────────────────

/** L'ordre dans lequel le joueur de démonstration découvre les Gestes (tiré une fois pour toutes). */
const ORDRE_DE_DECOUVERTE = melanger(
  GESTES_CALCULES.map((g) => g.id),
  hasardReproductible(165),
)

export type Carnet = {
  /** Les Gestes découverts, dans l'ordre de leur découverte (le plus ancien d'abord). */
  ordre: string[]
  decouverts: Set<string>
  /** Les 3 derniers découverts : ceux de la dernière Partie. */
  nouveaux: Set<string>
  total: number
}

export function carnetDeDemonstration(taille: number): Carnet {
  const ordre = ORDRE_DE_DECOUVERTE.slice(0, taille)
  return {
    ordre,
    decouverts: new Set(ordre),
    nouveaux: new Set(ordre.slice(-3)),
    total: GESTES_CALCULES.length,
  }
}

export const useCarnet = () => carnetDeDemonstration(useTaille())

// ─── Ce que la fiche d'un Geste affiche ──────────────────────────────────────────────────────

/** La Thématique ADEME d'un Geste (l'Easter Egg, hors ADEME, est rangé avec le Numérique). */
export function thematiqueDe(geste: GesteCalcule): string {
  const slug = INSTANTANE.equivalents.find((e) => e.slug === geste.equivalent.slug)?.thematique ?? 'numerique'
  return THEMATIQUES.find((t) => t.slug === slug)?.nom ?? 'Numérique'
}

/** Les Gestes rangés par Thématique, dans l'ordre des Thématiques de l'ADEME, puis du catalogue. */
export const PAR_THEMATIQUE: { nom: string; gestes: GesteCalcule[] }[] = (() => {
  const rayons = new Map<string, GesteCalcule[]>(THEMATIQUES.map((t) => [t.nom, []]))
  for (const g of GESTES_CALCULES) rayons.get(thematiqueDe(g))?.push(g)
  return [...rayons].filter(([, gestes]) => gestes.length > 0).map(([nom, gestes]) => ({ nom, gestes }))
})()

export const geste = (id: string): GesteCalcule => GESTES_CALCULES.find((g) => g.id === id)!

/** Le texte lu d'un Geste : « Manger un steak de bœuf, 150 g ». */
export const libelle = (g: GesteCalcule) => `${g.titre}, ${g.sousTitre}`

/** Le faux bouton « Créer un compte » : le Compte n'existe pas encore (lot 1 de l'issue 163). */
export const creerUnCompte = () =>
  window.alert('Prototype : la création du Compte (Code de connexion par e-mail) arrive avec le lot 1 de l’issue 163.')
