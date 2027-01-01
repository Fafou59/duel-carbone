/**
 * Les en-têtes de sécurité des réponses du serveur : /api/… et /rejoindre (ticket 116).
 *
 * Cloudflare ajoute ceux de public/_headers aux fichiers du jeu, jamais à ce que fabrique un Worker : sans ce module,
 * ces réponses-là n'auraient rien. Ce que fait chaque en-tête est expliqué dans docs/en-tetes-de-securite.md.
 */

/** Les en-têtes communs au jeu et au serveur. src/en-tetes-de-securite.test.ts vérifie que public/_headers a les mêmes. */
export const ENTETES_COMMUNS = {
  'Strict-Transport-Security': 'max-age=31536000',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), midi=(), display-capture=()',
  'X-Content-Type-Options': 'nosniff',
}

/** Le serveur ne répond que du JSON ou une redirection : si on l'ouvre comme une page, elle n'a le droit de rien charger. */
const CSP_DU_SERVEUR = "default-src 'none'; frame-ancestors 'none'"

/** La même réponse, avec ses en-têtes de sécurité. */
export function avecEntetesDeSecurite(reponse: Response): Response {
  // L'ouverture d'une WebSocket (la Séance) n'est pas une page : la recopier la couperait.
  if (reponse.status === 101) return reponse
  // Une copie, car les en-têtes d'une redirection ou d'un Durable Object ne se modifient pas.
  const copie = new Response(reponse.body, reponse)
  for (const [nom, valeur] of Object.entries(ENTETES_COMMUNS)) copie.headers.set(nom, valeur)
  copie.headers.set('Content-Security-Policy', CSP_DU_SERVEUR)
  return copie
}
