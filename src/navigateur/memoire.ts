/**
 * La mémoire du jeu, sur l'appareil du joueur (localStorage). Elle range à part deux sortes de choses :
 * - **la Progression** (domaine/progression.ts) : les Parties du jour terminées et leur score, les jours protégés par
 *   un Joker et les Jokers en réserve, la meilleure Série d'avant, les records et le Carnet. C'est ce que le Compte
 *   facultatif (ADR 0009) garde pour la retrouver sur tous les appareils du joueur (synchronisation.ts) ;
 * - **ce qui ne quitte pas l'appareil** : la Partie du jour en cours (pour la reprendre ou revoir son résultat), la
 *   Survie en cours (pour la reprendre au même Duel), la Partie à l'écran (pour y revenir en rouvrant le jeu, avec les
 *   Duels et les réponses de l'Entraînement en cours), les paires des dernières Parties libres, les derniers Conseils
 *   vus et le tour des Boss thématiques (pour ne pas les redonner trop tôt).
 * Aucune donnée personnelle ici : pas même l'adresse du Compte, seulement un repère tiré au hasard. Sans Compte, seuls
 * les choix de la Partie du jour partent, une fois, au serveur du Rang du jour (rang-du-jour.ts), qui n'en garde que le
 * score.
 *
 * Le stockage peut manquer (navigation privée stricte), refuser d'écrire (mémoire pleine)
 * ou contenir n'importe quoi (version ancienne, modification à la main) :
 * dans tous ces cas, le jeu continue, simplement sans mémoire.
 */
import { CONSEILS_RECENTS } from '../domaine/conseils.ts'
import { gestesDuCode } from '../domaine/duel.ts'
import { decalerJour, jourDeParis, joursEntre, PREMIER_JOUR } from '../domaine/jour.ts'
import {
  carnetDeDepart,
  decouvrir,
  estUnJour,
  faitsDeSerie,
  fusionnerProgressions,
  lireProgression,
  lireReponses,
  meilleureSerie,
  PROGRESSION_VIDE,
  sansReponses,
  type Progression,
} from '../domaine/progression.ts'
import { jokersDeLancement, joursDeSuite, serieDu, terminerLeJour, type JokerDuPalier } from '../domaine/serie.ts'
import type { TourDesBoss } from '../domaine/survie.ts'
import { PARTIES_MEMORISEES } from './taille-memoire.ts'

export { PARTIES_MEMORISEES }

/** Le strict nécessaire d'un stockage : lire et écrire du texte. localStorage convient. */
export type Stockage = Pick<Storage, 'getItem' | 'setItem'>

export const CLE_MEMOIRE = 'duel-carbone/memoire'

/** Le format que ce jeu connaît (l'histoire des formats est plus bas, avec `Contenu`). */
const VERSION = 4

/**
 * La dernière Partie du jour commencée sur cet appareil : ses Duels (codes « a>b »), les réponses données (pour la
 * reprise) et le Conseil montré à la fin (pour remontrer le même quand le joueur revoit son résultat). Les Duels sont
 * retenus tels que joués : si une nouvelle version du jeu change le calendrier (#16), la reprise, la grille et le
 * Récapitulatif restent ceux de la Partie réellement jouée. Absents d'une Partie commencée avant cette règle : on se
 * rabat alors sur le calendrier.
 * Son score n'est pas ici : une Partie terminée est un fait de la Progression (`partiesDuJour`), avec son score et le
 * fait que le Rang du jour l'a compté. On ne le range qu'à un seul endroit, pour ne jamais avoir deux vérités.
 */
type DuJour = { jour: string; duels?: string[]; reponses: string[]; conseil?: string }

/**
 * La Survie en cours sur cet appareil : ses Duels (codes « a>b »), gardés dès qu'ils sont tirés (le dernier est celui
 * en cours : recharger ne permet pas d'y échapper), et les réponses déjà données. Une Survie finie est effacée : seul
 * reste le record, dans la Progression.
 */
export type SurvieEnCours = { duels: string[]; reponses: string[] }

/**
 * La Partie à l'écran, pour y ramener le joueur quand il rouvre le jeu : son téléphone a pu fermer la page en
 * arrière-plan sans qu'il le sache (issue 223). La Partie du jour et la Survie ont déjà leur place (`duJour`, `survie`),
 * on note seulement que c'était l'une d'elles ; un Entraînement n'est gardé qu'ici, le temps de le finir ou de le quitter.
 */
export type PartieALEcran = { mode: 'jour' } | { mode: 'survie' } | { mode: 'libre'; duels: string[]; reponses: string[] }

/**
 * Ce qui est enregistré. Le numéro de version permet de faire évoluer le format sans tout casser, et chaque ancienne
 * version est convertie à la première lecture (`valider`) :
 * - version 1 : le record et les paires récentes ;
 * - version 2 : la Partie du jour, et la Série comme « longueur + dernier jour » (les Conseils récents s'y sont
 *   ajoutés sans changer de version) ;
 * - version 3 (les Jokers, issue 108) : la Série comme des faits (jours joués, jours protégés, nombre de Jokers) ;
 * - version 4 (lot 1 du Compte, issue 163) : la Progression rangée à part, avec le score de chaque Partie du jour
 *   terminée et le Carnet des Gestes découverts. La Survie (issue 169) s'y est ajoutée sans changer de version : la
 *   Survie en cours, le tour des Boss et, dans la Progression, le record de Survie, absents d'une mémoire plus ancienne.
 *   Le repère du Compte (lot 3) et la Partie à l'écran (issue 223) de même.
 *
 * Une version **plus récente** que celle-ci peut se rencontrer si une mise en ligne est annulée (issue 227). Le jeu en
 * lit alors ce qu'il reconnaît, mais n'y écrit jamais : il effacerait ce qu'il ne connaît pas. Il se joue comme avec une
 * mémoire pleine, sans rien retenir, jusqu'au retour de la version qui connaît ce format.
 */
type Contenu = {
  version: typeof VERSION
  progression: Progression
  /**
   * Le repère du Compte auquel appartient cette Progression (un texte au hasard donné par le serveur), ou null si elle
   * n'a encore rejoint aucun Compte. Il reste quand la Connexion se ferme sans que le joueur se déconnecte ici
   * (déconnecté depuis un autre appareil, un an sans visite) : si quelqu'un d'autre se connecte ensuite, le jeu voit
   * que cette Progression n'est pas la sienne, et ne mélange rien (ADR 0009).
   */
  repereDuCompte: string | null
  duJour: DuJour | null
  partiesRecentes: string[][]
  /** Les identifiants des Conseils vus dans les dernières Parties (du plus ancien au plus récent). */
  conseilsRecents: string[]
  /** Le premier Joker gagné a été expliqué à l'écran de fin (on ne le réexplique plus). */
  jokerExplique: boolean
  /**
   * Le Carnet de départ est fait (`amorcerLeCarnet`) : il a repris, une seule fois, les Gestes des Parties du jour que
   * la mémoire connaissait avant d'avoir un Carnet. S'il était perdu, le refaire ne changerait rien (c'est une union).
   */
  carnetDeDepartFait: boolean
  survie: SurvieEnCours | null
  /** Le tour des Boss thématiques de la Survie (domaine/survie.ts), d'une Survie à l'autre. */
  tourDesBoss: TourDesBoss
  /** La Partie à l'écran (null : l'accueil, ou une Partie terminée). */
  aLEcran: PartieALEcran | null
}

const VIDE: Contenu = {
  version: VERSION,
  progression: PROGRESSION_VIDE,
  repereDuCompte: null,
  duJour: null,
  partiesRecentes: [],
  conseilsRecents: [],
  jokerExplique: false,
  // Une mémoire neuve n'a rien à reprendre.
  carnetDeDepartFait: true,
  survie: null,
  tourDesBoss: {},
  aLEcran: null,
}

/** La série vue un jour donné, telle que l'affichent l'accueil et l'écran de fin. */
export type SerieDuJoueur = {
  /** La série en cours (0 après un jour manqué que rien n'a protégé). */
  actuelle: number
  meilleure: number
  /** Les Jokers en réserve, une fois comptés ceux qui protègent les jours manqués juste avant aujourd'hui. */
  jokers: number
  /**
   * Les jours manqués juste avant aujourd'hui que des Jokers protègent (le Duel du jour n'est pas encore joué) :
   * « 🃏 Ton Joker a protégé ta Série hier ». Vide sinon.
   */
  joursProteges: string[]
}

/** Ce que la fin du Duel du jour a changé aux Jokers, pour l'écran de fin. */
export type FinDuJour = {
  /** Un Joker gagné au palier, rien car le joueur en a déjà le maximum, ou pas de palier. */
  joker: JokerDuPalier
  /** Un Joker gagné, et l'écran de fin n'a encore jamais expliqué à quoi il sert (`noterJokerExplique`). */
  expliquer: boolean
}

/** La Progression rendue par le Compte, et le repère de ce Compte. */
export type ProgressionDuCompte = { progression: Progression; repere: string }

export type Memoire = {
  /** La mémoire est d'un format plus récent que celui du jeu : lue pour ce qui est reconnaissable, jamais réécrite. */
  enLectureSeule: () => boolean
  /** Le record de la Partie libre (l'Entraînement). */
  meilleurScore: () => number | null
  pairesRecentes: () => Set<string>
  /** Les mêmes paires, Partie par Partie (de la plus ancienne à la plus récente). */
  partiesRecentes: () => string[][]
  enregistrerScore: (score: number) => void
  /** Retient les paires (cleDePaire) d'une Partie libre qui commence. */
  enregistrerPartie: (paires: string[]) => void
  /**
   * La Partie du jour de ce jour-là, en cours ou terminée (null si elle n'a pas commencé sur cet appareil).
   * `compteAuRang` : le serveur du Rang du jour a compté son score (on le retire alors des Effectifs, pour ne comparer
   * le joueur qu'aux autres). Absent si l'envoi a échoué ou n'a pas eu lieu.
   */
  partieDuJour: (
    jour: string,
  ) => { duels?: string[]; reponses: string[]; score: number | null; compteAuRang?: true; conseil?: string } | null
  /** La dernière Partie du jour commencée sur cet appareil, avec son jour (null : aucune). */
  dernierePartieDuJour: () => { jour: string; duels?: string[]; reponses: string[]; score: number | null } | null
  /** Retient les Duels de la Partie du jour qui commence (sans remplacer ceux d'une Partie déjà commencée). */
  commencerPartieDuJour: (jour: string, duels: string[]) => void
  /**
   * Retient une réponse de la Partie du jour, dès qu'elle est donnée (une Partie de la veille est oubliée), avec la
   * position de son Duel (0 à 9). Un Duel qui a déjà sa réponse la garde : le même Duel du jour peut être ouvert dans
   * deux onglets (issue 227).
   */
  enregistrerReponseDuJour: (jour: string, idChoisi: string, position: number) => void
  /**
   * La Partie du jour est terminée : son score, et la série qui avance d'un jour (les Jokers qui la sauvent sont
   * dépensés, celui d'un palier est gagné). Rend ce qui a changé aux Jokers, pour l'écran de fin.
   */
  terminerPartieDuJour: (jour: string, score: number) => FinDuJour
  /**
   * L'écran de fin vient d'expliquer à quoi sert un Joker : on ne le réexplique plus. À part du gain, car le joueur a pu
   * fermer le jeu avant l'écran de fin : l'explication vient alors avec le Joker suivant (issue 223).
   */
  noterJokerExplique: () => void
  /** Le serveur du Rang du jour a compté le score de la Partie du jour de ce jour-là. */
  noterScoreCompte: (jour: string) => void
  /** Les Conseils vus dans les dernières Parties, à ne pas remontrer tout de suite. */
  conseilsRecents: () => string[]
  /**
   * Retient le Conseil montré en fin de Partie (une seule fois s'il est revu aussitôt) ; avec le jour d'un Duel du
   * jour, aussi comme Conseil de ce Duel-là.
   */
  noterConseil: (id: string, jourDuDuel?: string) => void
  /** La série actuelle (0 après un jour manqué que rien n'a protégé), la meilleure série et les Jokers. */
  serie: (aujourdhui: string) => SerieDuJoueur
  /**
   * Des Gestes découverts : ceux d'un Duel qui vient d'être révélé (Partie du jour ou Entraînement, jamais une Séance).
   * Ils remplissent le Carnet (issue 109) : ici, on les note seulement ; sa page (#carnet) les montre.
   */
  decouvrirGestes: (ids: readonly string[]) => void
  /**
   * Le Carnet de départ, une seule fois (progression.ts, `carnetDeDepart`) : les Gestes des Parties du jour que la
   * mémoire connaissait avant d'avoir un Carnet. Il lui faut le calendrier, qui arrive après le lancement.
   */
  amorcerLeCarnet: (duelsDuCalendrier: (jour: string) => readonly string[] | null) => void
  /** Les identifiants des Gestes découverts, dans l'ordre alphabétique. */
  carnet: () => readonly string[]
  /** La Progression à déposer sur le Compte : avec les réponses de la dernière Partie du jour, si elle est terminée. */
  progression: () => Progression
  /** Le repère du Compte auquel appartient la Progression de cet appareil (null : aucun). */
  repereDuCompte: () => string | null
  /**
   * La Progression du Compte vient d'arriver : elle est réunie à celle de l'appareil telle qu'elle est maintenant (le
   * joueur a pu continuer à jouer pendant l'échange). Une Partie du jour terminée ailleurs remplace celle qui était en
   * cours ici : son résultat s'affiche, elle ne se rejoue pas.
   */
  reunirAvecLeCompte: (recue: ProgressionDuCompte) => void
  /** Comme `reunirAvecLeCompte`, mais la Progression de l'appareil (celle d'un autre Compte) est d'abord oubliée. */
  remplacerParLeCompte: (recue: ProgressionDuCompte) => void
  /**
   * À la déconnexion : l'appareil oublie la Progression (et le résultat du Duel du jour, qui en fait partie). Restent
   * une Partie ou une Survie en cours, et ce qui évite les répétitions (paires, Conseils, Boss récents).
   */
  oublierLaProgression: () => void
  /**
   * Le Compte vient d'être supprimé : l'appareil garde la Progression (elle est au joueur), mais oublie le repère de
   * ce Compte. Il redevient un jeu sans Compte, et sa Progression rejoindra le prochain Compte où il se connectera.
   */
  oublierLeRepere: () => void
  /** La Survie en cours sur cet appareil (null : aucune). */
  survieEnCours: () => SurvieEnCours | null
  /** Une nouvelle Survie commence, avec son premier Duel (elle remplace une Survie qui serait restée en cours). */
  commencerSurvie: (premierDuel: string) => void
  /** Le Duel suivant de la Survie en cours, dès qu'il est tiré, et le tour des Boss tel qu'il est après ce tirage. */
  ajouterDuelDeSurvie: (duel: string, tourDesBoss: TourDesBoss) => void
  /** Une réponse de la Survie en cours, dès qu'elle est donnée. */
  enregistrerReponseDeSurvie: (idChoisi: string) => void
  /** La Survie est finie (première erreur) : le record avance s'il est battu, et la Survie en cours est effacée. */
  terminerSurvie: (score: number) => void
  /** Oublie la Survie en cours sans rien compter (un Geste a quitté le catalogue : elle ne peut plus reprendre). */
  oublierSurvie: () => void
  /** Le record de Survie (Duels gagnés d'affilée), null tant qu'aucune Survie n'est finie. */
  recordSurvie: () => number | null
  /** Le tour des Boss thématiques. */
  tourDesBoss: () => TourDesBoss
  /** La Partie que le joueur avait à l'écran, à rouvrir avec le jeu (null : l'accueil). */
  partieALEcran: () => PartieALEcran | null
  /** Retient la Partie qui s'affiche, ou null quand elle est finie ou que le joueur l'a quittée. */
  noterPartieALEcran: (partie: PartieALEcran | null) => void
  /** Une réponse de l'Entraînement à l'écran, dès qu'elle est donnée. */
  enregistrerReponseLibre: (idChoisi: string) => void
}

/**
 * `quelJour` : le jour qu'il est (heure de Paris), remplaçable dans les tests. La mémoire ne s'en sert qu'une fois,
 * pour passer un format d'avant les Jokers au nouveau (les Jokers de la mise en production dépendent de la série
 * *en cours*).
 */
export function creerMemoire(
  stockage: Stockage | null = stockageDuNavigateur(),
  quelJour: () => string = () => jourDeParis(new Date()),
): Memoire {
  const lire = (): Contenu => {
    try {
      const brut: unknown = JSON.parse(stockage?.getItem(CLE_MEMOIRE) ?? 'null')
      const contenu = valider(brut, quelJour)
      // Un ancien format vient d'être converti : on l'écrit aussitôt, pour que la conversion (et les Jokers de la
      // mise en production) n'ait lieu qu'une seule fois.
      if (estUnObjet(brut) && brut.version !== VERSION) ecrire(contenu)
      return contenu
    } catch {
      return VIDE
    }
  }
  /** Regardé à chaque écriture : un autre onglet, déjà mis à jour, a pu convertir la mémoire depuis la lecture. */
  const enLectureSeule = (): boolean => {
    try {
      return estPlusRecente(JSON.parse(stockage?.getItem(CLE_MEMOIRE) ?? 'null'))
    } catch {
      return false // illisible : ce n'est pas un format à venir, le jeu repart de zéro
    }
  }
  const ecrire = (contenu: Contenu) => {
    if (enLectureSeule()) return
    try {
      stockage?.setItem(CLE_MEMOIRE, JSON.stringify(contenu))
    } catch {
      // Écriture refusée : tant pis, le jeu continue sans mémoire.
    }
  }
  /** La Partie du jour terminée de ce jour-là, s'il y en a une. */
  const terminee = (contenu: Contenu, jour: string) => contenu.progression.partiesDuJour.find((p) => p.jour === jour)

  return {
    enLectureSeule,
    meilleurScore: () => lire().progression.recordEntrainement,
    pairesRecentes: () => new Set(lire().partiesRecentes.flat()),
    partiesRecentes: () => lire().partiesRecentes,
    enregistrerScore: (score) => {
      const contenu = lire()
      const { recordEntrainement } = contenu.progression
      if (recordEntrainement === null || score > recordEntrainement)
        ecrire({ ...contenu, progression: { ...contenu.progression, recordEntrainement: score } })
    },
    enregistrerPartie: (paires) => {
      const contenu = lire()
      const partiesRecentes = [...contenu.partiesRecentes, paires].slice(-PARTIES_MEMORISEES)
      ecrire({ ...contenu, partiesRecentes })
    },
    partieDuJour: (jour) => {
      const contenu = lire()
      const { duJour } = contenu
      if (duJour?.jour !== jour) return null
      const fait = terminee(contenu, jour)
      return {
        ...(duJour.duels && { duels: duJour.duels }),
        reponses: duJour.reponses,
        score: fait?.score ?? null,
        ...(fait?.compteAuRang && { compteAuRang: true }),
        ...(duJour.conseil && { conseil: duJour.conseil }),
      }
    },
    dernierePartieDuJour: () => {
      const contenu = lire()
      const { duJour } = contenu
      if (!duJour) return null
      return {
        jour: duJour.jour,
        ...(duJour.duels && { duels: duJour.duels }),
        reponses: duJour.reponses,
        score: terminee(contenu, duJour.jour)?.score ?? null,
      }
    },
    commencerPartieDuJour: (jour, duels) => {
      const contenu = lire()
      if (contenu.duJour?.jour === jour && contenu.duJour.duels) return
      const enCours = contenu.duJour?.jour === jour ? contenu.duJour : { jour, reponses: [] }
      ecrire({ ...contenu, duJour: { ...enCours, duels } })
    },
    enregistrerReponseDuJour: (jour, idChoisi, position) => {
      const contenu = lire()
      if (terminee(contenu, jour)) return
      const enCours: DuJour = contenu.duJour?.jour === jour ? contenu.duJour : { jour, reponses: [] }
      const dejaDonnees = reponsesCoherentes(enCours)
      // Avant : ce Duel a déjà sa réponse. Après : il en manque (mémoire effacée en cours de Partie), et celle-ci
      // prendrait la place d'une autre.
      if (position !== dejaDonnees.length) return
      ecrire({ ...contenu, duJour: { ...enCours, reponses: [...dejaDonnees, idChoisi] } })
    },
    terminerPartieDuJour: (jour, score) => {
      const contenu = lire()
      const { progression } = contenu
      const enCours = contenu.duJour?.jour === jour ? contenu.duJour : null
      const { faits, joker } = terminerLeJour(faitsDeSerie(progression), jour)
      const expliquer = joker === 'gagne' && !contenu.jokerExplique
      // Un jour déjà terminé ne change pas (le joueur revoit son résultat) : son score et son Rang restent.
      const partiesDuJour = terminee(contenu, jour)
        ? progression.partiesDuJour
        : [...progression.partiesDuJour, { jour, score, compteAuRang: false }].sort((a, b) => (a.jour < b.jour ? -1 : 1))
      ecrire({
        ...contenu,
        progression: { ...progression, partiesDuJour, joursProteges: [...faits.joursProteges], jokers: faits.jokers },
        // Le Conseil peut être noté juste avant (l'écran de fin s'affiche dans le même temps) : on le garde.
        duJour: { ...(enCours ?? {}), jour, reponses: enCours?.reponses ?? [] },
      })
      return { joker, expliquer }
    },
    noterJokerExplique: () => {
      const contenu = lire()
      if (!contenu.jokerExplique) ecrire({ ...contenu, jokerExplique: true })
    },
    noterScoreCompte: (jour) => {
      const contenu = lire()
      if (!terminee(contenu, jour)) return
      const partiesDuJour = contenu.progression.partiesDuJour.map((p) => (p.jour === jour ? { ...p, compteAuRang: true } : p))
      ecrire({ ...contenu, progression: { ...contenu.progression, partiesDuJour } })
    },
    conseilsRecents: () => lire().conseilsRecents,
    noterConseil: (id, jourDuDuel) => {
      const contenu = lire()
      const dejaNote = contenu.conseilsRecents.at(-1) === id
      const conseilsRecents = dejaNote ? contenu.conseilsRecents : [...contenu.conseilsRecents, id].slice(-CONSEILS_RECENTS)
      const duJour =
        jourDuDuel !== undefined && contenu.duJour?.jour === jourDuDuel ? { ...contenu.duJour, conseil: id } : contenu.duJour
      ecrire({ ...contenu, conseilsRecents, duJour })
    },
    serie: (aujourdhui) => {
      const { progression } = lire()
      const { actuelle, jokers, joursProteges } = serieDu(faitsDeSerie(progression), aujourdhui)
      return { actuelle, meilleure: Math.max(meilleureSerie(progression), actuelle), jokers, joursProteges }
    },
    decouvrirGestes: (ids) => {
      const contenu = lire()
      const progression = decouvrir(contenu.progression, ids)
      // On n'écrit que si le Carnet grandit : la plupart des Duels ne font plus rien découvrir à un joueur fidèle.
      if (progression.carnet.length !== contenu.progression.carnet.length) ecrire({ ...contenu, progression })
    },
    amorcerLeCarnet: (duelsDuCalendrier) => {
      const contenu = lire()
      if (contenu.carnetDeDepartFait) return
      const ids = carnetDeDepart({
        partiesDuJour: contenu.progression.partiesDuJour,
        partieRetenue: contenu.duJour,
        duelsDuCalendrier,
      })
      ecrire({ ...contenu, progression: decouvrir(contenu.progression, ids), carnetDeDepartFait: true })
    },
    carnet: () => lire().progression.carnet,
    progression: () => progressionADeposer(lire()),
    repereDuCompte: () => lire().repereDuCompte,
    reunirAvecLeCompte: (recue) => ecrire(reunir(lire(), recue)),
    remplacerParLeCompte: (recue) => ecrire(reunir(sansProgression(lire()), recue)),
    oublierLaProgression: () => ecrire(sansProgression(lire())),
    oublierLeRepere: () => ecrire({ ...lire(), repereDuCompte: null }),
    survieEnCours: () => lire().survie,
    commencerSurvie: (premierDuel) => {
      const contenu = lire()
      ecrire({ ...contenu, survie: { duels: [premierDuel], reponses: [] } })
    },
    ajouterDuelDeSurvie: (duel, tourDesBoss) => {
      const contenu = lire()
      const survie = contenu.survie ?? { duels: [], reponses: [] }
      ecrire({ ...contenu, survie: { ...survie, duels: [...survie.duels, duel] }, tourDesBoss })
    },
    enregistrerReponseDeSurvie: (idChoisi) => {
      const contenu = lire()
      const { survie } = contenu
      // Une seule réponse par Duel : on ne répond pas à un Duel qui n'est pas encore tiré.
      if (!survie || survie.reponses.length >= survie.duels.length) return
      ecrire({ ...contenu, survie: { ...survie, reponses: [...survie.reponses, idChoisi] } })
    },
    terminerSurvie: (score) => {
      const contenu = lire()
      const { recordSurvie } = contenu.progression
      const record = recordSurvie === null || score > recordSurvie ? score : recordSurvie
      ecrire({ ...contenu, survie: null, progression: { ...contenu.progression, recordSurvie: record } })
    },
    oublierSurvie: () => {
      const contenu = lire()
      if (contenu.survie) ecrire({ ...contenu, survie: null })
    },
    recordSurvie: () => lire().progression.recordSurvie,
    tourDesBoss: () => lire().tourDesBoss,
    partieALEcran: () => lire().aLEcran,
    noterPartieALEcran: (partie) => {
      const contenu = lire()
      if (partie !== null || contenu.aLEcran !== null) ecrire({ ...contenu, aLEcran: partie })
    },
    enregistrerReponseLibre: (idChoisi) => {
      const contenu = lire()
      const { aLEcran } = contenu
      if (aLEcran?.mode !== 'libre' || aLEcran.reponses.length >= aLEcran.duels.length) return
      ecrire({ ...contenu, aLEcran: { ...aLEcran, reponses: [...aLEcran.reponses, idChoisi] } })
    },
  }
}

/**
 * La Progression telle qu'elle part vers le Compte. Les réponses de la Partie du jour ne sont rangées qu'à un endroit,
 * dans `duJour` ; on les joint ici à leur Partie, si elle est terminée.
 */
function progressionADeposer({ progression, duJour }: Contenu): Progression {
  const reponses = duJour && lireReponses({ duels: duJour.duels, choix: duJour.reponses })
  if (!reponses) return progression
  return { ...progression, partiesDuJour: progression.partiesDuJour.map((p) => (p.jour === duJour.jour ? { ...p, reponses } : p)) }
}

/**
 * Les réponses d'une Partie du jour, jusqu'à la première qui n'est pas l'un des deux Gestes de son Duel : c'est là que
 * la Partie reprend (domaine/partie.ts, `reprendrePartie`). Avant l'issue 227, deux onglets ajoutaient leurs réponses
 * les unes à la suite des autres ; une Partie restée dans cet état se finit ainsi normalement.
 */
function reponsesCoherentes({ duels, reponses }: DuJour): string[] {
  if (!duels) return reponses
  const premiereFausse = reponses.findIndex((id, i) => !duels[i] || !gestesDuCode(duels[i]).includes(id))
  return premiereFausse === -1 ? reponses : reponses.slice(0, premiereFausse)
}

/** La mémoire une fois la Progression du Compte réunie à celle de l'appareil. */
function reunir(contenu: Contenu, { progression: recue, repere }: ProgressionDuCompte): Contenu {
  const fusion = fusionnerProgressions(progressionADeposer(contenu), recue)
  return {
    ...contenu,
    // Les réponses vont dans `duJour` : jamais deux vérités.
    progression: { ...fusion, partiesDuJour: fusion.partiesDuJour.map(sansReponses) },
    repereDuCompte: repere,
    duJour: duJourApres(contenu, fusion),
  }
}

/**
 * La Partie du jour retenue, après la fusion. Si la dernière Partie du jour terminée est au moins aussi récente, c'est
 * elle : avec ses réponses si elles sont connues ; sinon sans (seul son score s'affichera), sauf si c'est celle qui a
 * été jouée ici.
 */
function duJourApres({ duJour, progression: avant }: Contenu, fusion: Progression): DuJour | null {
  const derniere = fusion.partiesDuJour.at(-1)
  if (!derniere || (duJour && duJour.jour > derniere.jour)) return duJour
  const { jour, reponses, score } = derniere
  const ici = duJour?.jour === jour ? duJour : null
  if (!reponses && ici && avant.partiesDuJour.some((p) => p.jour === jour && p.score === score)) return ici
  return {
    jour,
    ...(reponses && { duels: [...reponses.duels] }),
    reponses: reponses ? [...reponses.choix] : [],
    ...(ici?.conseil && { conseil: ici.conseil }),
  }
}

/** La mémoire sans la Progression, ni le résultat du Duel du jour s'il est terminé. */
function sansProgression(contenu: Contenu): Contenu {
  const { duJour, progression } = contenu
  const termine = duJour !== null && progression.partiesDuJour.some((p) => p.jour === duJour.jour)
  return { ...contenu, progression: PROGRESSION_VIDE, repereDuCompte: null, duJour: termine ? null : duJour }
}

const estUnObjet = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const nombre = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
/** Une mémoire écrite par une version du jeu plus récente que celle-ci. */
const estPlusRecente = (brut: unknown): boolean => estUnObjet(brut) && nombre(brut.version) && brut.version > VERSION
const textes = (x: unknown): x is string[] => Array.isArray(x) && x.every((t) => typeof t === 'string')

/**
 * On ne fait jamais confiance à ce qu'on relit : tout ce qui n'a pas la forme attendue est ignoré.
 * Une mémoire d'une version précédente est convertie sans rien perdre : voir `progressionDAvant`.
 */
function valider(brut: unknown, quelJour: () => string): Contenu {
  if (!estUnObjet(brut)) return VIDE
  const { partiesRecentes, conseilsRecents } = brut
  const partiesValides = Array.isArray(partiesRecentes) && partiesRecentes.every(textes)
  const j = estUnObjet(brut.duJour) ? brut.duJour : null
  // Le score n'est plus rangé dans la Partie du jour (version 4), mais celui d'une ancienne version doit être lisible.
  const duJourValide = j && estUnJour(j.jour) && textes(j.reponses) && (j.score === undefined || j.score === null || nombre(j.score))
  const duJour: DuJour | null = duJourValide
    ? {
        jour: j.jour as string,
        ...(textes(j.duels) && { duels: j.duels }),
        reponses: j.reponses as string[],
        ...(typeof j.conseil === 'string' && { conseil: j.conseil }),
      }
    : null
  // Un format plus récent se lit comme l'actuel : ce qui n'a pas la forme attendue est écarté, comme toujours.
  const versionActuelle = brut.version === VERSION || estPlusRecente(brut)
  const s = estUnObjet(brut.survie) ? brut.survie : null
  const survieValide = s && textes(s.duels) && textes(s.reponses) && s.duels.length > 0 && s.reponses.length <= s.duels.length
  return {
    version: VERSION,
    progression: versionActuelle ? lireProgression(brut.progression) : progressionDAvant(brut, quelJour()),
    repereDuCompte: typeof brut.repereDuCompte === 'string' ? brut.repereDuCompte : null,
    duJour,
    partiesRecentes: partiesValides ? (partiesRecentes as string[][]) : [],
    conseilsRecents: textes(conseilsRecents) ? conseilsRecents.slice(-CONSEILS_RECENTS) : [],
    jokerExplique: brut.jokerExplique === true,
    // Une mémoire d'avant la version 4 n'a pas encore de Carnet : il reste à le reprendre de ses Parties du jour.
    carnetDeDepartFait: versionActuelle ? brut.carnetDeDepartFait === true : false,
    survie: survieValide ? { duels: s.duels as string[], reponses: s.reponses as string[] } : null,
    tourDesBoss: lireTourDesBoss(brut.tourDesBoss),
    aLEcran: lirePartieALEcran(brut.aLEcran),
  }
}

/** La Partie à l'écran relue, ou null si elle n'a pas la forme attendue : le jeu s'ouvre alors sur l'accueil. */
function lirePartieALEcran(brut: unknown): PartieALEcran | null {
  if (!estUnObjet(brut)) return null
  const { mode, duels, reponses } = brut
  if (mode === 'jour' || mode === 'survie') return { mode }
  if (mode !== 'libre' || !textes(duels) || !textes(reponses) || reponses.length > duels.length) return null
  return { mode, duels, reponses }
}

/** Le tour des Boss relu : pour chaque groupe, une liste de paires ; tout le reste est écarté. */
function lireTourDesBoss(brut: unknown): TourDesBoss {
  if (!estUnObjet(brut)) return {}
  return Object.fromEntries(Object.entries(brut).filter((entree): entree is [string, string[]] => textes(entree[1])))
}

/**
 * La Progression d'une mémoire des versions 1 à 3, sans rien perdre :
 * - chaque jour joué devient une Partie du jour terminée, au score inconnu (ces versions ne le gardaient pas), sauf la
 *   dernière Partie du jour terminée, dont la mémoire retenait le score et le Rang du jour ;
 * - les jours protégés et les Jokers restent tels quels ;
 * - la meilleure Série, qui n'était qu'un nombre, devient la meilleure Série d'avant ; le record reste le record
 *   d'Entraînement ;
 * - le Carnet part vide : il sera repris des Parties du jour une fois le calendrier arrivé (`amorcerLeCarnet`).
 * Pour la version 2 (Série en « longueur + dernier jour »), les jours de la Série en cours se retrouvent d'abord, et
 * les Jokers de la mise en production sont donnés une fois (`serieDAvantLesJokers`).
 */
function progressionDAvant(brut: Record<string, unknown>, aujourdhui: string): Progression {
  const serie =
    brut.version === 3
      ? { joursJoues: brut.joursJoues, joursProteges: brut.joursProteges, jokers: brut.jokers }
      : serieDAvantLesJokers(estUnObjet(brut.serie) ? brut.serie : null, aujourdhui)
  const joursJoues = Array.isArray(serie.joursJoues) ? serie.joursJoues : []
  const j = estUnObjet(brut.duJour) ? brut.duJour : null
  const derniere = j && estUnJour(j.jour) && nombre(j.score) ? [{ jour: j.jour, score: j.score, compteAuRang: j.compte === true }] : []
  // lireProgression range le tout : pour le jour de la dernière Partie, le score connu l'emporte sur le score inconnu.
  return lireProgression({
    partiesDuJour: [...joursJoues.map((jour: unknown) => ({ jour, score: null })), ...derniere],
    joursProteges: serie.joursProteges,
    jokers: serie.jokers,
    meilleureSerieDAvant: brut.meilleureSerie,
    recordEntrainement: brut.meilleurScore,
    carnet: [],
  })
}

/**
 * La série d'une mémoire d'avant les Jokers (version 2 : `{ longueur, dernierJour }`) : ses jours se suivent, on
 * les retrouve donc tous. Une longueur absurde (modifiée à la main) est ramenée à ce qui est possible depuis le
 * premier Duel du jour. Les Jokers de la mise en production ne vont qu'à une série encore en cours.
 */
function serieDAvantLesJokers(serie: Record<string, unknown> | null, aujourdhui: string) {
  const sans = { joursJoues: [], joursProteges: [], jokers: 0 }
  const { longueur, dernierJour } = serie ?? {}
  if (!nombre(longueur) || !estUnJour(dernierJour)) return sans
  const possible = Math.max(0, joursEntre(PREMIER_JOUR, dernierJour) + 1)
  const n = Math.min(Math.max(0, Math.floor(longueur)), possible)
  const enCours = dernierJour === aujourdhui || dernierJour === decalerJour(aujourdhui, -1)
  return { ...sans, joursJoues: joursDeSuite(dernierJour, n), jokers: jokersDeLancement(enCours ? n : 0) }
}

/** Le localStorage du navigateur, ou rien s'il est inaccessible (navigation privée stricte, cookies bloqués…). */
export function stockageDuNavigateur(): Stockage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}
