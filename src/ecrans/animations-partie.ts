/**
 * Les animations d'une Partie (Duel du jour, Partie libre ; la Survie partage l'écran Duel) : leurs durées, réunies
 * ici pour se régler d'un seul endroit. Choisies sur prototype en décembre 2026 (branche prototype/animations-partie,
 * variante D). Leur dessin : EcranDuel.css, EcranPartie.css, EcranFin.css, AnnonceThematique.css, Recapitulatif.css.
 * Rien ne bouge si l'appareil demande de réduire les animations.
 */

/**
 * À la révélation, les deux empreintes et le ×N apparaissent dès le choix ; le bon Geste s'allume ce temps-là après
 * (son contour, son étiquette, l'éclat de confettis, puis le verdict et le score de l'en-tête). Même valeur que
 * --allumage dans EcranDuel.css. Réduit de 450 à 200 ms le 01/01/2027 : la réponse paraissait en retard sur le ×N.
 */
export const ALLUMAGE_MS = 200

/** Le ×N défile de ×1 à sa valeur, dès le choix. */
export const DEFILEMENT_DU_RAPPORT_MS = 900

/**
 * La page descend vers l'explication ce temps-là après le choix : le temps de voir la révélation se jouer. Sans
 * animation, il n'y a que les chiffres à lire : DELAI_DEFILEMENT_MS (EcranDuel.tsx), comme sur le téléphone d'une Séance.
 */
export const DELAI_DEFILEMENT_ANIME_MS = 2000

/** À la fin, le score monte de 0 à sa valeur, après ce temps-là… */
export const DEPART_DU_SCORE_MS = 300
/** … en ce temps-là ; le reste de l'écran arrive ensuite (--fin-suite dans EcranFin.css : leur somme). */
export const MONTEE_DU_SCORE_MS = 900
/** Des confettis à la fin à partir de ce score, ou pour un nouveau record. */
export const SCORE_FETE = 7

/** « Dernier duel » passe devant l'écran ce temps-là, en arrivant au 10e Duel. */
export const DERNIER_DUEL_MS = 1500

/** « 🔥 3 d'affilée ! » apparaît à partir de ce nombre de bonnes réponses de suite. */
export const AFFILEE_MINIMUM = 3
