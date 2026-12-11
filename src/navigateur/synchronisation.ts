/**
 * La synchronisation de la Progression (ADR 0009, issue 163, lot 3) : elle relie la mémoire de l'appareil (memoire.ts)
 * au Compte (compte.ts). Déposer et reprendre se font en un seul échange : l'appareil envoie toute sa Progression, le
 * serveur la réunit à celle du Compte et la renvoie, et l'appareil la réunit à la sienne.
 *
 * On ne retient nulle part « ce qui reste à envoyer » : chaque échange envoie tout, et réunir deux fois ne change rien.
 * Un échange raté n'a donc pas besoin d'être rattrapé, le suivant s'en charge.
 *
 * Le jeu n'attend jamais ces échanges, sauf la déconnexion, qui doit être sûre que rien ne sera perdu.
 */
import { PROGRESSION_VIDE } from '../domaine/progression.ts'
import type { JokerDuPalier } from '../domaine/serie.ts'
import type { ServeurDuCompte } from './compte.ts'
import type { Memoire } from './memoire.ts'

/** Ce qu'a donné un échange : réussi (et le Joker offert, la première fois), refusé, ou null s'il a raté. */
export type ResultatDeSynchro = { joker: JokerDuPalier } | 'deconnecte' | 'autre-compte' | null

export type Synchronisation = {
  /** Dépose la Progression de l'appareil et reprend celle du Compte. */
  synchroniser: () => Promise<ResultatDeSynchro>
  /** L'appareil garde la Progression d'un autre Compte : l'oublier, et prendre celle du Compte connecté. */
  remplacer: () => Promise<ResultatDeSynchro>
  /**
   * Un dernier dépôt, puis la Connexion est effacée, puis l'appareil oublie la Progression : dans cet ordre, et en
   * s'arrêtant à la première étape qui échoue. Sans la certitude que le Compte a tout, l'appareil n'oublie rien.
   */
  seDeconnecter: () => Promise<'fait' | 'deconnecte' | 'autre-compte' | null>
}

export function creerSynchronisation(
  serveur: Pick<ServeurDuCompte, 'deposer' | 'seDeconnecter'>,
  memoire: Pick<Memoire, 'progression' | 'repereDuCompte' | 'reunirAvecLeCompte' | 'remplacerParLeCompte' | 'oublierLaProgression'>,
): Synchronisation {
  // Augmente quand l'appareil oublie sa Progression. Un échange parti avant et revenu après est ignoré : sinon, la
  // Progression du joueur qui vient de se déconnecter reviendrait sur l'appareil.
  let generation = 0

  const synchroniser = async (): Promise<ResultatDeSynchro> => {
    const depart = generation
    const reponse = await serveur.deposer(memoire.progression(), memoire.repereDuCompte())
    if (depart !== generation) return null
    if (reponse === null || typeof reponse === 'string') return reponse
    memoire.reunirAvecLeCompte(reponse)
    return { joker: reponse.joker }
  }

  return {
    synchroniser,
    remplacer: async () => {
      // Une Progression vide ne change rien au Compte : elle sert seulement à demander la sienne.
      const reponse = await serveur.deposer(PROGRESSION_VIDE, null)
      if (reponse === null || typeof reponse === 'string') return reponse
      generation++
      memoire.remplacerParLeCompte(reponse)
      return { joker: reponse.joker }
    },
    seDeconnecter: async () => {
      const dernier = await synchroniser()
      if (dernier === null || typeof dernier === 'string') return dernier
      if (!(await serveur.seDeconnecter())) return null
      generation++
      memoire.oublierLaProgression()
      return 'fait'
    },
  }
}
