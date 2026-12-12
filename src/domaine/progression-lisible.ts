/**
 * « Télécharger ma progression » (ADR 0009, issue 163, lot 4) : le droit à la portabilité du RGPD. Le joueur reçoit
 * ses données dans un fichier qu'il peut lire, garder, ou donner à un autre service.
 *
 * Le fichier est fait depuis la copie de l'appareil, sans appeler le serveur : il marche hors ligne, et l'appareil
 * connecté a la même Progression que le Compte (elle se met à jour à chaque ouverture du jeu et à chaque Partie).
 *
 * Le format est du JSON (lisible par un humain comme par un programme), avec des noms en français et des valeurs
 * expliquées : « 8/10 » plutôt que 8, les titres des Gestes à côté de leur identifiant.
 */
import { jourDeParis } from './jour.ts'
import { faitsDeSerie, meilleureSerie, type Progression } from './progression.ts'
import { serieDu } from './serie.ts'

/** « 2026-12-12 » → « 12/12/2026 ». */
const enDate = (jour: string) => jour.split('-').reverse().join('/')

/**
 * Le contenu du fichier. `titres` donne le titre d'un Geste à partir de son identifiant (un Geste retiré du catalogue
 * n'en a plus : son identifiant reste seul).
 */
export function progressionLisible(
  progression: Progression,
  { maintenant, adresse, titres }: { maintenant: Date; adresse: string | null; titres: ReadonlyMap<string, string> },
): string {
  const aujourdhui = jourDeParis(maintenant)
  const serie = serieDu(faitsDeSerie(progression), aujourdhui)
  const contenu = {
    jeu: 'Duel Carbone (https://duelcarbone.fr)',
    explication:
      `Ta progression, telle que cet appareil la garde le ${enDate(aujourdhui)}. ` +
      "C'est tout ce que ton compte garde, avec ton adresse mail. Les réponses du dernier Duel du jour n'y sont gardées que jusqu'au lendemain matin.",
    compte: adresse,
    serie: {
      actuelle: serie.actuelle,
      meilleure: meilleureSerie(progression),
      jokersEnReserve: progression.jokers,
      joursProtegesParUnJoker: progression.joursProteges.map(enDate),
    },
    records: {
      entrainement: progression.recordEntrainement === null ? null : `${progression.recordEntrainement}/10`,
      survie: progression.recordSurvie === null ? null : `${progression.recordSurvie} duels d'affilée`,
    },
    duelsDuJour: progression.partiesDuJour.map(({ jour, score, compteAuRang }) => ({
      jour: enDate(jour),
      score: score === null ? 'inconnu (joué avant que le jeu garde les scores)' : `${score}/10`,
      compteAuRangDuJour: compteAuRang,
    })),
    carnet: {
      gestesDecouverts: progression.carnet.length,
      gestes: progression.carnet.map((id) => ({ id, titre: titres.get(id) ?? null })),
    },
  }
  return `${JSON.stringify(contenu, null, 2)}\n`
}

/** Le nom du fichier : « duel-carbone-progression-2026-12-12.json ». */
export const nomDuFichier = (maintenant: Date) => `duel-carbone-progression-${jourDeParis(maintenant)}.json`
