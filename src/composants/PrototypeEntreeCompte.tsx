/*
 * PROTOTYPE, À JETER (issue 163) : où mettre l'entrée du Compte, en haut à droite, sur la ligne du logo ?
 *
 * Quatre variantes (plus « 0 », la place d'aujourd'hui, pour comparer), choisies par ?variante= dans l'adresse
 * et par la barre flottante en bas de l'écran (flèches, ou ← → au clavier). ?etat=connecte simule un appareil
 * connecté, pour voir « Mon compte » sans se connecter pour de vrai.
 *
 * Rien ne s'affiche tant que le Compte est fermé (la production) : mêmes règles que l'entrée de l'accueil.
 * La barre ne s'affiche jamais sur duelcarbone.fr. Ce code ne doit pas être fusionné : la variante choisie
 * sera reconstruite proprement.
 */
import { useSyncExternalStore, type ReactNode } from 'react'
import type { EtatDuCompte } from '../navigateur/compte.ts'
import { ADRESSES } from '../navigateur/adresse.ts'
import './PrototypeEntreeCompte.css'

export type Variante = '0' | 'A' | 'B' | 'C' | 'D'

const VARIANTES: { cle: Variante; nom: string }[] = [
  { cle: '0', nom: "Aujourd'hui : lien en bas de l'accueil" },
  { cle: 'A', nom: 'Pilule : icône et texte' },
  { cle: 'B', nom: 'Icône seule, initiale une fois connecté' },
  { cle: 'C', nom: 'Icône et légende, même en partie' },
  { cle: 'D', nom: "Lien, sur l'accueil seulement" },
]

// --- L'adresse (?variante=…&etat=…) : la source de vérité, pour qu'un lien partagé montre la même chose. ---

const EVENEMENT = 'prototype-entree-compte'
const surveiller = (rappel: () => void) => {
  window.addEventListener(EVENEMENT, rappel)
  window.addEventListener('popstate', rappel)
  return () => {
    window.removeEventListener(EVENEMENT, rappel)
    window.removeEventListener('popstate', rappel)
  }
}
const lire = () => window.location.search

function ecrire(cle: string, valeur: string | null) {
  const parametres = new URLSearchParams(window.location.search)
  if (valeur === null) parametres.delete(cle)
  else parametres.set(cle, valeur)
  const recherche = parametres.toString()
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${recherche ? `?${recherche}` : ''}${window.location.hash}`)
  window.dispatchEvent(new Event(EVENEMENT))
}

export function usePrototype(): { variante: Variante; simuleConnecte: boolean } {
  const recherche = useSyncExternalStore(surveiller, lire)
  const parametres = new URLSearchParams(recherche)
  const demandee = parametres.get('variante')?.toUpperCase()
  const variante = VARIANTES.find((v) => v.cle === demandee)?.cle ?? 'A'
  return { variante, simuleConnecte: parametres.get('etat') === 'connecte' }
}

// --- Les icônes ---

/** Dessin maison : une silhouette pleine, de la couleur du texte (currentColor), lisible en clair comme en sombre. */
function SilhouetteMaison() {
  return (
    <svg className="pec__silhouette" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="8" r="4.2" fill="currentColor" />
      <path d="M3.8 20.6c.7-4.3 4.1-7 8.2-7s7.5 2.7 8.2 7c.1.5-.3.9-.8.9H4.6c-.5 0-.9-.4-.8-.9z" fill="currentColor" />
    </svg>
  )
}

/** Fluent Emoji Flat, « Bust in silhouette » (Microsoft, MIT), tel quel. */
function BusteFluent() {
  return (
    <svg className="pec__buste" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M23.8095 28.93L24.5 26L23.8095 22.93C21.4177 20.7003 18.2694 19.4604 14.9995 19.4604C11.7295 19.4604 8.58125 20.7003 6.18945 22.93L5.5 26L6.18945 28.93H23.8095Z" fill="#321B41" />
      <path d="M16.3395 3.07001H13.6495C12.9377 3.0709 12.2343 3.22377 11.5863 3.51839C10.9383 3.81301 10.3607 4.2426 9.89205 4.77842C9.42345 5.31424 9.07465 5.94394 8.86899 6.62541C8.66333 7.30688 8.60555 8.02441 8.69951 8.73001L8.7776 9.93427C7.82134 10.0842 7.08984 10.9117 7.08984 11.91C7.08984 12.9964 7.95597 13.8804 9.03535 13.9093L9.14951 15.67C9.30217 16.8108 9.86387 17.8574 10.7302 18.6152C11.3366 19.1457 12.0635 19.5094 12.8398 19.6797V20.78C12.8398 21.3423 13.0632 21.8815 13.4608 22.2791C13.8584 22.6767 14.3976 22.9 14.9598 22.9C15.5221 22.9 16.0613 22.6767 16.4589 22.2791C16.8565 21.8815 17.0798 21.3423 17.0798 20.78V19.6984C17.8897 19.537 18.6492 19.166 19.2788 18.6152C20.1452 17.8574 20.7069 16.8108 20.8595 15.67L20.9688 13.9059C22.0133 13.8395 22.8398 12.9713 22.8398 11.91C22.8398 10.9334 22.1399 10.1203 21.2142 9.94502L21.2895 8.73001C21.3835 8.02441 21.3257 7.30688 21.12 6.62541C20.9144 5.94394 20.5656 5.31424 20.097 4.77842C19.6284 4.2426 19.0508 3.81301 18.4028 3.51839C17.7548 3.22377 17.0513 3.0709 16.3395 3.07001Z" fill="#533566" />
      <path d="M6.18961 22.92V28.92L2.59961 28.88C2.62367 28.7717 2.65372 28.6649 2.68961 28.56V28.45C3.36193 26.3366 4.56733 24.4321 6.18961 22.92Z" fill="#533566" />
      <path d="M23.8096 22.92V28.92L27.3996 28.88C27.3925 28.8604 27.385 28.8408 27.3776 28.8213C27.3434 28.7312 27.3096 28.6422 27.3096 28.56V28.45C26.6336 26.3383 25.4287 24.4347 23.8096 22.92Z" fill="#533566" />
    </svg>
  )
}

// --- Les variantes ---

type Etat = { connecte: boolean; initiale: string; surLaPage: boolean; enDuel: boolean }

/** A : une pilule bordée, icône et texte ; sous 420 px de large, le texte disparaît et il reste un rond. */
function VarianteA({ connecte, surLaPage }: Etat) {
  const texte = connecte ? 'Mon compte' : 'Retrouver ma progression'
  return (
    <a className={`pec-a${connecte ? ' pec-a--connecte' : ''}`} href={ADRESSES.compte} aria-current={surLaPage ? 'page' : undefined}>
      <SilhouetteMaison />
      {/* Caché à l'œil sur un petit écran, mais toujours lu : c'est le nom du lien. */}
      <span className="pec-a__texte">{texte}</span>
    </a>
  )
}

/** B : l'icône seule, dans un rond ; connecté, le rond devient vert et montre l'initiale de l'adresse. */
function VarianteB({ connecte, initiale, surLaPage }: Etat) {
  return (
    <a
      className={`pec-b${connecte ? ' pec-b--connecte' : ''}`}
      href={ADRESSES.compte}
      aria-label={connecte ? 'Mon compte' : 'Retrouver ma progression'}
      aria-current={surLaPage ? 'page' : undefined}
    >
      {connecte ? (
        <span className="pec-b__initiale" aria-hidden="true">
          {initiale}
        </span>
      ) : (
        <BusteFluent />
      )}
    </a>
  )
}

/** C : l'icône au-dessus d'une légende courte ; connecté, une pastille verte sur l'icône. */
function VarianteC({ connecte, surLaPage, enDuel }: Etat) {
  return (
    <a
      className={`pec-c${connecte ? ' pec-c--connecte' : ''}${enDuel ? ' pec-c--en-duel' : ''}`}
      href={ADRESSES.compte}
      aria-label={connecte ? 'Mon compte' : 'Retrouver ma progression'}
      aria-current={surLaPage ? 'page' : undefined}
    >
      <span className="pec-c__icone">
        <SilhouetteMaison />
        {connecte && <span className="pec-c__pastille" />}
      </span>
      <span className="pec-c__legende" aria-hidden="true">
        {connecte ? 'Mon compte' : 'Progression'}
      </span>
    </a>
  )
}

/** D : un lien texte et sa petite icône, sur l'accueil seulement ; sur un petit écran, le texte passe sur deux lignes. */
function VarianteD({ connecte }: Etat) {
  return (
    <a className="pec-d" href={ADRESSES.compte}>
      <SilhouetteMaison />
      <span>{connecte ? 'Mon compte' : 'Retrouver ma progression'}</span>
    </a>
  )
}

type Props = {
  variante: Variante
  simuleConnecte: boolean
  compte: EtatDuCompte | null
  relie: boolean
  /** La croix « Quitter », pendant un Duel (sinon null). */
  croix: ReactNode
  /** Sur l'accueil (ni Partie, ni page à lire). */
  surLAccueil: boolean
  surLaPageDuCompte: boolean
}

/** Le côté droit de l'en-tête : la croix pendant un Duel, l'entrée du Compte selon la variante. */
export function DroiteDeLEntete({ variante, simuleConnecte, compte, relie, croix, surLAccueil, surLaPageDuCompte }: Props) {
  const vraimentConnecte = compte ? compte.connecte : relie
  // Compte fermé (production) ou serveur muet : rien, sauf sur un appareil relié (comme l'entrée de l'accueil).
  const visible = vraimentConnecte || Boolean(compte?.cleDeSite)
  const connecte = vraimentConnecte || (simuleConnecte && compte !== null)
  const adresse = compte?.connecte ? compte.adresse : 'joueur@exemple.fr'
  const enDuel = croix !== null
  const etat: Etat = { connecte, initiale: adresse.charAt(0).toUpperCase(), surLaPage: surLaPageDuCompte, enDuel }

  let entree: ReactNode = null
  if (visible) {
    if (variante === 'A' && !enDuel) entree = <VarianteA {...etat} />
    if (variante === 'B' && !enDuel) entree = <VarianteB {...etat} />
    if (variante === 'C') entree = <VarianteC {...etat} />
    if (variante === 'D' && surLAccueil) entree = <VarianteD {...etat} />
  }
  if (!entree) return croix
  return (
    <div className="pec-droite">
      {croix}
      {entree}
    </div>
  )
}

/** La barre flottante pour passer d'une variante à l'autre (jamais sur duelcarbone.fr). */
export function BarrePrototype({ variante, simuleConnecte }: { variante: Variante; simuleConnecte: boolean }) {
  if (/(^|\.)duelcarbone\.fr$/.test(window.location.hostname)) return null
  const index = VARIANTES.findIndex((v) => v.cle === variante)
  const aller = (pas: number) => ecrire('variante', VARIANTES[(index + pas + VARIANTES.length) % VARIANTES.length].cle)
  return (
    <div className="pec-barre" role="region" aria-label="Prototype : choix de la variante">
      <button type="button" onClick={() => aller(-1)} aria-label="Variante précédente">
        ←
      </button>
      <span className="pec-barre__nom">
        <strong>{variante}</strong> {VARIANTES[index].nom}
      </span>
      <button type="button" onClick={() => aller(1)} aria-label="Variante suivante">
        →
      </button>
      <label className="pec-barre__etat">
        <input type="checkbox" checked={simuleConnecte} onChange={(e) => ecrire('etat', e.target.checked ? 'connecte' : null)} />
        connecté
      </label>
    </div>
  )
}

/** ← et → changent de variante, sauf dans un champ de saisie. */
export function ecouterLesFleches(variante: Variante) {
  const surTouche = (evenement: KeyboardEvent) => {
    if (evenement.key !== 'ArrowLeft' && evenement.key !== 'ArrowRight') return
    const cible = evenement.target as HTMLElement | null
    if (cible?.closest('input, textarea, select, [contenteditable]')) return
    const index = VARIANTES.findIndex((v) => v.cle === variante)
    const pas = evenement.key === 'ArrowLeft' ? -1 : 1
    ecrire('variante', VARIANTES[(index + pas + VARIANTES.length) % VARIANTES.length].cle)
  }
  window.addEventListener('keydown', surTouche)
  return () => window.removeEventListener('keydown', surTouche)
}
