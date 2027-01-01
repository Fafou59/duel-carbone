import { describe, expect, it } from 'vitest'
import html from '../index.html?raw'
import contenu from '../public/_headers?raw'
import { entetesPour, lireLesRegles } from '../scripts/lire-en-tetes.ts'
import { ENTETES_COMMUNS } from '../serveur/en-tetes.ts'
import { COMPTEUR, SCRIPT } from './navigateur/mesure.ts'
import { SCRIPT as SCRIPT_TURNSTILE } from './navigateur/turnstile.ts'

/**
 * Les en-têtes de sécurité de public/_headers (ticket 116, docs/en-tetes-de-securite.md) : tous là, et à jour avec ce
 * que le jeu charge. Qu'ils ne bloquent rien se vérifie dans un vrai navigateur, à chaque parcours (e2e/essai.ts).
 */
const regles = lireLesRegles(contenu)
const accueil = entetesPour(regles, '/')

/** La CSP, rangée : chaque directive et la liste de ce qu'elle admet. */
const csp = new Map(
  accueil['content-security-policy'].split(';').map((directive) => {
    const [nom, ...sources] = directive.trim().split(/\s+/)
    return [nom, sources] as const
  }),
)

describe('public/_headers : les en-têtes de sécurité (ticket 116)', () => {
  it('sont tous là, sur chaque page comme sur chaque fichier', () => {
    for (const adresse of ['/', '/en-savoir-plus', '/introuvable', '/sw.js', '/assets/index-abc.js']) {
      const entetes = entetesPour(regles, adresse)
      expect(entetes).toMatchObject(Object.fromEntries(Object.entries(ENTETES_COMMUNS).map(([nom, valeur]) => [nom.toLowerCase(), valeur])))
      expect(entetes['content-security-policy']).toBe(accueil['content-security-policy'])
      // Le mode d'essai, qui signale sans bloquer, ne doit pas rester à la place du vrai.
      expect(entetes).not.toHaveProperty('content-security-policy-report-only')
    }
  })

  it("la CSP refuse tout ce qui n'est pas cité, et n'a pas d'assouplissement général", () => {
    expect(csp.get('default-src')).toEqual(["'none'"])
    expect(accueil['content-security-policy']).not.toMatch(/unsafe-|\*|http:|data:|strict-dynamic/)
    for (const directive of ['base-uri', 'form-action', 'frame-ancestors']) expect(csp.get(directive)).toEqual(["'none'"])
  })

  it('la CSP admet les adresses que le jeu appelle vraiment, et aucun autre site', () => {
    expect(csp.get('script-src')).toEqual(expect.arrayContaining(["'self'", SCRIPT, new URL(SCRIPT_TURNSTILE).origin]))
    expect(csp.get('connect-src')).toEqual(["'self'", COMPTEUR])
    expect(csp.get('frame-src')).toEqual([new URL(SCRIPT_TURNSTILE).origin])
    const sites = new Set([...csp.values()].flat().filter((source) => source.startsWith('https:')))
    expect([...sites].sort()).toEqual([SCRIPT, COMPTEUR, new URL(SCRIPT_TURNSTILE).origin].sort())
  })

  it('un cache long pour /assets/ seulement : jamais les pages ni le service worker', () => {
    expect(entetesPour(regles, '/assets/index-abc.js')['cache-control']).toBe('public, max-age=31536000, immutable')
    for (const adresse of ['/', '/index.html', '/classe', '/sw.js', '/rappel-sw.js', '/manifest.webmanifest', '/icones/the.svg']) {
      expect(entetesPour(regles, adresse)).not.toHaveProperty('cache-control')
    }
  })
})

describe("index.html : ce qui est écrit dans la page elle-même", () => {
  const page = new DOMParser().parseFromString(html, 'text/html')
  /** L'empreinte d'un texte, telle que la CSP l'écrit. */
  const empreinte = async (texte: string) => {
    const octets = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte)))
    return `'sha256-${btoa(String.fromCharCode(...octets))}'`
  }
  const empreintesDe = (directive: string) => csp.get(directive)?.filter((source) => source.startsWith("'sha256-"))

  it('la CSP a l’empreinte de chaque script et de chaque style écrits dans la page, et aucune de trop', async () => {
    const scripts = await Promise.all([...page.querySelectorAll('script:not([src])')].map((s) => empreinte(s.textContent ?? '')))
    const styles = await Promise.all([...page.querySelectorAll('style')].map((s) => empreinte(s.textContent ?? '')))
    expect(empreintesDe('script-src'), 'script-src de public/_headers').toEqual(scripts)
    expect(empreintesDe('style-src'), 'style-src de public/_headers').toEqual(styles)
  })

  it("aucun « onclick » ni « style » en attribut : la CSP les bloque, sans rien d'affiché", () => {
    for (const element of page.querySelectorAll('*')) {
      expect(element.getAttributeNames().filter((nom) => nom === 'style' || nom.startsWith('on'))).toEqual([])
    }
  })
})
