/**
 * Le Compte facultatif, côté navigateur (serveur/compte.ts, ADR 0009, issue 163) : les échanges avec le serveur.
 * Quand et pourquoi déposer la Progression est l'affaire de synchronisation.ts.
 *
 * Le jeu ne dépend jamais du serveur : hors ligne, serveur lent ou en panne, Compte fermé (production, tant que le
 * lot 4 n'est pas fait), ces fonctions rendent null au bout de quelques secondes, sans erreur. L'accueil
 * n'affiche alors pas « Retrouver ma progression », et on joue comme avant.
 *
 * Le navigateur ne voit jamais le jeton de Connexion : il est dans un cookie HttpOnly, que le JavaScript ne peut pas
 * lire. C'est le serveur qui dit si cet appareil est connecté (GET /api/compte), et le navigateur joint le cookie de
 * lui-même à chaque échange avec le même site.
 */
import { lireMotif } from '../domaine/compte-messages.ts'
import { lireProgression, type Progression } from '../domaine/progression.ts'
import type { JokerDuPalier } from '../domaine/serie.ts'
import type { ProgressionDuCompte } from './memoire.ts'

/** Les adresses du Compte sur le serveur (serveur/compte.ts). */
export const ADRESSE_DU_COMPTE = '/api/compte'

/** Au-delà, on n'attend plus. Turnstile et Scaleway répondent d'ordinaire en moins d'une seconde. */
const DELAI_MS = 8000

/** Ce que dit le serveur à l'ouverture : la clé de site de Turnstile (null : pas de Code possible pour l'instant). */
export type EtatDuCompte =
  | { connecte: false; cleDeSite: string | null }
  /** essai : sur un aperçu, de quoi essayer la suppression des Comptes inactifs (serveur/compte.ts). */
  | { connecte: true; adresse: string; cleDeSite: string | null; essai?: boolean }

/** Ce que rend un geste réservé à un appareil connecté : « deconnecte » s'il ne l'est plus (Compte supprimé ailleurs…). */
type OuDeconnecte<T> = T | 'deconnecte'

/** La réponse au Code reçu à la nouvelle adresse : l'adresse changée, Code refusé, ou adresse qui a déjà un Compte. */
export type ReponseAuChangement = { adresse: string } | 'refuse' | 'prise'

/**
 * La réponse à une demande de Code : partie (toujours la même phrase), plafond du jour atteint, ou robot soupçonné.
 * Sur un aperçu seulement, l'envoi refusé et sa raison (serveur/compte.ts) : en production, le serveur n'en dit rien.
 */
export type ReponseALaDemande = 'envoye' | 'plafond' | 'verification' | { envoiRefuse: string }

/** La réponse à un Code : connecté (Compte créé ou retrouvé), ou Code refusé (faux, expiré ou épuisé). */
export type ReponseAuCode = { nouveau: boolean; adresse: string } | 'refuse'

/**
 * La réponse à un dépôt de Progression : celle du Compte, réunie à celle déposée (et le Joker offert, la première
 * fois) ; ou « deconnecte » : cet appareil n'est plus connecté ; ou « autre-compte » : la Progression de l'appareil
 * appartient à un autre Compte, rien n'a été mélangé.
 */
export type ReponseAuDepot = (ProgressionDuCompte & { joker: JokerDuPalier }) | 'deconnecte' | 'autre-compte'

export type ServeurDuCompte = {
  /** Le Compte est-il ouvert, cet appareil est-il connecté ? null : Compte fermé ou serveur injoignable. */
  etat: () => Promise<EtatDuCompte | null>
  demanderUnCode: (adresse: string, jeton: string) => Promise<ReponseALaDemande | null>
  seConnecter: (adresse: string, code: string) => Promise<ReponseAuCode | null>
  /** Dépose la Progression de l'appareil et reprend celle du Compte. null : échange raté, il repartira plus tard. */
  deposer: (progression: Progression, repere: string | null) => Promise<ReponseAuDepot | null>
  /** Efface la Connexion de cet appareil (sur le serveur, et le cookie). Vrai si c'est fait. */
  seDeconnecter: () => Promise<boolean>
  /** « Déconnecter mes autres appareils » : le nombre d'appareils déconnectés, ou null. */
  deconnecterLesAutres: () => Promise<number | null>
  /** Supprime le Compte sur le serveur, tout de suite. « fait », ou null si le serveur n'a pas répondu (rien n'a changé). */
  supprimer: () => Promise<OuDeconnecte<'fait'> | null>
  /** Demande un Code à la nouvelle adresse (changer d'adresse) : les mêmes réponses qu'une demande de Code. */
  demanderUnCodeDAdresse: (adresse: string, jeton: string) => Promise<OuDeconnecte<ReponseALaDemande> | null>
  /** Le Code reçu à la nouvelle adresse : relie celle-ci au Compte. */
  changerDAdresse: (adresse: string, code: string) => Promise<OuDeconnecte<ReponseAuChangement> | null>
  /** Sur un aperçu : vieillit le Compte et lance la tâche du matin (avis, puis suppression des Comptes inactifs). */
  essayerLInactivite: (etape: 'avis' | 'suppression') => Promise<{ avis: number; supprimes: number } | null>
}

type Reponse = { statut: number; corps: Record<string, unknown> } | null

/** Le serveur du Compte. `faireFetch` et `delai` sont remplaçables dans les tests. */
export function serveurDuCompte(faireFetch: typeof fetch = (...args) => fetch(...args), delai = DELAI_MS): ServeurDuCompte {
  const appeler = async (chemin: string, corps?: Record<string, unknown>): Promise<Reponse> => {
    try {
      const reponse = await faireFetch(`${ADRESSE_DU_COMPTE}${chemin}`, {
        method: corps ? 'POST' : 'GET',
        headers: corps ? { 'Content-Type': 'application/json' } : undefined,
        body: corps ? JSON.stringify(corps) : undefined,
        cache: 'no-store',
        // Le cookie de Connexion ne part que vers notre propre site (c'est déjà le cas par défaut : on l'écrit).
        credentials: 'same-origin',
        signal: AbortSignal.timeout(delai),
      })
      // Sans serveur (vite preview, ou une page d'erreur), la réponse n'est pas du JSON : comme une panne.
      if (!reponse.headers.get('Content-Type')?.includes('application/json')) return null
      const lu: unknown = await reponse.json()
      return typeof lu === 'object' && lu !== null ? { statut: reponse.status, corps: lu as Record<string, unknown> } : null
    } catch {
      return null
    }
  }
  const cleDe = (corps: Record<string, unknown>) => (typeof corps.cleDeSite === 'string' && corps.cleDeSite ? corps.cleDeSite : null)

  return {
    etat: async () => {
      const r = await appeler('')
      if (!r || r.statut !== 200) return null
      const { corps } = r
      if (corps.connecte === true && typeof corps.adresse === 'string') {
        return { connecte: true, adresse: corps.adresse, cleDeSite: cleDe(corps), ...(corps.essai === true ? { essai: true } : {}) }
      }
      return corps.connecte === false ? { connecte: false, cleDeSite: cleDe(corps) } : null
    },
    demanderUnCode: async (adresse, jeton) => reponseALaDemande(await appeler('/code', { adresse, jeton })),
    seConnecter: async (adresse, code) => {
      const r = await appeler('/connexion', { adresse, code })
      if (r?.statut === 401) return 'refuse'
      if (r?.statut === 200 && r.corps.connecte === true && typeof r.corps.adresse === 'string') {
        return { nouveau: r.corps.nouveau === true, adresse: r.corps.adresse }
      }
      return null
    },
    deposer: async (progression, repere) => {
      const r = await appeler('/progression', { progression, repere })
      if (r?.statut === 401) return 'deconnecte'
      if (r?.statut === 409) return 'autre-compte'
      if (r?.statut !== 200) return null
      const { repere: repereRecu, progression: recue, joker } = r.corps
      if (typeof repereRecu !== 'string' || typeof recue !== 'object' || recue === null) return null
      return {
        repere: repereRecu,
        // Relue comme le reste : une réponse abîmée ne doit pas abîmer la mémoire.
        progression: lireProgression(recue),
        joker: joker === 'gagne' || joker === 'maximum' ? joker : null,
      }
    },
    seDeconnecter: async () => (await appeler('/deconnexion', {}))?.statut === 200,
    deconnecterLesAutres: async () => {
      const r = await appeler('/autres-appareils', {})
      return r?.statut === 200 && typeof r.corps.autres === 'number' ? r.corps.autres : null
    },
    supprimer: async () => {
      const r = await appeler('/suppression', {})
      if (r?.statut === 401) return 'deconnecte'
      return r?.statut === 200 && r.corps.supprime === true ? 'fait' : null
    },
    demanderUnCodeDAdresse: async (adresse, jeton) => {
      const r = await appeler('/adresse/code', { adresse, jeton })
      return r?.statut === 401 ? 'deconnecte' : reponseALaDemande(r)
    },
    changerDAdresse: async (adresse, code) => {
      const r = await appeler('/adresse', { adresse, code })
      if (r?.statut === 401) return lireMotif(r.corps) === 'code-refuse' ? 'refuse' : 'deconnecte'
      if (r?.statut === 409) return 'prise'
      return r?.statut === 200 && typeof r.corps.adresse === 'string' ? { adresse: r.corps.adresse } : null
    },
    essayerLInactivite: async (etape) => {
      const r = await appeler('/essai/inactivite', { etape })
      const { avis, supprimes } = r?.corps ?? {}
      return r?.statut === 200 && typeof avis === 'number' && typeof supprimes === 'number' ? { avis, supprimes } : null
    },
  }
}

/** La réponse du serveur à une demande de Code (de connexion, ou pour changer d'adresse). */
function reponseALaDemande(r: Reponse): ReponseALaDemande | null {
  if (r?.statut === 200 && r.corps.envoye === true) return 'envoye'
  if (r?.statut === 429) return 'plafond'
  if (r?.statut === 403) return 'verification'
  if (r?.statut === 502 && typeof r.corps.raison === 'string') return { envoiRefuse: r.corps.raison }
  return null
}
