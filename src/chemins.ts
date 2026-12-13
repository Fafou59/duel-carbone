/**
 * Les chemins des pages qui ont leur propre adresse (l'accueil compris). Un fichier à part, sans rien du navigateur :
 * le jeu (navigateur/adresse.ts), le build des pages fixes et les scripts Node (src/referencement.ts) s'en servent.
 */
export const CHEMINS = {
  jeu: '/',
  enSavoirPlus: '/en-savoir-plus',
  mentionsLegales: '/mentions-legales',
  /** La Page de présentation pour la classe. */
  classe: '/classe',
  /** La Page de présentation pour les groupes d'adultes. */
  groupe: '/groupe',
} as const
