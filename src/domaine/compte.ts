/**
 * Les règles du Compte facultatif (ADR 0009, issue 163, lot 2), partagées par le jeu et le serveur : ce qu'est une
 * adresse e-mail acceptable, un Code de connexion bien formé, et les limites qui protègent les joueurs.
 *
 * Elles ne sont pas dans REGLES (regles.ts) : elles ne touchent pas au tirage des Duels, et les y ranger changerait
 * l'empreinte du tirage pour rien (il faudrait recalibrer).
 *
 * Pourquoi ces chiffres (cours apprentissage/comptes, leçon 2 « Attaques et parades ») :
 * - 6 chiffres, 10 minutes, 5 essais : les repères du NIST (SP 800-63B). Un tricheur a 5 chances sur un million
 *   par Code ;
 * - 5 Codes par jour et par boîte mail : sans cette limite, chaque nouveau Code rouvrirait 5 chances. Avec elle, il
 *   lui faudrait un an pour atteindre une chance sur cent, et la victime verrait arriver des Codes non demandés ;
 * - 250 envois par jour pour tout le jeu, aperçus compris : si un robot passait Turnstile, il ne pourrait ni inonder
 *   des boîtes e-mail, ni coûter plus de 2 € HT par mois (Scaleway offre 300 e-mails par mois, puis facture 0,25 € HT
 *   les 1 000).
 */

export const COMPTE = {
  /** Le nombre de chiffres d'un Code de connexion. */
  chiffresDuCode: 6,
  /** La durée de vie d'un Code, en minutes. */
  minutesDuCode: 10,
  /** Les essais permis pour un Code ; au-delà, il faut en demander un autre. */
  essaisParCode: 5,
  /** Les Codes envoyés au plus à une même boîte mail (boiteDe), par jour (heure de Paris). */
  codesParJourEtParAdresse: 5,
  /** Les e-mails de Code envoyés au plus par jour, pour tout le jeu (heure de Paris). */
  envoisParJour: 250,
  /** Les seuils où Fabien reçoit une alerte, une fois chacun par jour. */
  seuilsDAlerte: [200, 250],
  /** La Connexion dure un an glissant : chaque visite repousse l'échéance d'autant. */
  joursDeConnexion: 365,
  /** Un Compte sans visite depuis 2 ans est supprimé (ADR 0009) : 730 jours, avec ou sans 29 février. */
  joursAvantSuppression: 730,
  /** L'avis « ton compte sera supprimé » part un mois avant, et la suppression attend au moins ce mois après lui. */
  joursDAvis: 30,
  /**
   * Les avis d'inactivité envoyés au plus chaque matin. Ils ne comptent pas dans les 250 Codes du jour (personne ne
   * les demande), mais Scaleway les facture : au-delà, ils partent les matins suivants, et la suppression attend.
   */
  avisParMatin: 100,
  /**
   * La série (en jours) à partir de laquelle la fin du Duel du jour invite à créer un Compte, une seule fois : assez
   * pour que le joueur tienne à sa série, assez tôt pour qu'il ne la perde pas en changeant d'appareil.
   */
  serieDInvitation: 3,
} as const

/** Une adresse e-mail fait au plus 254 caractères (RFC 5321) : au-delà, ce n'en est pas une. */
const LONGUEUR_MAX = 254

/**
 * L'adresse mise au propre : en minuscules, sans aucun espace. « Fabien.Lesage@Exemple.fr » et
 * « fabien.lesage@exemple.fr  » désignent le même Compte, et comptent ensemble dans la limite de 5 Codes par jour.
 */
export const normaliserAdresse = (brute: string): string => brute.replace(/\s+/g, '').toLowerCase()

/**
 * La boîte mail derrière une adresse (déjà normalisée) : l'adresse sans ce qui suit un « + ». Chez Gmail, Proton ou
 * Outlook, « lea+jeux@exemple.fr » arrive dans la boîte de « lea@exemple.fr ». La limite de 5 Codes par jour se compte
 * par boîte (décidé avec Fabien, ADR 0009) ; le Compte, lui, garde l'adresse exacte, et le Code part à celle-ci.
 */
export const boiteDe = (adresse: string): string => adresse.replace(/^([^+@]+)\+[^@]*@/, '$1@')

/**
 * Vrai si l'adresse (déjà normalisée) a la forme d'une adresse e-mail : quelque chose, une arobase, un nom de
 * domaine avec un point. On ne cherche pas plus loin : seule la boîte qui reçoit le Code prouve qu'elle existe.
 */
export const estUneAdresse = (adresse: unknown): adresse is string =>
  typeof adresse === 'string' && adresse.length <= LONGUEUR_MAX && /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(adresse)

/** Le Code tapé par le joueur, sans les espaces qu'il a pu y mettre (« 123 456 »), ou null s'il n'a pas 6 chiffres. */
export function lireCode(brut: unknown): string | null {
  if (typeof brut !== 'string') return null
  const code = brut.replace(/\s+/g, '')
  return new RegExp(`^\\d{${COMPTE.chiffresDuCode}}$`).test(code) ? code : null
}

/** Ce que le jeu affiche quand le plafond du jour est atteint (ADR 0009). */
export const PHRASE_DU_PLAFOND = "Trop de demandes aujourd'hui, réessaie demain ; tu peux continuer à jouer sans compte."
