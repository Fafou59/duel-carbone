/**
 * PROTOTYPE (jetable, issue 168) : les phrases de l'écran de passage de Palier, validées par Fabien le 07/12.
 * Le ton suit la courbe : on taquine le joueur au début, on devient de plus en plus sérieux, puis on le félicite une
 * fois le Palier 5 bouclé (il a « gagné » : chaque Duel de plus est un exploit).
 */
export const PHRASES_DE_PALIER: Record<number, readonly string[]> = {
  2: [
    "Ce n'était que l'échauffement. On joue pour de vrai ?",
    'Le premier Boss ? Une mise en bouche !',
    'Trop facile ? Profites-en, ça ne va pas durer.',
    'Bravo, tu as fini le tutoriel.',
    'Prêt à enlever les petites roues ?',
  ],
  3: [
    'Ça commence à chauffer. Tu tiendras encore longtemps ?',
    'La température monte. Garde la tête froide.',
    "Jusqu'ici c'était évident, ça va se corser…",
    'Tu transpires un peu, non ?',
    'Tu penses pouvoir passer ce nouveau Palier ?',
  ],
  4: [
    'Toujours là ? Plus pour très longtemps…',
    'Encore toi ? Ici, les Duels ne te feront plus de cadeaux.',
    'Ce tombeau sera votre tombeau.',
  ],
  5: [
    "Ça devient sérieux. Tu n'es pas là pour rigoler.",
    'Dernier Palier, fini de jouer.',
    'Fini de rire. Chaque Duel se joue sur un fil.',
  ],
  // Le Palier 6 et les suivants (le Palier 5 qui se répète) : le joueur a gagné, on le félicite.
  6: [
    'Respect : on a affaire à une pointure.',
    'Tu as dompté le mode Survie. Chaque Duel de plus est un exploit.',
    "Chapeau bas. Jusqu'où iras-tu ?",
  ],
}

export const phrasesDuPalier = (palier: number): readonly string[] => PHRASES_DE_PALIER[Math.min(palier, 6)] ?? []
