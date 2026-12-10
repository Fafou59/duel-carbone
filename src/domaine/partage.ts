import { NOMBRE_DE_DUELS } from './partie.ts'

/**
 * L'adresse publique du jeu, celle qu'on partage. On ne lit pas l'adresse de la page en cours :
 * depuis l'aperçu d'une branche ou depuis l'ordinateur du développeur, on partagerait un lien
 * qui ne mène pas à la version publique du jeu.
 * Le domaine du jeu depuis son lancement (#19) ; www.duelcarbone.fr y redirige (règle chez Cloudflare).
 */
export const ADRESSE_DU_JEU = 'https://duelcarbone.fr'

/** « J'ai fait 8/10 à Duel Carbone 🌍 Sauras-tu faire mieux ? https://… » */
export function texteDePartage(score: number, total: number): string {
  return `J'ai fait ${score}/${total} à Duel Carbone 🌍 Sauras-tu faire mieux ? ${ADRESSE_DU_JEU}`
}

/**
 * L'accroche du texte de partage du Duel du jour, toujours la même. Une accroche qui change chaque jour
 * a été envisagée (#45) : à reprendre si les joueurs en redemandent.
 */
export const ACCROCHE_DU_JOUR = "C'est l'heure du Duel Carbone ! ⚔️"

/**
 * Le texte de partage du Duel du jour, comme Wordle : l'accroche, le score, une case par Duel
 * (🟩 bonne réponse, 🟥 ratée) et le lien. Aucun nom de Geste ni marque de Duel thématique : on ne gâche
 * pas la Partie des autres.
 *
 *     C'est l'heure du Duel Carbone ! ⚔️
 *     Duel Carbone du jour n° 12 : 8/10
 *     🟩🟩🟩🟩🟥🟩🟩🟥🟩🟩
 *     https://…
 */
export function texteDePartageDuJour({
  numero,
  score,
  bonnes,
}: {
  numero: number
  score: number
  /** Bonne réponse ou non, Duel par Duel (vide si on ne le sait pas : la grille est alors omise). */
  bonnes: readonly boolean[]
}): string {
  const grille = bonnes.map((bonne) => (bonne ? '🟩' : '🟥')).join('')
  return [ACCROCHE_DU_JOUR, `Duel Carbone du jour n° ${numero} : ${score}/${NOMBRE_DE_DUELS}`, grille, ADRESSE_DU_JEU]
    .filter(Boolean)
    .join('\n')
}

/**
 * Le texte de partage d'une Survie (PRD docs/prd-survie.md, section 4) : texte seul, ni grille ni image pour
 * l'instant, et seulement le nombre de Duels d'affilée (pas le Palier, pour rester léger). Le lien porte ?ref=survie,
 * pour compter les arrivées par ce partage (la mesure efface ensuite ce ?ref).
 *
 *     J'ai survécu 17 duels d'affilée 👑
 *     Sauras-tu faire mieux ?
 *     https://duelcarbone.fr/?ref=survie
 */
export function texteDePartageDeSurvie(score: number): string {
  const duels = `${score} duel${score > 1 ? 's' : ''}`
  return [`J'ai survécu ${duels} d'affilée 👑`, 'Sauras-tu faire mieux ?', `${ADRESSE_DU_JEU}/?ref=survie`].join('\n')
}
