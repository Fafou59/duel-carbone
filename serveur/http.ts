/**
 * Lire une requête du jeu et lui répondre : ce que partagent les quatre parties du serveur (api.ts, seance-api.ts,
 * rappel.ts, compte.ts). Une correction faite ici vaut pour toutes. Ce qui diffère de l'une à l'autre (la taille
 * maximale d'un envoi, par exemple) est un paramètre.
 */

/** Une réponse en JSON, jamais gardée en copie (elle peut changer à chaque requête). `cookie` : à poser ou à effacer. */
export function json(statut: number, corps: unknown, cookie?: string): Response {
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  if (cookie) headers.set('Set-Cookie', cookie)
  return new Response(JSON.stringify(corps), { status: statut, headers })
}

/** Une réponse d'erreur : son code HTTP et une phrase, que le jeu n'affiche jamais. */
export const erreur = (statut: number, message: string, cookie?: string) => json(statut, { erreur: message }, cookie)

/**
 * Vrai si la requête annonce du JSON. Un formulaire d'un autre site ne peut envoyer que du texte brut : exiger du JSON
 * l'empêche d'écrire à la place d'un joueur (et le navigateur interdit à un autre site de lire nos réponses).
 */
export const annonceDuJson = (requete: Request) => requete.headers.get('Content-Type')?.startsWith('application/json') ?? false

/** Ce qui ne va pas dans un envoi : la phrase de la réponse d'erreur. */
export type EnvoiRefuse = 'envoi trop long' | 'JSON illisible'

type ReglagesDeLecture = {
  /** Au-delà (en caractères), ce n'est pas le jeu qui écrit. */
  tailleMax: number
  /** Refuser d'après la taille annoncée (Content-Length), sans lire un envoi démesuré (le Compte). */
  verifierLaTailleAnnoncee?: boolean
  /** Lire un JSON qui n'est pas un objet (un nombre, null…) comme un objet vide, au lieu de le refuser (api.ts). */
  videSiPasUnObjet?: boolean
}

/** Le corps JSON d'un envoi du jeu, ou ce qui ne va pas (trop long, illisible). */
export async function lireJson(
  requete: Request,
  { tailleMax, verifierLaTailleAnnoncee = false, videSiPasUnObjet = false }: ReglagesDeLecture,
): Promise<Record<string, unknown> | EnvoiRefuse> {
  // Un caractère fait au plus 4 octets. La vraie taille est vérifiée ensuite : l'annonce peut manquer ou mentir.
  if (verifierLaTailleAnnoncee && Number(requete.headers.get('Content-Length') ?? 0) > tailleMax * 4) return 'envoi trop long'
  const texte = await requete.text()
  if (texte.length > tailleMax) return 'envoi trop long'
  try {
    const brut: unknown = JSON.parse(texte)
    if (typeof brut === 'object' && brut !== null) return brut as Record<string, unknown>
    return videSiPasUnObjet ? {} : 'JSON illisible'
  } catch {
    return 'JSON illisible'
  }
}

/** La même lecture pour qui répond d'une seule phrase, « JSON illisible ou trop long » (rappel.ts, compte.ts) : null si l'envoi est refusé. */
export async function lireJsonOuNull(requete: Request, reglages: ReglagesDeLecture): Promise<Record<string, unknown> | null> {
  const corps = await lireJson(requete, reglages)
  return typeof corps === 'string' ? null : corps
}
