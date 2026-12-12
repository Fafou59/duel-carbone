/**
 * La Progression des Comptes, côté serveur (ADR 0009, issue 163, lot 3) : un appareil connecté dépose la sienne, et
 * reçoit en retour celle du Compte, les deux fusionnées. Un seul échange fait donc les deux sens.
 *
 * La fusion est celle du jeu, sans une ligne de différence (src/domaine/progression.ts). Ici, il n'y a que ce qui
 * revient au serveur : se méfier de ce qu'il reçoit, ne rien perdre quand deux appareils déposent en même temps, offrir
 * le Joker une seule fois, et refuser de mélanger deux Comptes.
 *
 * Rien d'ici n'est relié au Rang du jour ni au Taux d'erreur (ADR 0005) : ce sont d'autres adresses, d'autres tables,
 * et elles ne savent pas quel Compte joue.
 */
import { PREMIER_JOUR } from '../src/domaine/jour.ts'
import { fusionnerProgressions, lireProgression, offrirLeJoker, sansReponses, type Progression } from '../src/domaine/progression.ts'
import type { JokerDuPalier } from '../src/domaine/serie.ts'
import type { BaseD1 } from './base.ts'

/**
 * La taille d'un dépôt, en caractères : une Partie du jour en prend une cinquantaine, il y a donc la place pour plus de
 * dix ans de jeu quotidien. Au-delà, ce n'est pas un joueur.
 */
export const TAILLE_MAX_DU_DEPOT = 256_000

/**
 * Combien de fois on recommence quand un autre appareil a écrit entre notre lecture et notre écriture. Chaque échec
 * veut dire qu'un autre dépôt, lui, a réussi : quelques essais suffisent largement aux appareils d'un même joueur.
 */
const ESSAIS = 6

/** Ce que l'appareil reçoit : la Progression réunie, le repère de son Compte, et le Joker offert (la première fois). */
export type Depot = { repere: string; progression: Progression; joker: JokerDuPalier }

type Ligne = { repere: string; faits: string; jour_des_reponses: string | null; reponses: string | null; version: number }

const LIRE = 'SELECT repere, faits, jour_des_reponses, reponses, version FROM progressions WHERE compte = ?'
// Seulement si le Compte existe encore : supprimé pendant ce dépôt (depuis un autre appareil), il ne renaît pas.
const CREER = `INSERT INTO progressions (compte, repere, faits, jour_des_reponses, reponses)
  SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM comptes WHERE numero = ?)
  ON CONFLICT (compte) DO NOTHING RETURNING version`
const ECRIRE = `UPDATE progressions SET faits = ?, jour_des_reponses = ?, reponses = ?, version = version + 1
  WHERE compte = ? AND version = ? RETURNING version`
/** Le ménage du matin : les réponses des jours passés. Les faits restent. */
export const EFFACER_LES_REPONSES_PASSEES =
  'UPDATE progressions SET jour_des_reponses = NULL, reponses = NULL WHERE jour_des_reponses < ?'

/**
 * Relit une Progression reçue ou gardée, et n'en retient que le possible : des jours entre le premier Duel du jour et
 * aujourd'hui (un appareil mal réglé peut se croire demain), et les réponses d'aujourd'hui seulement.
 */
function relire(brut: unknown, aujourdhui: string): Progression {
  const progression = lireProgression(brut)
  const possible = (jour: string) => jour >= PREMIER_JOUR && jour <= aujourdhui
  return {
    ...progression,
    partiesDuJour: progression.partiesDuJour
      .filter((p) => possible(p.jour))
      .map((p) => (p.jour === aujourdhui ? p : sansReponses(p))),
    joursProteges: progression.joursProteges.filter(possible),
  }
}

/** La ligne de la base, remise en Progression : les réponses, rangées à part, retrouvent leur Partie. */
function depuisLaLigne(ligne: Ligne, aujourdhui: string): Progression {
  const faits = enObjet(ligne.faits)
  const reponses = enObjet(ligne.reponses)
  const parties = Array.isArray(faits?.partiesDuJour) ? (faits.partiesDuJour as Record<string, unknown>[]) : []
  return relire(
    { ...faits, partiesDuJour: parties.map((p) => (reponses && p?.jour === ligne.jour_des_reponses ? { ...p, reponses } : p)) },
    aujourdhui,
  )
}

/** Une Progression, prête à écrire : les faits d'un côté, les réponses du jour et leur jour de l'autre. */
function enColonnes(progression: Progression): [faits: string, jour: string | null, reponses: string | null] {
  const faits = JSON.stringify({ ...progression, partiesDuJour: progression.partiesDuJour.map(sansReponses) })
  const avecReponses = progression.partiesDuJour.find((p) => p.reponses)
  return [faits, avecReponses?.jour ?? null, avecReponses ? JSON.stringify(avecReponses.reponses) : null]
}

function enObjet(texte: string | null): Record<string, unknown> | null {
  try {
    const lu: unknown = JSON.parse(texte ?? 'null')
    return typeof lu === 'object' && lu !== null ? (lu as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** 16 octets de vrai hasard, en hexadécimal. */
const tirerUnRepere = () => [...crypto.getRandomValues(new Uint8Array(16))].map((o) => o.toString(16).padStart(2, '0')).join('')

/**
 * Dépose la Progression d'un appareil sur le Compte, et rend la Progression réunie.
 *
 * `repere` : le Compte auquel appartient la Progression de l'appareil, ou null si elle n'appartient encore à aucun
 * (première Connexion : elle rejoint alors celui-ci). Si c'est un autre Compte, rien n'est lu ni écrit :
 * « autre-compte », et c'est au joueur de décider.
 *
 * Deux appareils en même temps : chacun lit la ligne et sa version, fusionne, puis n'écrit que si la version n'a pas
 * bougé. Le second arrivé n'écrit donc rien par-dessus le premier : il relit, refusionne et recommence. Rend null si
 * cela n'aboutit pas (l'appareil garde tout et réessaiera).
 */
export async function deposer(
  base: BaseD1,
  compte: number,
  depot: { progression: unknown; repere: string | null },
  aujourdhui: string,
): Promise<Depot | 'autre-compte' | null> {
  const recue = relire(depot.progression, aujourdhui)
  for (let essai = 0; essai < ESSAIS; essai++) {
    const { results } = await base.prepare(LIRE).bind(compte).all<Ligne>()
    const [ligne] = results
    if (depot.repere !== null && depot.repere !== ligne?.repere) return 'autre-compte'

    if (!ligne) {
      // La première fusion : le Compte est vide, il reçoit la Progression de l'appareil, puis le Joker offert.
      const { progression, joker } = offrirLeJoker(recue)
      const repere = tirerUnRepere()
      const creation = await base.prepare(CREER).bind(compte, repere, ...enColonnes(progression), compte).all()
      if (creation.results.length > 0) return { repere, progression, joker }
      // Personne n'a créé la ligne : le Compte n'existe plus (supprimé à l'instant). Rien à écrire, ni à rendre.
      if ((await base.prepare(LIRE).bind(compte).all()).results.length === 0) return null
      continue // un autre appareil vient de créer la ligne (et de recevoir le Joker) : on fusionne avec elle
    }

    const gardee = depuisLaLigne(ligne, aujourdhui)
    const progression = fusionnerProgressions(gardee, recue)
    const colonnes = enColonnes(progression)
    const rendu: Depot = { repere: ligne.repere, progression, joker: null }
    // Rien de nouveau (le cas le plus courant : le jeu s'ouvre) : pas d'écriture.
    if (colonnes.join('\n') === [ligne.faits, ligne.jour_des_reponses, ligne.reponses].join('\n')) return rendu
    const ecriture = await base.prepare(ECRIRE).bind(...colonnes, compte, ligne.version).all()
    if (ecriture.results.length > 0) return rendu
  }
  console.error("Compte : trop de dépôts en même temps, la Progression n'est pas enregistrée.")
  return null
}
