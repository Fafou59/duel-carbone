/**
 * LES RÈGLES DU JEU, réunies en un seul endroit (PRD, section « Règles du jeu »).
 *
 * Pour faire évoluer le jeu après des retours de joueurs, c'est ici qu'on change un seuil :
 * les tests du générateur vérifient aussitôt que tout reste cohérent.
 * Pensez à mettre le PRD à jour en même temps, en notant pourquoi la règle a changé,
 * puis à relancer npm run calibrer : les Coefficients d'équilibrage dépendent des règles (un test le rappelle).
 */
import type { Difficulte } from './difficulte.ts'
import type { Nature } from './geste.ts'

/** Un intervalle de Rapport : min inclus, max exclu. */
export type Tranche = { min: number; max: number }

/** Un Palier de la Survie : les tranches de ses Duels et de son Boss (numéros 1 à 10), les Difficultés d'un Boss thématique. */
export type PalierDeSurvie = { duels: number[]; boss: number; bossThematique: Difficulte[] }

export const REGLES = {
  /** Nombre de Duels dans une Partie. */
  nombreDeDuels: 10,

  /**
   * Aucun Duel sous ce Rapport, jamais. L'ADEME ne publie pas de marge d'incertitude :
   * en dessous, l'écart risque d'être dans la marge d'erreur, et le joueur se sentirait volé.
   */
  plancher: 1.25,

  /**
   * Natures qui ne s'affrontent jamais dans un Duel tiré au hasard : la comparaison n'aurait pas de sens
   * (« un repas avec du bœuf » contre « 150 g de bœuf »). Les Duels thématiques, écrits à la main, ne sont pas concernés.
   */
  combinaisonsInterdites: [['repas', 'aliment']] as [Nature, Nature][],

  /**
   * Paires de Gestes que le tirage au hasard n'oppose jamais, par leurs identifiants : l'ADEME ne les calcule pas avec
   * la même méthode, et la réponse serait trompeuse. Le streaming, la visio et les mails ont été recalculés (étude de
   * 2024) ; le téléchargement est resté sur l'ancien calcul, bien plus élevé pour le réseau. À retirer quand l'ADEME
   * l'aura recalculé : l'Instantané dira alors « Data-centers », et non plus « Construction des data-centers ».
   */
  pairesInterdites: [
    ['telecharger-film', 'streaming-film'],
    ['telecharger-film', 'visioconference'],
    ['telecharger-film', 'emails'],
  ] as [string, string][],

  /**
   * Aucun Duel tiré au hasard au-delà de ce Rapport : à ×1 000, personne ne se trompe.
   * Les Duels thématiques, choisis à la main, ne sont pas concernés.
   */
  plafond: 500,

  /**
   * Chance qu'une Partie contienne un Duel thématique (un au plus), tirée à chaque Partie
   * indépendamment des précédentes : deux Parties de suite peuvent en avoir un. Le hasard seul
   * n'en donnait que dans 14 % des Parties, très inégalement selon les pièges.
   */
  probabiliteDuelThematique: 0.5,

  /**
   * Garantie contre les longues séries : si les Parties récentes (ce nombre-là) n'ont eu aucun
   * Duel thématique, la suivante en a un. Le hasard seul laissait parfois passer 5 ou 6 Parties sans.
   */
  partiesMaxSansDuelThematique: 3,

  /**
   * La Partie du jour a ses propres réglages : c'est le Duel dont les joueurs parlent entre eux (bilan J+7, issue 93).
   * Un Duel thématique 2 jours sur 3, forcé si les 2 jours précédents n'en avaient pas : 9/13 ≈ 69 % des jours.
   * Et chaque Duel thématique passe une fois avant qu'un autre ne revienne, dans un ordre tiré au hasard
   * (thematiquesDuCycle) : avec 43 Duels, chacun revient 6 ou 7 fois par an.
   * La Partie libre garde les deux réglages ci-dessus.
   */
  duelDuJour: {
    probabiliteDuelThematique: 2 / 3,
    joursMaxSansDuelThematique: 2,
  },

  /**
   * Un Duel du jour commencé avant minuit peut se finir jusqu'à cette heure du matin, heure de Paris (issue 223). Hors
   * de l'empreinte du tirage (equilibrage.ts) : elle ne change rien aux Duels tirés.
   */
  apresMinuit: {
    heureLimite: 1,
  },

  /**
   * Le Rang du jour (« Tu as fait mieux ou autant que x % des joueurs ») ne s'affiche qu'à partir de ce
   * nombre de joueurs ce jour-là, le joueur compris (issue 87) : avec 2 ou 3 joueurs, le chiffre ne veut rien dire
   * et laisse deviner le score des autres. À relever quand l'audience grandira.
   */
  rangDuJour: {
    joueursMinimum: 4,
  },

  /**
   * Le Taux d'erreur d'un Duel (« 72 % de réponses fausses sur ce Duel », issue 107, ADR 0006) ne s'affiche qu'à
   * partir de ce nombre de réponses sur la paire de Gestes, tous jours et toutes Parties confondus. On compte des
   * réponses, pas des joueurs : un même joueur peut retomber sur une paire. Comme le Rang, hors de l'empreinte du
   * tirage (equilibrage.ts) : le changer ne demande pas de recalibrer.
   */
  tauxDErreur: {
    reponsesMinimum: 4,
  },

  /**
   * Une Séance du Mode animation (PRD docs/prd-mode-animation.md, ADR 0007). Comme le Rang et le Taux d'erreur,
   * hors de l'empreinte du tirage (equilibrage.ts) : ces limites ne changent rien aux Duels tirés.
   */
  seance: {
    /**
     * Le Classement ne s'affiche qu'à partir de 2 Participants. À 0 ou 1, la Séance se joue quand même, sans lui :
     * l'Animateur peut projeter les Duels pour une discussion collective, sans téléphone (décidé le 28/11, à la place
     * du minimum de 2 Participants pour lancer le premier Duel).
     */
    participantsPourUnClassement: 2,
    /** Au-delà, la salle est pleine : personne d'autre ne peut rejoindre la Séance. */
    participantsMax: 100,
    /** Un pseudo tient en 20 caractères au plus. */
    longueurMaxDuPseudo: 20,
    /** La Séance se ferme 3 h après sa création : plus personne ne rejoint, plus rien n'avance. */
    dureeMaxEnHeures: 3,
    /** Tout est effacé 24 h après la création (ADR 0007). */
    effacementEnHeures: 24,
    /** Le Classement intermédiaire et le tableau final montrent les 10 premiers. */
    tailleDuClassementAffiche: 10,
    /** Le classement final montre les 3 Duels qui ont le plus trompé la salle. */
    duelsLesPlusRates: 3,
  },

  /**
   * La Série et ses Jokers (issue 108, PRD : lignes Série et Joker). Un Joker se gagne à chaque palier de la Série
   * (7, 14, 21… jours) et protège la Série d'un jour manqué ; on en garde 3 au plus. Comme le Rang, hors de
   * l'empreinte du tirage (equilibrage.ts) : ces chiffres ne changent rien aux Duels tirés.
   */
  serie: {
    palierDuJoker: 7,
    jokersMaximum: 3,
  },

  /**
   * La Survie (PRD docs/prd-survie.md, section 4) : des Duels de plus en plus serrés jusqu'à la première erreur,
   * en Paliers de 5 Duels clos par un Boss. Hors de l'empreinte du tirage (equilibrage.ts) : les Coefficients
   * d'équilibrage sont calculés sur les Parties, et retoucher la Survie ne doit pas retirer les Parties du jour.
   */
  survie: {
    /**
     * La courbe, en dents de scie, calibrée le 05/12/2026 sur les Taux d'erreur de production. Pour chaque Palier :
     * la tranche de ses 5 Duels et celle d'un Boss tiré au hasard (en numéros de Duel d'une Partie, 1 à 10, voir
     * tranchesParDuel), puis les Difficultés admises pour un Boss thématique. Le dernier Palier se répète.
     * Pour la recaler, comparer la mesure survie/terminee/<score> aux jalons du PRD (npm run simuler:survie).
     */
    paliers: [
      { duels: [1, 1, 2, 2, 3], boss: 4, bossThematique: ['moyen', 'difficile'] },
      { duels: [2, 3, 3, 4, 4], boss: 5, bossThematique: ['moyen', 'difficile'] },
      { duels: [4, 5, 5, 6, 6], boss: 7, bossThematique: ['difficile', 'ultime'] },
      { duels: [6, 7, 7, 8, 8], boss: 9, bossThematique: ['difficile', 'ultime'] },
      { duels: [7, 8, 8, 9, 9], boss: 10, bossThematique: ['difficile', 'ultime'] },
    ] satisfies PalierDeSurvie[],
    /**
     * Chance qu'un Boss soit un Duel thématique, tirée à chaque Boss, sans garantie : les Duels thématiques
     * restent exceptionnels. Ils n'apparaissent jamais ailleurs dans la Survie.
     */
    probabiliteBossThematique: 0.4,
  },

  /**
   * La courbe de difficulté : une tranche de Rapport par Duel, du Duel 1 au Duel 10.
   * Elle part du plafond (un premier Duel d'échauffement) et se resserre vite.
   * Les étiquettes facile (1-3), moyen (4-6), difficile (7-9) et ultime (10) regroupent ces tranches.
   */
  tranchesParDuel: [
    { min: 80, max: 500 },
    { min: 25, max: 80 },
    { min: 10, max: 25 },
    { min: 5, max: 10 },
    { min: 3.3, max: 5 },
    { min: 2.4, max: 3.3 },
    { min: 2, max: 2.4 },
    { min: 1.7, max: 2 },
    { min: 1.5, max: 1.7 },
    { min: 1.25, max: 1.5 },
  ] satisfies Tranche[],
}
