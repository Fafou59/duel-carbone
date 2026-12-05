/**
 * PROTOTYPE (jetable, issue 168) : les phrases de l'écran de passage de Palier, à faire valider par Fabien.
 * Le ton suit la courbe : on taquine le joueur au début, on devient de plus en plus sérieux, puis on le félicite une
 * fois le Palier 5 bouclé (il a « gagné » : chaque Duel de plus est un exploit).
 * Formulations neutres, comme le reste du jeu : ni « prêt », ni « expert » (voir messageDeScore, recapitulatif.ts).
 */
export const PHRASES_DE_PALIER: Record<number, readonly string[]> = {
  2: [
    "Ce n'était que l'échauffement. On joue pour de vrai ?",
    'Le premier Boss ? Une mise en bouche.',
    'Facile, hein ? Profites-en, ça ne va pas durer.',
    'Bravo, tu as fini le tutoriel.',
    'On enlève les petites roues ?',
  ],
  3: [
    'Ça commence à chauffer. Tu tiendras encore longtemps ?',
    'La température monte. Garde la tête froide.',
    'Fini les Duels évidents. Ça va se jouer serré.',
    'Tu transpires un peu, non ?',
    'Les écarts fondent. Tes certitudes aussi ?',
  ],
  4: [
    'Toujours là ? Plus pour très longtemps…',
    'Encore toi ? Ici, les Duels ne font plus de cadeaux.',
    "Le dernier Palier est en vue. Encore faut-il l'atteindre.",
  ],
  5: [
    "Ça devient sérieux. Tu n'es pas là pour rigoler.",
    'Dernier Palier : les Duels les plus serrés du jeu.',
    'Fini de rire. Chaque Duel se joue sur un fil.',
  ],
  // Le Palier 6 et les suivants (le Palier 5 qui se répète) : le joueur a gagné, on le félicite.
  6: [
    'Respect : on a affaire à une pointure.',
    'Tu as dompté la Survie. Chaque Duel de plus est un exploit.',
    "Chapeau bas. Jusqu'où iras-tu ?",
  ],
}

export const phrasesDuPalier = (palier: number): readonly string[] => PHRASES_DE_PALIER[Math.min(palier, 6)] ?? []
