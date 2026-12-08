import { expect, test, type Page } from '@playwright/test'
import { focus, tabulerJusqua, verifierAccessibilite } from './outils.ts'

/**
 * « Retrouver ma progression » (le Compte facultatif, ADR 0009, issue 163, lot 2), dans un vrai navigateur, au
 * clavier, et passé à axe-core en clair et en sombre.
 *
 * Le site est servi par Vite, sans le Worker : un faux serveur (page.route) joue le rôle de /api/compte, et un faux
 * Turnstile remplace le script de Cloudflare (le même que la clé de site d'essai, qui donne toujours un jeton). Le
 * vrai serveur se teste à part (serveur/compte.test.ts), et sur l'aperçu de la branche avec un vrai e-mail.
 */

/** Un faux Turnstile : la même interface que celui de Cloudflare, qui donne aussitôt un jeton factice. */
const FAUX_TURNSTILE = `window.turnstile = {
  render(conteneur, options) {
    conteneur.textContent = 'Vérification réussie'
    setTimeout(() => options.callback('XXXX.DUMMY.TOKEN.XXXX'), 50)
    return 'widget-1'
  },
  reset() {},
  remove() {},
}`

type FauxServeur = { demandes: Record<string, unknown>[]; codes: Record<string, unknown>[] }

/** Le faux serveur du Compte : non connecté au départ ; le Code « 123456 » est le bon. */
async function fauxServeur(page: Page, { ouvert = true } = {}): Promise<FauxServeur> {
  const suivi: FauxServeur = { demandes: [], codes: [] }
  let connecte = false
  await page.route('https://challenges.cloudflare.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: FAUX_TURNSTILE }))
  await page.route('**/api/compte**', async (route) => {
    const requete = route.request()
    const chemin = new URL(requete.url()).pathname
    if (!ouvert) return route.fulfill({ status: 404, json: { erreur: 'adresse inconnue' } })
    if (chemin === '/api/compte') {
      return route.fulfill({ json: connecte ? { connecte, adresse: 'joueur@exemple.fr', cleDeSite: '1x00000000000000000000AA' } : { connecte, cleDeSite: '1x00000000000000000000AA' } })
    }
    const corps = requete.postDataJSON() as Record<string, unknown>
    if (chemin === '/api/compte/code') {
      suivi.demandes.push(corps)
      return route.fulfill({ json: { envoye: true } })
    }
    if (chemin === '/api/compte/connexion') {
      suivi.codes.push(corps)
      if (corps.code !== '123456') return route.fulfill({ status: 401, json: { erreur: 'code refusé' } })
      connecte = true
      return route.fulfill({ json: { connecte: true, nouveau: true, adresse: corps.adresse } })
    }
    if (chemin === '/api/compte/autres-appareils') return route.fulfill({ json: { autres: 1 } })
    if (chemin === '/api/compte/deconnexion') {
      connecte = false
      return route.fulfill({ json: { connecte: false } })
    }
    return route.fulfill({ status: 404, json: { erreur: 'adresse inconnue' } })
  })
  return suivi
}

test('Compte fermé (la production pour l’instant) : aucune entrée sur l’accueil, et Turnstile jamais chargé', async ({ page }) => {
  await fauxServeur(page, { ouvert: false })
  const scripts: string[] = []
  page.on('request', (r) => scripts.push(r.url()))
  await page.goto('/')
  await expect(page.getByRole('button', { name: /^Jouer le Duel du jour n° \d+$/ })).toBeEnabled()
  await page.waitForLoadState('networkidle')
  await expect(page.getByRole('link', { name: 'Retrouver ma progression' })).toHaveCount(0)
  expect(scripts.filter((u) => u.includes('challenges.cloudflare.com'))).toEqual([])
})

for (const theme of ['light', 'dark'] as const) {
  test(`se connecter au clavier : l’adresse, puis le Code (mode ${theme === 'light' ? 'clair' : 'sombre'})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    const serveur = await fauxServeur(page)
    const turnstile: string[] = []
    page.on('request', (r) => r.url().includes('challenges.cloudflare.com') && turnstile.push(r.url()))
    await page.goto('/')
    await expect(page.getByRole('link', { name: 'Retrouver ma progression' })).toBeVisible()
    // L'accueil seul ne charge pas Turnstile : seulement le formulaire.
    expect(turnstile).toEqual([])

    await tabulerJusqua(page, /^Retrouver ma progression$/)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Retrouver ma progression' })).toBeFocused()
    await expect(page).toHaveTitle('Retrouver ma progression · Duel Carbone')
    await expect(page.getByText('Vérification réussie')).toBeVisible()
    expect(turnstile).toHaveLength(1)
    await expect(page.getByRole('link', { name: 'Mentions légales' }).first()).toBeVisible()
    await expect(page.getByText('Tu as moins de 15 ans ? Parles-en d’abord à un parent.')).toBeVisible()
    await verifierAccessibilite(page, 'Retrouver ma progression : l’adresse')

    await page.keyboard.press('Tab') // du titre au champ de l'adresse
    await expect(focus(page)).toHaveAttribute('type', 'email')
    await page.keyboard.type('Joueur@Exemple.fr')
    await page.keyboard.press('Enter')
    const champDuCode = page.getByLabel('Le code reçu par e-mail')
    await expect(champDuCode).toBeFocused()
    await expect(page.getByText(/un code vient d’y partir/)).toContainText('joueur@exemple.fr')
    expect(serveur.demandes).toEqual([{ adresse: 'joueur@exemple.fr', jeton: 'XXXX.DUMMY.TOKEN.XXXX' }])
    await verifierAccessibilite(page, 'Retrouver ma progression : le Code')

    // Un Code faux, puis le bon.
    await page.keyboard.type('000000')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('alert')).toContainText('Ce code n’est pas le bon, ou il a expiré.')
    await champDuCode.fill('')
    await champDuCode.focus()
    await page.keyboard.type('123 456')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Mon compte' })).toBeFocused()
    await expect(page.getByText('C’est fait : ton compte est créé.')).toBeVisible()
    await verifierAccessibilite(page, 'Mon compte')

    await tabulerJusqua(page, /^Déconnecter mes autres appareils$/)
    await page.keyboard.press('Enter')
    await expect(page.getByText('C’est fait : 1 autre appareil déconnecté.')).toBeVisible()
    await tabulerJusqua(page, /^← Retour au jeu$/)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('link', { name: 'Mon compte' })).toBeVisible()

    // Se déconnecter : l'entrée redevient « Retrouver ma progression ».
    await page.getByRole('link', { name: 'Mon compte' }).focus()
    await page.keyboard.press('Enter')
    // La page redemande l'état au serveur avant d'afficher ses boutons.
    await expect(page.getByRole('button', { name: 'Me déconnecter' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Mon compte' })).toBeFocused()
    await tabulerJusqua(page, /^Me déconnecter$/)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Retrouver ma progression' })).toBeFocused()
  })
}

test.describe('zoom à 200 %', () => {
  test.use({ viewport: { width: 320, height: 640 } })
  test('le formulaire tient sans défiler sur le côté', async ({ page }) => {
    await fauxServeur(page)
    await page.goto('/#compte')
    await expect(page.getByLabel('Ton adresse e-mail')).toBeVisible()
    const largeur = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(largeur).toBeLessThanOrEqual(320)
    await verifierAccessibilite(page, 'Retrouver ma progression, à 320 px')
  })
})
