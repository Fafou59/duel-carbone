/**
 * Turnstile, la vérification anti-robots de Cloudflare, sur la seule demande de Code de connexion (ADR 0009).
 *
 * Son script n'est chargé qu'à l'ouverture du formulaire du Compte, jamais pour un joueur qui ne s'en sert pas : il
 * transmet à Cloudflare des signaux du navigateur (adresse IP comprise), dont Cloudflare se sert aussi pour améliorer
 * sa détection (cours apprentissage/comptes, leçon 2). En mode « géré », il ne montre le plus souvent qu'une case qui
 * se coche toute seule.
 *
 * Le widget remet au navigateur un jeton, valable 5 minutes et une seule fois, que le serveur fait vérifier par
 * Cloudflare (serveur/compte.ts) : c'est cette vérification qui protège, pas le widget.
 */

/** La CSP l'admet : son adresse est aussi dans public/_headers (script-src et frame-src). */
export const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

/** Le strict nécessaire de l'objet que le script ajoute à la page. */
type Turnstile = {
  render: (conteneur: HTMLElement, options: Record<string, unknown>) => string | undefined
  reset: (id: string) => void
  remove: (id: string) => void
}

declare global {
  interface Window {
    turnstile?: Turnstile
  }
}

/** Un widget affiché : de quoi le relancer (après un refus) ou le retirer (en quittant le formulaire). */
export type Widget = { recommencer: () => void; retirer: () => void }

/**
 * Affiche la vérification dans `conteneur`. `surJeton` reçoit chaque jeton, puis null quand il expire ou que la
 * vérification échoue. `surCase` dit si Turnstile attend que le joueur coche sa case (vrai), ou non (faux).
 * Rend null si le script n'a pas pu se charger (hors ligne, bloqueur…).
 */
export type Verification = (
  conteneur: HTMLElement,
  cleDeSite: string,
  surJeton: (jeton: string | null) => void,
  surCase: (aCocher: boolean) => void,
) => Promise<Widget | null>

let chargement: Promise<Turnstile | null> | null = null

/** Charge le script une seule fois par page ; null s'il n'arrive pas en 10 secondes. */
function chargerTurnstile(): Promise<Turnstile | null> {
  chargement ??= new Promise<Turnstile | null>((resoudre) => {
    if (window.turnstile) return resoudre(window.turnstile)
    const script = document.createElement('script')
    script.src = SCRIPT
    script.async = true
    const abandon = setTimeout(() => resoudre(null), 10_000)
    script.onload = () => {
      clearTimeout(abandon)
      resoudre(window.turnstile ?? null)
    }
    script.onerror = () => {
      clearTimeout(abandon)
      chargement = null // un autre essai rechargera le script
      resoudre(null)
    }
    document.head.append(script)
  })
  return chargement
}

/** La vraie vérification, celle de Cloudflare. */
export const verificationTurnstile: Verification = async (conteneur, cleDeSite, surJeton, surCase) => {
  const turnstile = await chargerTurnstile()
  if (!turnstile || !conteneur.isConnected) return null
  const id = turnstile.render(conteneur, {
    sitekey: cleDeSite,
    action: 'code-de-connexion',
    language: 'fr',
    theme: 'auto',
    callback: (jeton: string) => surJeton(jeton),
    'expired-callback': () => surJeton(null),
    'error-callback': () => surJeton(null),
    'before-interactive-callback': () => surCase(true),
    'after-interactive-callback': () => surCase(false),
  })
  if (!id) return null
  return { recommencer: () => turnstile.reset(id), retirer: () => turnstile.remove(id) }
}
