/**
 * Les refus du Compte que le jeu doit distinguer, entre le serveur (serveur/compte.ts) et le navigateur
 * (src/navigateur/compte.ts).
 *
 * D'ordinaire, le code HTTP suffit (429 : plafond, 409 : adresse prise…). Mais au changement d'adresse, 401 veut dire
 * deux choses : le Code est refusé, ou l'appareil n'est plus connecté. La réponse porte alors un `motif`, un mot stable
 * que le jeu lit à la place de la phrase : reformuler la phrase ne change plus rien pour le joueur.
 */
export type MotifDeRefus = 'code-refuse' | 'non-connecte'

/**
 * Les phrases, toujours envoyées à côté du motif : les versions du jeu encore en cache sur des appareils ne lisent
 * qu'elles. Ne pas reformuler « code refusé » tant que ces versions peuvent servir.
 */
const PHRASES: Record<MotifDeRefus, string> = {
  'code-refuse': 'code refusé',
  'non-connecte': 'non connecté',
}

/** Le corps d'une réponse de refus : la phrase, et le motif que lit le jeu. */
export const corpsDuRefus = (motif: MotifDeRefus) => ({ erreur: PHRASES[motif], motif })

/** Le motif d'un refus reçu du serveur. Sans motif (un serveur d'avant), l'ancienne phrase fait encore foi. */
export function lireMotif({ motif, erreur }: Record<string, unknown>): MotifDeRefus {
  if (motif === 'code-refuse' || motif === 'non-connecte') return motif
  return erreur === 'code refusé' ? 'code-refuse' : 'non-connecte'
}
