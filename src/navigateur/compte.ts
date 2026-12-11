/**
 * Le Compte facultatif, côté navigateur (serveur/compte.ts, ADR 0009, issue 163, lot 2).
 *
 * Le jeu ne dépend jamais du serveur : hors ligne, serveur lent ou en panne, Compte fermé (production, tant que les
 * lots 3 et 4 ne sont pas faits), ces fonctions rendent null au bout de quelques secondes, sans erreur. L'accueil
 * n'affiche alors pas « Retrouver ma progression », et on joue comme avant.
 *
 * Le navigateur ne voit jamais le jeton de Connexion : il est dans un cookie HttpOnly, que le JavaScript ne peut pas
 * lire. C'est le serveur qui dit si cet appareil est connecté (GET /api/compte), et le navigateur joint le cookie de
 * lui-même à chaque échange avec le même site.
 */
/** Les adresses du Compte sur le serveur (serveur/compte.ts). */
export const ADRESSE_DU_COMPTE = '/api/compte'

/** Au-delà, on n'attend plus. Turnstile et Scaleway répondent d'ordinaire en moins d'une seconde. */
const DELAI_MS = 8000

/** Ce que dit le serveur à l'ouverture : la clé de site de Turnstile (null : pas de Code possible pour l'instant). */
export type EtatDuCompte = { connecte: false; cleDeSite: string | null } | { connecte: true; adresse: string; cleDeSite: string | null }

/**
 * La réponse à une demande de Code : partie (toujours la même phrase), plafond du jour atteint, ou robot soupçonné.
 * Sur un aperçu seulement, l'envoi refusé et sa raison (serveur/compte.ts) : en production, le serveur n'en dit rien.
 */
export type ReponseALaDemande = 'envoye' | 'plafond' | 'verification' | { envoiRefuse: string }

/** La réponse à un Code : connecté (Compte créé ou retrouvé), ou Code refusé (faux, expiré ou épuisé). */
export type ReponseAuCode = { nouveau: boolean; adresse: string } | 'refuse'

export type ServeurDuCompte = {
  /** Le Compte est-il ouvert, cet appareil est-il connecté ? null : Compte fermé ou serveur injoignable. */
  etat: () => Promise<EtatDuCompte | null>
  demanderUnCode: (adresse: string, jeton: string) => Promise<ReponseALaDemande | null>
  seConnecter: (adresse: string, code: string) => Promise<ReponseAuCode | null>
  /** Efface la Connexion de cet appareil (sur le serveur, et le cookie). Vrai si c'est fait. */
  seDeconnecter: () => Promise<boolean>
  /** « Déconnecter mes autres appareils » : le nombre d'appareils déconnectés, ou null. */
  deconnecterLesAutres: () => Promise<number | null>
}

type Reponse = { statut: number; corps: Record<string, unknown> } | null

/** Le serveur du Compte. `faireFetch` et `delai` sont remplaçables dans les tests. */
export function serveurDuCompte(faireFetch: typeof fetch = (...args) => fetch(...args), delai = DELAI_MS): ServeurDuCompte {
  const appeler = async (chemin: string, corps?: Record<string, string>): Promise<Reponse> => {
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
      if (corps.connecte === true && typeof corps.adresse === 'string') return { connecte: true, adresse: corps.adresse, cleDeSite: cleDe(corps) }
      return corps.connecte === false ? { connecte: false, cleDeSite: cleDe(corps) } : null
    },
    demanderUnCode: async (adresse, jeton) => {
      const r = await appeler('/code', { adresse, jeton })
      if (r?.statut === 200 && r.corps.envoye === true) return 'envoye'
      if (r?.statut === 429) return 'plafond'
      if (r?.statut === 403) return 'verification'
      if (r?.statut === 502 && typeof r.corps.raison === 'string') return { envoiRefuse: r.corps.raison }
      return null
    },
    seConnecter: async (adresse, code) => {
      const r = await appeler('/connexion', { adresse, code })
      if (r?.statut === 401) return 'refuse'
      if (r?.statut === 200 && r.corps.connecte === true && typeof r.corps.adresse === 'string') {
        return { nouveau: r.corps.nouveau === true, adresse: r.corps.adresse }
      }
      return null
    },
    seDeconnecter: async () => (await appeler('/deconnexion', {}))?.statut === 200,
    deconnecterLesAutres: async () => {
      const r = await appeler('/autres-appareils', {})
      return r?.statut === 200 && typeof r.corps.autres === 'number' ? r.corps.autres : null
    },
  }
}
