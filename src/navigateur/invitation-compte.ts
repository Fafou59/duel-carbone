import { createContext, useContext, useEffect, useState } from 'react'
import type { EtatDuCompte } from './compte.ts'
import { stockageDuNavigateur, type Stockage } from './memoire.ts'

/**
 * Ce que le jeu sait du Compte, pour les écrans qui en parlent sans en être la page (fins de Partie, installation) :
 * null tant que le serveur n'a pas dit qu'il est ouvert, et pour toujours s'il est fermé (COMPTE_OUVERT
 * autre que « oui ») ou injoignable. App le fournit ; par défaut, null : rien ne parle du Compte.
 */
export const ContexteDuCompte = createContext<EtatDuCompte | null>(null)

export const useEtatDuCompte = () => useContext(ContexteDuCompte)

/** Le Compte est ouvert, et cet appareil n'y est pas connecté : c'est le seul cas où l'on peut l'y inviter. */
export const sansCompte = (etat: EtatDuCompte | null): boolean => etat !== null && !etat.connecte

/**
 * Où le jeu invite à créer un Compte (ADR 0009, « Les droits et les invitations ») :
 * - « duJour » : à la fin du Duel du jour, la première fois que la série atteint 3 jours, une seule fois ;
 * - « survie » : à la fin d'une Survie qui bat le record, à chaque nouveau record.
 * « Non merci », à l'un ou l'autre endroit, arrête les deux.
 */
export type OuInviter = 'duJour' | 'survie'

export const CLE_INVITATION_AU_COMPTE = 'duel-carbone/invitation-compte'

/** Ce que l'appareil retient : l'invitation du Duel du jour déjà montrée, ou « Non merci ». */
type Retenu = { duJour?: true; ecartee?: true }

function lire(stockage: Stockage | null): Retenu {
  try {
    const brut = JSON.parse(stockage?.getItem(CLE_INVITATION_AU_COMPTE) ?? '{}') as unknown
    return brut && typeof brut === 'object' ? (brut as Retenu) : {}
  } catch {
    // Illisible : on fait comme si rien n'était retenu (au pire, une invitation de plus).
    return {}
  }
}

function ecrire(stockage: Stockage | null, retenu: Retenu): void {
  try {
    stockage?.setItem(CLE_INVITATION_AU_COMPTE, JSON.stringify(retenu))
  } catch {
    // Écriture refusée (stockage plein, navigation privée) : tant pis, l'invitation pourra revenir.
  }
}

/** L'invitation est-elle encore à proposer à cet endroit ? */
export function invitationAuCompteAProposer(stockage: Stockage | null, ou: OuInviter): boolean {
  const retenu = lire(stockage)
  if (retenu.ecartee) return false
  return ou === 'survie' || !retenu.duJour
}

/** L'invitation vient de s'afficher : celle du Duel du jour ne reviendra plus. Celle de la Survie, si. */
export function noterInvitationAuCompteVue(stockage: Stockage | null, ou: OuInviter): void {
  if (ou === 'duJour') ecrire(stockage, { ...lire(stockage), duJour: true })
}

/** « Non merci » : plus aucune invitation au Compte sur cet appareil (la page « Retrouver ma progression » reste). */
export function ecarterInvitationAuCompte(stockage: Stockage | null): void {
  ecrire(stockage, { ...lire(stockage), ecartee: true })
}

/**
 * Faut-il inviter à créer un Compte ici ? Seulement si l'écran le veut (`voulue` : la série atteint 3 jours, ou le
 * record de Survie est battu), si le Compte est ouvert, si cet appareil n'y est pas connecté et si le joueur n'a pas
 * dit « Non merci ». La réponse de l'appareil est lue une fois, à l'affichage de l'écran : l'invitation ne disparaît
 * pas d'elle-même parce qu'elle vient d'être notée comme vue.
 */
export function useInvitationAuCompte(ou: OuInviter, voulue: boolean, stockageFourni?: Stockage | null) {
  const etat = useEtatDuCompte()
  const [stockage] = useState(() => (stockageFourni === undefined ? stockageDuNavigateur() : stockageFourni))
  const [aProposer] = useState(() => invitationAuCompteAProposer(stockage, ou))
  const visible = voulue && aProposer && sansCompte(etat)

  useEffect(() => {
    if (visible) noterInvitationAuCompteVue(stockage, ou)
  }, [visible, stockage, ou])

  return { visible, ecarter: () => ecarterInvitationAuCompte(stockage) }
}
