import { stockageDuNavigateur, type Stockage } from './memoire.ts'

/**
 * Le point vert du Carnet des Gestes (issue 208) : il marque les Gestes découverts depuis la dernière visite du Carnet
 * sur cet appareil, et s'efface à la visite suivante.
 *
 * L'appareil retient pour cela la liste des Gestes que le Carnet montrait à la dernière visite. Elle reste sur
 * l'appareil, à part de la Progression : le Compte ne la garde pas et ne la fusionne pas. Un Geste découvert sur le
 * téléphone a donc aussi son point vert sur l'ordinateur, à la première visite du Carnet là-bas (accepté le 12/12).
 *
 * La toute première visite ne montre aucun point : le Carnet de départ arrive entier, sans 60 points d'un coup.
 */
export const CLE_VISITE_DU_CARNET = 'duel-carbone/carnet-derniere-visite'

/** Les Gestes que montrait le Carnet à la dernière visite, ou null s'il n'a jamais été ouvert ici (ou si c'est illisible). */
function derniereVisite(stockage: Stockage | null): Set<string> | null {
  try {
    const brut = stockage?.getItem(CLE_VISITE_DU_CARNET)
    if (brut == null) return null
    const liste = JSON.parse(brut) as unknown
    return Array.isArray(liste) ? new Set(liste.filter((id): id is string => typeof id === 'string')) : null
  } catch {
    // Illisible : on fait comme pour une première visite (aucun point, plutôt que des points partout).
    return null
  }
}

/**
 * Les Gestes à marquer d'un point vert : ceux du Carnet que la dernière visite ne montrait pas. Aucun à la toute
 * première visite. Se lit à l'ouverture de la page, avant `noterLaVisite`.
 */
export function gestesNouveaux(
  carnet: readonly string[],
  stockage: Stockage | null = stockageDuNavigateur(),
): ReadonlySet<string> {
  const avant = derniereVisite(stockage)
  return avant === null ? new Set() : new Set(carnet.filter((id) => !avant.has(id)))
}

/** La visite a eu lieu : le Carnet tel qu'il est servira de point de départ à la visite suivante. */
export function noterLaVisite(carnet: readonly string[], stockage: Stockage | null = stockageDuNavigateur()): void {
  try {
    stockage?.setItem(CLE_VISITE_DU_CARNET, JSON.stringify(carnet))
  } catch {
    // Écriture refusée (stockage plein, navigation privée) : les mêmes points reviendront à la prochaine visite.
  }
}
