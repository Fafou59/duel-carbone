/**
 * Le jour du Duel Carbone du jour : il change à minuit, heure de Paris, pour tout le monde.
 * Un jour s'écrit « AAAA-MM-JJ » : simple à comparer, à enregistrer et à lire.
 */
import { REGLES } from './regles.ts'

/**
 * Le Duel Carbone du jour n° 1 : le jour du lancement public (#19), le samedi 14 novembre 2026.
 * Les jours de test d'avant gardent leur Partie dans le calendrier, et s'affichent « n° 1 » (jamais 0 ni moins).
 */
export const PREMIER_JOUR = '2026-11-14'

const formatDeParis = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Le jour qu'il est à Paris à cet instant, quel que soit le fuseau horaire de l'appareil (format AAAA-MM-JJ). */
export const jourDeParis = (instant: Date): string => formatDeParis.format(instant)

const UN_JOUR_MS = 86_400_000
const enUTC = (jour: string) => Date.parse(`${jour}T00:00:00Z`)

/** Le jour qui vient n jours après (ou avant, si n est négatif). */
export const decalerJour = (jour: string, n: number): string =>
  new Date(enUTC(jour) + n * UN_JOUR_MS).toISOString().slice(0, 10)

/** Le nombre de jours de `debut` à `fin` (négatif si `fin` est avant). */
export const joursEntre = (debut: string, fin: string): number => Math.round((enUTC(fin) - enUTC(debut)) / UN_JOUR_MS)

/** Le numéro du Duel Carbone du jour : 1 le premier jour, puis un de plus chaque jour. */
export const numeroDuJour = (jour: string): number => Math.max(1, joursEntre(PREMIER_JOUR, jour) + 1)

const heureDeParis = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Paris',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

const UNE_HEURE_MS = 3_600_000

/** L'instant où ce jour commence à Paris : minuit, soit 22 h (été) ou 23 h (hiver) la veille en temps universel. */
function debutDuJourAParis(jour: string): number {
  const enEte = enUTC(jour) - 2 * UNE_HEURE_MS
  return jourDeParis(new Date(enEte)) === jour ? enEte : enUTC(jour) - UNE_HEURE_MS
}

/**
 * Les secondes qui restent avant minuit à Paris, c'est-à-dire avant le prochain Duel du jour. Comptées jusqu'au vrai
 * début du lendemain, et non jusqu'à « 24 h » : les jours de changement d'heure durent 25 h ou 23 h (issue 223).
 */
export const secondesAvantMinuitAParis = (instant: Date): number =>
  Math.ceil((debutDuJourAParis(decalerJour(jourDeParis(instant), 1)) - instant.getTime()) / 1000)

/** L'heure qu'il est à Paris à cet instant (de 0 à 23), été comme hiver : 7 pour le Rappel du matin. */
export const heureAParis = (instant: Date): number => Number(heureDeParis.format(instant).slice(0, 2))

/**
 * Peut-on encore finir le Duel du jour `jour` à cet instant (issue 223) ? Oui le jour même, puis le lendemain jusqu'à
 * 1 h du matin, heure de Paris, pour un joueur qui l'avait commencé avant minuit : il compte alors pour son jour à lui
 * (Série et Rang du jour). Le serveur suit la même règle (serveur/api.ts).
 */
export function peutSeFinir(jour: string, instant: Date): boolean {
  const aujourdhui = jourDeParis(instant)
  return jour === aujourdhui || (jour === decalerJour(aujourdhui, -1) && heureAParis(instant) < REGLES.apresMinuit.heureLimite)
}

/** Une durée en secondes, lisible : « 3 h 05 min 09 s ». */
export function formaterDuree(secondes: number): string {
  const deux = (n: number) => String(n).padStart(2, '0')
  return `${Math.floor(secondes / 3600)} h ${deux(Math.floor((secondes % 3600) / 60))} min ${deux(secondes % 60)} s`
}
