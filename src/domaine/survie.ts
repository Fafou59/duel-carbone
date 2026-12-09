/**
 * LA SURVIE (PRD docs/prd-survie.md, section 4) : des Duels qui s'enchaînent, de plus en plus serrés, jusqu'à la
 * première erreur. Le score est le nombre de Duels gagnés d'affilée. Les Duels vont par Paliers : 5 Duels, puis un
 * Boss en 6e Duel ; le dernier Palier se répète tant que le joueur ne se trompe pas.
 *
 * Contrairement à une Partie, dont les 10 Duels sont tirés d'avance, la Survie tire un Duel à la fois
 * (tirerDuelDeSurvie) : on ne sait pas jusqu'où ira le joueur. Le Duel tiré est gardé aussitôt, pour que recharger
 * la page ne permette pas d'échapper à un Duel difficile.
 *
 * Fonctions pures, hasard injecté : avec la même source de hasard, la même Survie.
 *
 *   duel ──choisir──▶ revelation ──suivant (bonne réponse, avec le Duel suivant)──▶ duel
 *                                 └─suivant (mauvaise réponse)──▶ fin
 */
import { difficulteAttendue, type Difficulte } from './difficulte.ts'
import { cleDePaire, estBonChoix, rapport } from './duel.ts'
import {
  lesPlusProches,
  pairesTirables,
  tirerPaire,
  type Candidat,
  type Coefficients,
  type DuelTire,
  type NiveauDeTirage,
} from './generateur.ts'
import type { GesteCalcule } from './geste.ts'
import type { SourceDeHasard } from './hasard.ts'
import type { DuelDePartie, Reponse } from './partie.ts'
import { lignesDuRecapitulatif, type LigneRecapitulatif } from './recapitulatif.ts'
import { REGLES, type PalierDeSurvie } from './regles.ts'
import { positionDuDuelThematique, redigerTexte, type DuelThematique } from './thematiques.ts'

/** Un Palier compte 5 Duels, puis son Boss. */
export const DUELS_PAR_PALIER = 6

/** Le Palier (1, 2, 3…) du Duel n° index (à partir de 0). Le numéro continue de monter quand le dernier Palier se répète. */
export const palierDu = (index: number): number => Math.floor(index / DUELS_PAR_PALIER) + 1

/** La place du Duel dans son Palier : 0 à 4 pour les Duels, 5 pour le Boss. */
export const placeDansLePalier = (index: number): number => index % DUELS_PAR_PALIER

export const estBoss = (index: number): boolean => placeDansLePalier(index) === DUELS_PAR_PALIER - 1

/** Les règles du Palier n (REGLES.survie.paliers) : au-delà du dernier, c'est le dernier qui se répète. */
export function reglesDuPalier(palier: number): PalierDeSurvie {
  const { paliers } = REGLES.survie
  return paliers[Math.min(palier, paliers.length) - 1]
}

/** La tranche (numéro de Duel d'une Partie, 1 à 10) du Duel n° index, s'il est tiré au hasard. */
export function trancheDu(index: number): number {
  const palier = reglesDuPalier(palierDu(index))
  return estBoss(index) ? palier.boss : palier.duels[placeDansLePalier(index)]
}

/** La Difficulté d'un Duel tiré au hasard à cette place : celle de sa tranche dans une Partie. */
export const difficulteDu = (index: number): Difficulte => difficulteAttendue(trancheDu(index) - 1)

/** Un Duel de la Survie : deux Gestes, sa Difficulté, et les textes d'un Duel thématique s'il est un Boss thématique. */
export type DuelDeSurvie = DuelDePartie & { difficulte: Difficulte }

/**
 * Le tour des Boss thématiques : pour chaque groupe de Difficultés (« moyen-difficile », « difficile-ultime »),
 * les paires (cleDePaire) déjà passées en Boss dans le cycle en cours, de la plus ancienne à la plus récente.
 * Chacun passe à son tour avant de revenir. Gardé dans le navigateur, d'une Survie à l'autre.
 */
export type TourDesBoss = Readonly<Record<string, readonly string[]>>

/** Le nom d'un groupe de Boss thématiques, d'après ses Difficultés : « moyen-difficile ». */
export const nomDuGroupe = (difficultes: readonly Difficulte[]): string => difficultes.join('-')

/**
 * Tire le Duel n° index de la Survie (à partir de 0), d'après les Duels déjà joués.
 *
 * Un Duel ordinaire, ou un Boss qui n'est pas thématique, est tiré comme dans l'Entraînement : dans la tranche de sa
 * place, Geste d'abord, avec les Coefficients d'équilibrage ; jamais une paire déjà jouée dans cette Survie, jamais
 * la paire d'un Duel thématique, jamais un Geste réservé. S'il ne reste aucune paire dans la tranche, la plus proche.
 *
 * Un Boss est un Duel thématique 4 fois sur 10 (REGLES.survie.probabiliteBossThematique), pris à son tour dans le
 * groupe de Difficultés de son Palier : on renvoie alors aussi le tour mis à jour, à garder pour la Survie suivante.
 */
export function tirerDuelDeSurvie({
  index,
  precedents,
  gestes,
  thematiques = [],
  coefficients = {},
  tourDesBoss = {},
  probabiliteBossThematique = REGLES.survie.probabiliteBossThematique,
  hasard = Math.random,
}: {
  index: number
  /** Les Duels déjà tirés dans cette Survie, dans l'ordre. */
  precedents: readonly DuelDePartie[]
  gestes: GesteCalcule[]
  thematiques?: DuelThematique[]
  coefficients?: Coefficients
  tourDesBoss?: TourDesBoss
  /** Remplaçable dans les tests (1 : toujours un Boss thématique ; 0 : jamais). */
  probabiliteBossThematique?: number
  hasard?: SourceDeHasard
}): { duel: DuelTire; tourDesBoss: TourDesBoss } {
  const dejaJouees = new Set(precedents.map((d) => cleDePaire(d.a.id, d.b.id)))

  // Le tirage a lieu à chaque Boss, qu'il y ait des Duels thématiques ou non : la suite du hasard reste la même.
  if (estBoss(index) && hasard() < probabiliteBossThematique) {
    const boss = tirerBossThematique(reglesDuPalier(palierDu(index)).bossThematique, thematiques, gestes, tourDesBoss, dejaJouees, hasard)
    if (boss) return boss
  }

  const tranche = REGLES.tranchesParDuel[trancheDu(index) - 1]
  const { paires, parDuel } = pairesTirables(gestes)
  const desThematiques = new Set(thematiques.map((t) => cleDePaire(t.a, t.b)))
  const permise = (c: Candidat) => !desThematiques.has(c.cle)
  const libre = (c: Candidat) => permise(c) && !dejaJouees.has(c.cle)

  // 1. Une paire pas encore jouée de la tranche (le cas courant).
  let candidats = parDuel[trancheDu(index) - 1].filter(libre)
  let niveau: NiveauDeTirage = 'regle'
  // 2. Sinon, la paire pas encore jouée au Rapport le plus proche de la tranche.
  if (candidats.length === 0) {
    candidats = lesPlusProches(paires.filter(libre), tranche)
    niveau = 'tranche-voisine'
  }
  // 3. Sinon (le catalogue est épuisé : des centaines de Duels), une paire déjà jouée, la plus proche.
  if (candidats.length === 0) {
    candidats = lesPlusProches(paires.filter(permise), tranche)
    niveau = 'paire-recente'
  }
  if (candidats.length === 0) throw new Error(`Aucune paire disponible pour le Duel ${index + 1} de la Survie.`)

  const choisi = tirerPaire(candidats, (id) => coefficients[id] ?? 1, hasard)
  // Le Geste qui émet le plus n'est pas toujours du même côté.
  const duel = hasard() < 0.5 ? choisi.duel : { a: choisi.duel.b, b: choisi.duel.a }
  return { duel: { ...duel, difficulte: difficulteDu(index), niveau }, tourDesBoss }
}

/** La Difficulté d'un Duel thématique, d'après son Rapport (null s'il n'a pas de place dans la courbe). */
function difficulteDuThematique(t: DuelThematique, gestes: GesteCalcule[]): Difficulte | null {
  const a = gestes.find((g) => g.id === t.a)
  const b = gestes.find((g) => g.id === t.b)
  if (!a || !b) return null
  const position = positionDuDuelThematique(rapport({ a, b }))
  return position === -1 ? null : difficulteAttendue(position)
}

/**
 * Le Boss thématique : au hasard parmi les Duels thématiques du groupe qui ne sont pas encore passés dans le cycle.
 * Quand tous sont passés, un nouveau cycle commence, sans reprendre aussitôt le dernier. Un Duel thématique déjà
 * joué dans cette Survie n'est repris que s'il n'y a pas d'autre choix. Rien dans le groupe : null (Boss au hasard).
 */
function tirerBossThematique(
  difficultes: readonly Difficulte[],
  thematiques: DuelThematique[],
  gestes: GesteCalcule[],
  tour: TourDesBoss,
  dejaJouees: ReadonlySet<string>,
  hasard: SourceDeHasard,
): { duel: DuelTire; tourDesBoss: TourDesBoss } | null {
  const groupe = nomDuGroupe(difficultes)
  const cle = (t: DuelThematique) => cleDePaire(t.a, t.b)
  const duGroupe = thematiques.filter((t) => {
    const difficulte = difficulteDuThematique(t, gestes)
    return difficulte !== null && difficultes.includes(difficulte)
  })
  if (duGroupe.length === 0) return null

  let passes = tour[groupe] ?? []
  let restants = duGroupe.filter((t) => !passes.includes(cle(t)))
  if (restants.length === 0) {
    const dernier = passes.at(-1)
    restants = duGroupe.length > 1 ? duGroupe.filter((t) => cle(t) !== dernier) : duGroupe
    passes = []
  }
  const pasEncoreJoues = restants.filter((t) => !dejaJouees.has(cle(t)))
  const parmi = pasEncoreJoues.length > 0 ? pasEncoreJoues : restants
  const t = parmi[Math.floor(hasard() * parmi.length)]

  const a = gestes.find((g) => g.id === t.a) as GesteCalcule
  const b = gestes.find((g) => g.id === t.b) as GesteCalcule
  const cote = hasard() < 0.5 ? { a, b } : { a: b, b: a }
  const duel: DuelTire = {
    ...cote,
    difficulte: difficulteDuThematique(t, gestes) as Difficulte,
    niveau: 'thematique',
    thematique: { titre: t.titre, accroche: t.accroche, texte: redigerTexte(t, gestes) },
  }
  return { duel, tourDesBoss: { ...tour, [groupe]: [...passes, cle(t)] } }
}

// ─── La Survie en cours ───

export type EtatSurvie = {
  phase: 'duel' | 'revelation' | 'fin'
  /** Les Duels tirés, dans l'ordre ; le dernier est celui en cours. */
  duels: DuelDeSurvie[]
  /** Une réponse par Duel déjà joué, dans l'ordre. */
  reponses: Reponse[]
}

export type ActionSurvie =
  | { type: 'choisir'; idGeste: string }
  /** Après une bonne réponse, le Duel suivant (tiré par tirerDuelDeSurvie) ; après une erreur, rien : c'est la fin. */
  | { type: 'suivant'; duel?: DuelDeSurvie }

export function demarrerSurvie(premier: DuelDeSurvie): EtatSurvie {
  return { phase: 'duel', duels: [premier], reponses: [] }
}

/** Le numéro (à partir de 0) du Duel en cours, ou du dernier Duel joué une fois la Survie finie. */
export const indexEnCours = (etat: EtatSurvie): number => etat.duels.length - 1

export function avancerSurvie(etat: EtatSurvie, action: ActionSurvie): EtatSurvie {
  switch (action.type) {
    case 'choisir': {
      const duel = etat.duels[indexEnCours(etat)]
      const dansLeDuel = action.idGeste === duel?.a.id || action.idGeste === duel?.b.id
      if (etat.phase !== 'duel' || !dansLeDuel) return etat
      const reponse = { idChoisi: action.idGeste, bonne: estBonChoix(duel, action.idGeste) }
      return { ...etat, phase: 'revelation', reponses: [...etat.reponses, reponse] }
    }
    case 'suivant': {
      if (etat.phase !== 'revelation') return etat
      // La première erreur met fin à la Survie, sans vie ni seconde chance.
      if (!etat.reponses.at(-1)?.bonne) return { ...etat, phase: 'fin' }
      if (!action.duel) return etat
      return { ...etat, phase: 'duel', duels: [...etat.duels, action.duel] }
    }
  }
}

/** Le score : le nombre de Duels gagnés d'affilée (le Boss compte comme un Duel). */
export const scoreDeSurvie = (etat: EtatSurvie): number => etat.reponses.filter((r) => r.bonne).length

/**
 * Le Palier atteint avec ce score : celui du Duel où le joueur est tombé. 12 Duels gagnés, c'est être tombé au
 * Duel 13, le premier du Palier 3 : « Palier 3 atteint ». Il se déduit du score, d'où une mesure qui n'envoie que lui.
 */
export const palierAtteint = (score: number): number => palierDu(score)

/** Les lignes du Récapitulatif d'une Survie, avec la Difficulté de chaque Duel dans la courbe de la Survie. */
export function lignesDeSurvie(etat: EtatSurvie): LigneRecapitulatif[] {
  const lignes = lignesDuRecapitulatif(
    etat.duels.slice(0, etat.reponses.length),
    etat.reponses.map((r) => r.idChoisi),
  )
  return lignes.map((ligne, i) => ({ ...ligne, difficulte: etat.duels[i].difficulte }))
}

/** Un Duel tel que la mémoire le garde : « idA>idB », dans l'ordre d'affichage. */
export const codeDuDuel = (duel: DuelDePartie): string => `${duel.a.id}>${duel.b.id}`

/**
 * Les Duels d'une Survie gardée par la mémoire (codes « idA>idB »). Un Boss dont la paire est celle d'un Duel
 * thématique retrouve ses textes et sa Difficulté ; les autres Duels, la Difficulté de leur place. Un Geste retiré du
 * catalogue depuis : une erreur (la Survie ne peut pas reprendre).
 */
export function duelsDeSurvieDepuisCodes(codes: readonly string[], gestes: GesteCalcule[], thematiques: DuelThematique[]): DuelDeSurvie[] {
  const parCle = new Map(thematiques.map((t) => [cleDePaire(t.a, t.b), t]))
  return codes.map((code, index) => {
    const [a, b] = code.split('>').map((id) => {
      const geste = gestes.find((g) => g.id === id)
      if (!geste) throw new Error(`Geste « ${id} » absent du catalogue`)
      return geste
    })
    const t = estBoss(index) ? parCle.get(cleDePaire(a.id, b.id)) : undefined
    const difficulte = t ? difficulteDuThematique(t, gestes) : null
    if (t && difficulte) {
      return { a, b, difficulte, thematique: { titre: t.titre, accroche: t.accroche, texte: redigerTexte(t, gestes) } }
    }
    return { a, b, difficulte: difficulteDu(index) }
  })
}

/**
 * Reprend une Survie interrompue (onglet fermé) : on rejoue les réponses déjà données sur les Duels gardés, et le
 * joueur repart du Duel en cours, le même. Une réponse qui ne correspond pas à son Duel (mémoire abîmée) arrête la
 * reprise à cet endroit.
 */
export function reprendreSurvie(duels: readonly DuelDeSurvie[], idsChoisis: readonly string[]): EtatSurvie | null {
  if (duels.length === 0) return null
  let etat = demarrerSurvie(duels[0])
  for (const [i, idGeste] of idsChoisis.entries()) {
    const apresChoix = avancerSurvie(etat, { type: 'choisir', idGeste })
    if (apresChoix === etat) break
    etat = apresChoix
    const suivant = duels[i + 1]
    if (!etat.reponses.at(-1)?.bonne) return avancerSurvie(etat, { type: 'suivant' })
    if (!suivant) break
    etat = avancerSurvie(etat, { type: 'suivant', duel: suivant })
  }
  return etat
}

/** Les réponses partent au serveur par paquets d'au plus 10 Duels : ce qu'il accepte en un envoi. */
export const DUELS_PAR_ENVOI = 10

/**
 * Les réponses de la Survie à envoyer pour le Taux d'erreur, juste après une réponse (PRD docs/prd-survie.md,
 * section 4) : les 10 derniers Duels à chaque dizaine, puis, à la fin, ceux qui n'ont pas encore été envoyés. Ainsi,
 * une longue Survie abandonnée en route ne perd pas tout, et aucun Duel n'est envoyé deux fois. null : rien à envoyer.
 *
 * `codes` et `reponses` sont ceux de la mémoire (« idA>idB » et Gestes choisis), réponse qui vient d'être donnée comprise.
 */
export function envoiDeSurvie(
  codes: readonly string[],
  reponses: readonly string[],
  terminee: boolean,
): { duels: string[]; choix: string[] } | null {
  const repondus = reponses.length
  if (repondus === 0) return null
  const dizaine = repondus % DUELS_PAR_ENVOI === 0
  if (!dizaine && !terminee) return null
  const debut = dizaine ? repondus - DUELS_PAR_ENVOI : repondus - (repondus % DUELS_PAR_ENVOI)
  return { duels: codes.slice(debut, repondus), choix: reponses.slice(debut, repondus) }
}
