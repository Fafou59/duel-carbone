/**
 * Ce que voient les moteurs de recherche et les aperçus de lien (WhatsApp, LinkedIn, Messenger, X…).
 *
 * Ces robots ne lancent pas le JavaScript du jeu : ils lisent seulement index.html, tel qu'il est envoyé.
 * Les balises sont donc écrites à la main dans index.html ; ce fichier réunit les valeurs que le code du jeu
 * doit répéter (le titre de l'onglet), et un test (referencement.test.ts) vérifie que les deux concordent.
 */

/** L'adresse officielle (canonique) du jeu : celle que les moteurs doivent retenir, quelle que soit l'adresse visitée. */
export const ADRESSE_CANONIQUE = 'https://duelcarbone.fr/'

/**
 * Le titre de l'accueil : dans l'onglet, dans les résultats de recherche et en tête des aperçus de lien.
 * Le nom du jeu d'abord (il reste lisible dans un onglet étroit), puis ce qu'on y fait.
 */
export const TITRE_ACCUEIL = "Duel Carbone : le jeu qui compare l'empreinte carbone des gestes du quotidien"

/** Le titre de l'onglet sur la page En savoir plus. */
export const TITRE_EN_SAVOIR_PLUS = 'En savoir plus · Duel Carbone'

/** Le titre de l'onglet sur la page Mentions légales et vie privée. */
export const TITRE_MENTIONS_LEGALES = 'Mentions légales et vie privée · Duel Carbone'

/** Le titre de l'onglet de la page qui mène au Mode animation (animer ou rejoindre une Séance). */
export const TITRE_COMPTE = 'Retrouver ma progression · Duel Carbone'

/** Le titre de l'onglet sur le Carnet des Gestes (#carnet). */
export const TITRE_CARNET = 'Carnet des gestes · Duel Carbone'

export const TITRE_CHOIX_SEANCE = 'Animer ou rejoindre une séance · Duel Carbone'

/** Le titre de l'onglet du Mode animation (l'écran de l'Animateur). */
export const TITRE_MODE_ANIMATION = 'Animer une séance · Duel Carbone'

/** Le titre de l'onglet sur le téléphone d'un Participant (Mode animation). */
export const TITRE_SEANCE_PARTICIPANT = 'Séance · Duel Carbone'

/** L'image des aperçus de lien (npm run image-partage), aux dimensions conseillées par Facebook et LinkedIn. */
export const IMAGE_PARTAGE = { fichier: 'apercu-partage.png', largeur: 1200, hauteur: 630 } as const
