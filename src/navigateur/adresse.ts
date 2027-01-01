/**
 * La navigation entre les pages, sans bibliothèque.
 *
 * Deux sortes d'adresses :
 * - **Les pages à lire ont leur propre chemin** : « /en-savoir-plus », « /mentions-legales », « /classe » et
 *   « /groupe » (les Pages de présentation). Le serveur envoie pour chacune un fichier HTML qui contient déjà son texte (fabriqué au build, src/pages-fixes), lisible par un moteur de
 *   recherche ou un navigateur sans JavaScript. Une ancre (« #… ») ne le permet pas : elle n'est jamais envoyée au
 *   serveur, et Google la confond avec l'accueil.
 * - **Les autres pages restent des ancres de l'accueil**, car elles n'ont rien à faire dans un moteur de recherche :
 *   « /#seance », le choix entre animer et rejoindre une Séance ; « /#animer », l'écran de l'Animateur (Mode
 *   animation) ; « /#rejoindre/K7RM4P », le téléphone du Participant, avec le code de la Séance (celle qu'ouvre le QR
 *   code ; « /#rejoindre » seul demande le code) ; « /#compte », « Retrouver ma progression » (ADR 0009) ;
 *   « /#carnet », le Carnet des Gestes, et « /#carnet/pates », la fiche d'un Geste découvert, ouverte par-dessus
 *   (issue 208).
 *
 * « / » affiche le jeu ; un chemin inconnu, la page « introuvable ».
 *
 * Un lien vers une de ces pages ne recharge pas le jeu (ecouterLesLiens) : l'adresse change par l'API History du
 * navigateur, et React réaffiche la bonne page. Une Partie en cours ou un écran de fin restent en place derrière la
 * page lue. Le bouton « Retour » et les liens partagés fonctionnent comme avant.
 */
import { useEffect, useSyncExternalStore } from 'react'
import { CHEMINS } from '../chemins.ts'
import { PROVENANCE } from './mesure.ts'

export { CHEMINS }

export type Page =
  | 'jeu'
  | 'enSavoirPlus'
  | 'mentionsLegales'
  | 'classe'
  | 'groupe'
  | 'seance'
  | 'animer'
  | 'rejoindre'
  | 'compte'
  | 'carnet'
  | 'introuvable'

/** Les pages qui restent des ancres de l'accueil. */
export const ANCRES = {
  seance: '#seance',
  animer: '#animer',
  rejoindre: '#rejoindre',
  compte: '#compte',
  carnet: '#carnet',
} as const

/** L'adresse de chaque page, pour les liens : complète depuis la racine du site, pour marcher depuis n'importe quelle page. */
export const ADRESSES: Record<Exclude<Page, 'introuvable'>, string> = {
  ...CHEMINS,
  seance: `/${ANCRES.seance}`,
  animer: `/${ANCRES.animer}`,
  rejoindre: `/${ANCRES.rejoindre}`,
  compte: `/${ANCRES.compte}`,
  carnet: `/${ANCRES.carnet}`,
}

/**
 * Les anciennes adresses des pages à lire, quand elles étaient des ancres : les liens déjà partagés doivent mener au
 * même endroit (« #sources » est l'adresse d'avant encore, quand En savoir plus s'appelait « Sources et méthode »).
 */
const ANCIENNES_ANCRES: Record<string, string> = {
  '#en-savoir-plus': CHEMINS.enSavoirPlus,
  '#sources': CHEMINS.enSavoirPlus,
  '#mentions-legales': CHEMINS.mentionsLegales,
}

/** L'accueil : « / », ou « /index.html » (que le service worker du jeu installé peut servir tel quel). */
const estLAccueil = (chemin: string) => chemin === '/' || chemin === '/index.html'

/** Le chemin sans la barre finale (« /en-savoir-plus/ » donne « /en-savoir-plus ») ; « / » reste « / ». */
const sansBarreFinale = (chemin: string) => (chemin.length > 1 ? chemin.replace(/\/+$/, '') : chemin)

/**
 * La nouvelle adresse d'une ancienne ancre (« /#en-savoir-plus » donne « /en-savoir-plus »), ou null. Le jeu la
 * remplace au démarrage (main.tsx) : le serveur ne peut pas le faire, il ne reçoit jamais l'ancre.
 */
export function cheminDeLAncienneAncre(chemin: string, ancre: string): string | null {
  return estLAccueil(chemin) ? (ANCIENNES_ANCRES[ancre] ?? null) : null
}

/** La page désignée par une adresse (son chemin et son ancre). */
export function pageDeLAdresse(chemin: string, ancre: string): Page {
  const propre = sansBarreFinale(chemin)
  if (propre === CHEMINS.enSavoirPlus) return 'enSavoirPlus'
  if (propre === CHEMINS.mentionsLegales) return 'mentionsLegales'
  if (propre === CHEMINS.classe) return 'classe'
  if (propre === CHEMINS.groupe) return 'groupe'
  if (!estLAccueil(propre)) return 'introuvable'
  const ancienne = ANCIENNES_ANCRES[ancre]
  if (ancienne) return ancienne === CHEMINS.enSavoirPlus ? 'enSavoirPlus' : 'mentionsLegales'
  if (ancre === ANCRES.seance) return 'seance'
  if (ancre === ANCRES.compte) return 'compte'
  if (ancre === ANCRES.carnet || ancre.startsWith(`${ANCRES.carnet}/`)) return 'carnet'
  if (ancre === ANCRES.rejoindre || ancre.startsWith(`${ANCRES.rejoindre}/`)) return 'rejoindre'
  return ancre === ANCRES.animer ? 'animer' : 'jeu'
}

/** La page affichée en ce moment. */
export const pageActuelle = (): Page => pageDeLAdresse(window.location.pathname, window.location.hash)

/**
 * L'adresse qu'ouvre le QR code d'une Séance : le téléphone y rejoint la Séance, son code déjà rempli (la page
 * elle-même vient avec le téléphone du Participant, lot 3 du Mode animation).
 */
export const adresseDeRejoindre = (origine: string, code: string): string => `${origine}/${ANCRES.rejoindre}/${code}`

/** Le code écrit dans l'adresse « #rejoindre/K7RM4P » (tel quel, à vérifier), ou une chaîne vide. */
export function codeDeLAdresse(ancre: string = window.location.hash): string {
  if (!ancre.startsWith(`${ANCRES.rejoindre}/`)) return ''
  try {
    return decodeURIComponent(ancre.slice(ANCRES.rejoindre.length + 1))
  } catch {
    return '' // une adresse abîmée (« %E9 » seul) : on demandera le code
  }
}

/**
 * Inscrit le code de la Séance dans l'adresse de la page ouverte, pour qui l'a tapé à la main : « #rejoindre » devient
 * « #rejoindre/K7RM4P ». Une page rechargée se distingue ainsi d'une nouvelle visite. L'adresse est remplacée, sans
 * entrée de plus dans l'historique : le bouton Retour ne change pas.
 */
export function inscrireLeCode(code: string): void {
  window.history.replaceState(window.history.state, '', `${ANCRES.rejoindre}/${code}`)
}

/** L'ancre de la fiche d'un Geste dans le Carnet : « #carnet/pates ». */
export const adresseDeFiche = (idGeste: string): string => `${ANCRES.carnet}/${encodeURIComponent(idGeste)}`

/** Le Geste dont la fiche est ouverte (« #carnet/pates »), tel qu'écrit dans l'adresse (à vérifier), ou une chaîne vide. */
export function ficheDeLAdresse(ancre: string = window.location.hash): string {
  if (!ancre.startsWith(`${ANCRES.carnet}/`)) return ''
  try {
    return decodeURIComponent(ancre.slice(ANCRES.carnet.length + 1))
  } catch {
    return '' // une adresse abîmée : on montre le Carnet, sans fiche
  }
}

/**
 * L'événement envoyé quand le jeu change lui-même d'adresse (naviguer). Le navigateur ne prévient pas dans ce cas :
 * « popstate » ne part qu'avec les boutons Retour et Suivant, « hashchange » qu'avec un changement d'ancre fait par lui.
 */
export const CHANGEMENT_D_ADRESSE = 'duel-carbone:adresse'

/** Va à une adresse du jeu sans recharger la page : une entrée de plus dans l'historique, sauf si on y est déjà. */
export function naviguer(adresse: string): void {
  const cible = new URL(adresse, window.location.href)
  const actuelle = window.location
  const memeAdresse =
    cible.pathname === actuelle.pathname && cible.search === actuelle.search && cible.hash === actuelle.hash
  if (!memeAdresse) window.history.pushState(null, '', `${cible.pathname}${cible.search}${cible.hash}`)
  window.dispatchEvent(new Event(CHANGEMENT_D_ADRESSE))
}

/**
 * Un lien vers une page du jeu (et pas vers un passage de la page, comme les liens du sommaire « #lecture-… ») : un
 * chemin connu, sans ancre, ou l'accueil avec l'ancre d'une page. Un lien marqué d'une provenance (« ?ref=seance », à
 * la fin d'une Séance) recharge la page : c'est au chargement que la mesure compte l'arrivée et retient sa provenance.
 */
export function estUnLienDePage(cible: URL, origine: string = window.location.origin): boolean {
  if (cible.origin !== origine) return false
  if (cible.searchParams.has(PROVENANCE)) return false
  const chemin = sansBarreFinale(cible.pathname)
  const cheminConnu = Object.values(CHEMINS).some((c) => c === chemin) || chemin === '/index.html'
  if (!cheminConnu) return false
  if (cible.hash === '' || cible.hash === '#') return true
  return estLAccueil(chemin) && pageDeLAdresse(chemin, cible.hash) !== 'jeu'
}

/**
 * Le clavier repart du haut de la page, comme après un lien vers une ancre : sans cela, la touche Tab reprendrait là où
 * était le lien qu'on vient de suivre, au milieu de la nouvelle page. Un lecteur d'écran lit alors le titre de l'onglet.
 */
function repartirDuHaut() {
  const corps = document.body
  corps.setAttribute('tabindex', '-1')
  corps.focus({ preventScroll: true })
  corps.removeAttribute('tabindex')
}

/**
 * Les écrans qui ne placent pas eux-mêmes le focus. Les autres pages le mettent sur leur titre : passer d'abord par le
 * haut de la page ferait lire le titre de l'onglet avant, à chaque lien (#236).
 */
const SANS_FOCUS_A_L_ARRIVEE: readonly Page[] = ['jeu', 'animer', 'rejoindre']

/** Les clics sur les liens des pages du jeu (voir useLiensSansRechargement). */
function ecouterLesLiens(): () => void {
  const auClic = (evenement: MouseEvent) => {
    if (evenement.defaultPrevented || evenement.button !== 0) return
    if (evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return
    const lien = evenement.target instanceof Element ? evenement.target.closest('a') : null
    if (!lien || !lien.hasAttribute('href') || lien.hasAttribute('download')) return
    if (lien.target && lien.target !== '_self') return
    const cible = new URL(lien.href, window.location.href)
    if (!estUnLienDePage(cible)) return
    evenement.preventDefault()
    if (SANS_FOCUS_A_L_ARRIVEE.includes(pageDeLAdresse(cible.pathname, cible.hash))) repartirDuHaut()
    naviguer(cible.href)
  }
  document.addEventListener('click', auClic)
  return () => document.removeEventListener('click', auClic)
}

/** Combien d'écrans demandent l'écoute des liens : elle est posée une seule fois, et retirée avec le dernier. */
let demandes = 0
let retirer: (() => void) | null = null

/**
 * Les liens vers les pages du jeu changent de page sans recharger. Un clic déjà pris en charge par le jeu
 * (preventDefault), un clic avec Ctrl, Maj ou la molette (ouvrir dans un autre onglet), un lien vers un autre site ou
 * vers un fichier : le navigateur fait comme d'habitude. Demandé par Racine (toujours là) et par App (que les tests
 * affichent seule) : l'écoute n'est posée qu'une fois.
 */
export function useLiensSansRechargement(): void {
  useEffect(() => {
    demandes += 1
    if (demandes === 1) retirer = ecouterLesLiens()
    return () => {
      demandes -= 1
      if (demandes === 0) {
        retirer?.()
        retirer = null
      }
    }
  }, [])
}

const surveiller = (prevenir: () => void) => {
  window.addEventListener('hashchange', prevenir)
  window.addEventListener('popstate', prevenir)
  window.addEventListener(CHANGEMENT_D_ADRESSE, prevenir)
  return () => {
    window.removeEventListener('hashchange', prevenir)
    window.removeEventListener('popstate', prevenir)
    window.removeEventListener(CHANGEMENT_D_ADRESSE, prevenir)
  }
}

/** La page demandée par l'adresse, tenue à jour quand elle change. */
export function usePage(): Page {
  // useSyncExternalStore : la façon prévue par React de suivre une valeur qui vit hors de React (ici, l'adresse).
  return useSyncExternalStore(surveiller, pageActuelle)
}

/** PROTOTYPE du Tournoi : l'ancre telle quelle, tenue à jour. */
export const useAncre = (): string => useSyncExternalStore(surveiller, () => window.location.hash)

/** Le Geste dont la fiche est ouverte dans le Carnet, tenu à jour quand l'adresse change. */
export function useFicheOuverte(): string {
  return useSyncExternalStore(surveiller, () => ficheDeLAdresse())
}
