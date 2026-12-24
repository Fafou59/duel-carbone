/**
 * La synchronisation de la Progression (ADR 0009, issue 163, lot 3) : elle relie la mémoire de l'appareil (memoire.ts)
 * au Compte (compte.ts). Déposer et reprendre se font en un seul échange : l'appareil envoie toute sa Progression, le
 * serveur la réunit à celle du Compte et la renvoie, et l'appareil la réunit à la sienne.
 *
 * On ne retient nulle part « ce qui reste à envoyer » : chaque échange envoie tout, et réunir deux fois ne change rien.
 * Un échange raté n'a donc pas besoin d'être rattrapé, le suivant s'en charge.
 *
 * Le jeu n'attend jamais ces échanges, sauf la déconnexion, qui doit être sûre que rien ne sera perdu.
 *
 * Une mémoire d'un format plus récent que celui du jeu (issue 227) ne s'échange pas : le jeu n'en lit qu'une partie, et
 * ne peut rien y ranger. Il pourrait ne pas y reconnaître le repère du Compte, et verser la Progression d'un joueur dans
 * le Compte d'un autre ; ou annoncer une déconnexion sans avoir rien oublié. L'échange est donc raté, comme sans réseau.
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
  /**
   * L'appareil garde la Progression d'un Compte qui n'est pas celui-ci (souvent : un Compte supprimé depuis un autre
   * appareil, puis recréé ici). Le joueur dit qu'elle est à lui : elle rejoint ce Compte, comme à une première
   * Connexion (décidé avec Fabien, question A du lot 4).
   */
  ajouter: () => Promise<ResultatDeSynchro>
  /**
   * Supprime le Compte sur le serveur. Si c'est fait, l'appareil garde sa Progression, mais oublie le repère du
   * Compte : il redevient un jeu sans Compte, et un échange parti avant ne le lui rendra pas. Sinon, rien ne change.
   */
  supprimer: () => Promise<'fait' | 'deconnecte' | null>
}

export function creerSynchronisation(
  serveur: Pick<ServeurDuCompte, 'deposer' | 'seDeconnecter'> & Partial<Pick<ServeurDuCompte, 'supprimer'>>,
  memoire: Pick<
    Memoire,
    'enLectureSeule' | 'progression' | 'repereDuCompte' | 'reunirAvecLeCompte' | 'remplacerParLeCompte' | 'oublierLaProgression' | 'oublierLeRepere'
  >,
): Synchronisation {
  // Augmente quand l'appareil oublie sa Progression. Un échange parti avant et revenu après est ignoré : sinon, la
  // Progression du joueur qui vient de se déconnecter reviendrait sur l'appareil.
  let generation = 0

  const synchroniser = async (): Promise<ResultatDeSynchro> => {
    if (memoire.enLectureSeule()) return null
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
      if (memoire.enLectureSeule()) return null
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
    ajouter: async () => {
      if (memoire.enLectureSeule()) return null
      const depart = generation
      // Sans repère : pour le serveur, cette Progression n'appartient encore à aucun Compte, elle rejoint celui-ci.
      const reponse = await serveur.deposer(memoire.progression(), null)
      if (depart !== generation) return null
      if (reponse === null || typeof reponse === 'string') return reponse
      memoire.reunirAvecLeCompte(reponse)
      return { joker: reponse.joker }
    },
    supprimer: async () => {
      const resultat = (await serveur.supprimer?.()) ?? null
      // « deconnecte » : cet appareil n'était plus connecté. Le Compte existe peut-être encore (déconnecté à distance) :
      // on garde le repère, pour ne jamais verser cette Progression dans le Compte de quelqu'un d'autre.
      if (resultat !== 'fait') return resultat
      generation++
      memoire.oublierLeRepere()
      return resultat
    },
  }
}
