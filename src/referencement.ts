/**
 * Ce que voient les moteurs de recherche et les aperçus de lien (WhatsApp, LinkedIn, Messenger, X…).
 *
 * Ces robots ne lancent pas le JavaScript du jeu : ils lisent seulement le fichier HTML, tel qu'il est envoyé.
 * - L'accueil : ses balises sont écrites à la main dans index.html ; ce fichier réunit les valeurs que le code du jeu
 *   doit répéter (le titre de l'onglet), et un test (referencement.test.ts) vérifie que les deux concordent.
 * - Les pages fixes (En savoir plus, Mentions légales, les Pages de présentation pour la classe et pour les groupes,
 *   la page « introuvable ») : leur fichier HTML est fabriqué au
 *   build, texte compris (src/pages-fixes), avec les titres, descriptions et adresses de PAGES_FIXES ci-dessous.
 */
import { CHEMINS } from './chemins.ts'


/** L'adresse officielle (canonique) du jeu : celle que les moteurs doivent retenir, quelle que soit l'adresse visitée. */
export const ADRESSE_CANONIQUE = 'https://duelcarbone.fr/'

/**
 * Le titre de l'accueil : dans l'onglet, dans les résultats de recherche et en tête des aperçus de lien.
 * Le nom du jeu d'abord (il reste lisible dans un onglet étroit), puis ce qu'on y fait.
 */
export const TITRE_ACCUEIL = "Duel Carbone : le jeu en ligne sur l'empreinte carbone du quotidien"

/**
 * Les titres de l'onglet une fois dans le jeu. Un lecteur d'écran lit ce titre chaque fois que le clavier repart du haut
 * de la page : celui de l'accueil, écrit pour Google, serait répété sans rien dire de l'écran affiché (#236).
 */
export const TITRE_RETOUR_A_L_ACCUEIL = 'Accueil · Duel Carbone'
export const TITRES_DES_PARTIES = {
  jour: 'Duel du jour · Duel Carbone',
  libre: 'Entraînement · Duel Carbone',
  survie: 'Survie · Duel Carbone',
} as const

/** Le titre de l'onglet sur la page En savoir plus. */
export const TITRE_EN_SAVOIR_PLUS = 'En savoir plus · Duel Carbone'

/** Le titre de l'onglet sur la page Mentions légales et vie privée. */
export const TITRE_MENTIONS_LEGALES = 'Mentions légales et vie privée · Duel Carbone'

/**
 * Le titre de la Page de présentation pour la classe (/classe) : ce qu'on y trouve d'abord, le nom du jeu ensuite.
 * 60 caractères au plus, au-delà Google le coupe.
 */
export const TITRE_CLASSE = "Un jeu sur l'empreinte carbone pour la classe · Duel Carbone"

/** Le titre de la Page de présentation pour les groupes d'adultes (/groupe), construit comme celui de la classe. */
export const TITRE_GROUPE = "Un jeu sur l'empreinte carbone pour un groupe · Duel Carbone"

/** Le titre de l'onglet de la page du Compte. */
export const TITRE_COMPTE = 'Retrouver ma progression · Duel Carbone'

/** Le titre de l'onglet sur le Carnet des Gestes (#carnet). */
export const TITRE_CARNET = 'Carnet des gestes · Duel Carbone'

/** Le titre de l'onglet de la page « introuvable » (une adresse que le jeu ne connaît pas). */
export const TITRE_INTROUVABLE = 'Page introuvable · Duel Carbone'

/** Le titre de l'onglet de la page qui mène au Mode animation (animer ou rejoindre une Séance). */
export const TITRE_CHOIX_SEANCE = 'Animer ou rejoindre une séance · Duel Carbone'

/** Le titre de l'onglet du Mode animation (l'écran de l'Animateur). */
export const TITRE_MODE_ANIMATION = 'Animer une séance · Duel Carbone'

/** Le titre de l'onglet sur le téléphone d'un Participant (Mode animation). */
export const TITRE_SEANCE_PARTICIPANT = 'Séance · Duel Carbone'

/** L'image des aperçus de lien (npm run image-partage), aux dimensions conseillées par Facebook et LinkedIn. */
export const IMAGE_PARTAGE = { fichier: 'apercu-partage.png', largeur: 1200, hauteur: 630 } as const

/** Une page fixe : un fichier HTML fabriqué au build (src/pages-fixes), à partir de index.html et d'un écran du jeu. */
export type PageFixe = {
  /** L'écran du jeu qu'elle contient. */
  page: 'enSavoirPlus' | 'mentionsLegales' | 'classe' | 'groupe' | 'introuvable'
  /** Le fichier écrit dans dist/. Cloudflare sert « en-savoir-plus.html » à l'adresse « /en-savoir-plus ». */
  fichier: string
  /** Son adresse officielle, ou null pour la page « introuvable », qui n'en a pas. */
  adresse: string | null
  titre: string
  /** Le texte sous le titre dans les résultats de recherche : 160 caractères au plus, au-delà Google le coupe. */
  description: string
  /** false : les moteurs de recherche ne la montrent pas (balise « noindex »), et elle n'est pas dans le plan du site. */
  indexee: boolean
}

export const PAGES_FIXES: PageFixe[] = [
  {
    page: 'enSavoirPlus',
    fichier: 'en-savoir-plus.html',
    adresse: `${ADRESSE_CANONIQUE}${CHEMINS.enSavoirPlus.slice(1)}`,
    titre: TITRE_EN_SAVOIR_PLUS,
    description:
      "Les règles de Duel Carbone, d'où viennent ses chiffres (Impact CO2, de l'ADEME), comment on s'en sert, et ce que le jeu lui-même a émis.",
    indexee: true,
  },
  {
    // Décidé le 12/12/2026 : les Mentions légales restent à leur adresse, mais hors des résultats de recherche.
    page: 'mentionsLegales',
    fichier: 'mentions-legales.html',
    adresse: `${ADRESSE_CANONIQUE}${CHEMINS.mentionsLegales.slice(1)}`,
    titre: TITRE_MENTIONS_LEGALES,
    description: "Ce que Duel Carbone garde de toi, où et combien de temps, et qui édite le jeu.",
    indexee: false,
  },
  {
    // Page de présentation (13/12/2026) : comment faire jouer une classe avec le Mode animation.
    page: 'classe',
    fichier: 'classe.html',
    adresse: `${ADRESSE_CANONIQUE}${CHEMINS.classe.slice(1)}`,
    titre: TITRE_CLASSE,
    description:
      'Un jeu gratuit pour la classe, au collège ou au lycée : 10 duels projetés au tableau, la classe vote à main levée, puis débat. Sans compte ni téléphone.',
    indexee: true,
  },
  {
    // Page de présentation (13/12/2026) : comment animer un groupe d'adultes avec le Mode animation.
    page: 'groupe',
    fichier: 'groupe.html',
    adresse: `${ADRESSE_CANONIQUE}${CHEMINS.groupe.slice(1)}`,
    titre: TITRE_GROUPE,
    description:
      "Un jeu gratuit pour animer un groupe : 10 duels projetés, chacun répond sur son téléphone, puis on en discute. Jusqu'à 100 personnes, sans compte ni appli.",
    indexee: true,
  },
  {
    // Servie par Cloudflare, avec le code 404, pour toute adresse inconnue (wrangler.jsonc, « not_found_handling »).
    page: 'introuvable',
    fichier: '404.html',
    adresse: null,
    titre: TITRE_INTROUVABLE,
    description: "Cette page de Duel Carbone n'existe pas.",
    indexee: false,
  },
]
