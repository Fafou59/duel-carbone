/**
 * Les textes de la Survie (PRD docs/prd-survie.md, section 5), à part des écrans pour être testés.
 *
 * Les phrases de passage de Palier ont été validées mot pour mot par Fabien le 07/12/2026 (prototype de l'issue 168).
 * Le ton suit la courbe : on taquine le joueur au début, on devient de plus en plus sérieux, puis on le félicite une
 * fois le Palier 5 bouclé (il a « gagné » : chaque Duel de plus est un exploit).
 */
import { estBoss, palierDu, placeDansLePalier } from './survie.ts'

export const PHRASES_DE_PALIER: Readonly<Record<number, readonly string[]>> = {
  2: [
    "Ce n'était que l'échauffement. On joue pour de vrai ?",
    'Le premier boss ? Une mise en bouche !',
    'Trop facile ? Profites-en, ça ne va pas durer.',
    'Bravo, tu as fini le tutoriel.',
    'On enlève les petites roues ?',
  ],
  3: [
    'Ça commence à chauffer. Tu tiendras encore longtemps ?',
    'La température monte. Garde la tête froide.',
    "Jusqu'ici c'était évident. Ça va se corser.",
    'Tu transpires un peu, non ?',
    'Tu penses pouvoir passer ce nouveau palier ?',
  ],
  4: [
    'Toujours là ? Plus pour très longtemps.',
    'Encore toi ? Ici, les duels ne te feront plus de cadeaux.',
    'Ce tombeau sera votre tombeau.',
  ],
  5: [
    "Ça devient sérieux. Tu n'es pas là pour rigoler.",
    'Dernier palier, fini de jouer.',
    'Fini de rire. Chaque duel tient à un fil.',
  ],
  // Le Palier 6 et les suivants (le Palier 5 qui se répète) : le joueur a gagné, on le félicite.
  6: [
    'Respect : on a affaire à une pointure.',
    'Tu as dompté le mode Survie. Chaque duel de plus est un exploit.',
    "Chapeau bas. Jusqu'où iras-tu ?",
  ],
}

/** Les phrases du Palier qui commence (le Palier 6 vaut pour tous les suivants). */
export const phrasesDuPalier = (palier: number): readonly string[] => PHRASES_DE_PALIER[Math.min(palier, 6)] ?? []

/** « 1 duel », « 17 duels ». */
export const enDuels = (n: number): string => `${n} duel${n > 1 ? 's' : ''}`

/**
 * Le message de fin, d'après le Duel où le joueur est tombé (son numéro à partir de 0, c'est-à-dire le score) :
 * face à un Boss, sur la route d'un Boss, ou avant le premier Boss.
 */
export function messageDeFinDeSurvie(score: number): string {
  const palier = palierDu(score)
  if (estBoss(score)) return `Le boss du palier ${palier} a eu raison de toi.`
  if (palier === 1) return `Fin de course au duel ${placeDansLePalier(score) + 1}, avant le premier boss. La prochaine sera la bonne !`
  return `Fin de course au duel ${placeDansLePalier(score) + 1} du palier ${palier}, sur la route du boss.`
}

/** Le record tel qu'on le lit : « 12 Duels d'affilée », sans le Palier, pour un affichage plus léger. */
export const texteDuRecord = (record: number): string => `${enDuels(record)} d'affilée`
