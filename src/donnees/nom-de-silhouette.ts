import { fnv1a } from '../domaine/hachage.ts'

/**
 * Le nom du fichier de la silhouette d'un Geste (le Carnet des Gestes montre ainsi les Gestes à découvrir) : un
 * résumé de son identifiant plutôt que l'identifiant lui-même. Un curieux qui inspecte la page du Carnet ne lit donc
 * pas « creation-ia » dans l'adresse d'une image, et rien ne trahit les Gestes réservés aux Duels thématiques. Ce
 * n'est pas un secret (le code du jeu sait refaire le calcul), seulement de quoi ne pas gâcher la surprise.
 *
 * À part d'icones.ts, qui dépend de Vite : le script des icônes (scripts/icones/silhouettes.ts) s'en sert aussi.
 */
export const nomDeSilhouette = (idGeste: string): string => `${fnv1a(`silhouette:${idGeste}`)}.svg`
