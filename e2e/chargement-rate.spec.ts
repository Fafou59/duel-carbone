import type { Page } from '@playwright/test'
import { expect, test } from './essai.ts'
import { jouerUnDuel, tabulerJusqua, verifierAccessibilite } from './outils.ts'

/**
 * Un morceau du jeu qui ne se charge pas (issue 221), dans un vrai navigateur sur le site construit : on retire le
 * fichier d'un écran chargé à part, comme quand une nouvelle version vient de le remplacer, ou on coupe le réseau.
 */

const PAGE_RATEE = "Cette page ne s'est pas chargée"

/** Le serveur répond « introuvable » pour ces fichiers, `fois` fois (sans fin par défaut). */
const retirer = (page: Page, fichiers: string, fois?: number) =>
  page.route(fichiers, (route) => route.fulfill({ status: 404, contentType: 'text/html', body: 'introuvable' }), { times: fois })

/** Compte les chargements de la page, à partir de maintenant. */
function compterLesChargements(page: Page): () => number {
  let chargements = 0
  page.on('request', (demande) => {
    if (demande.isNavigationRequest()) chargements++
  })
  return () => chargements
}

for (const theme of ['light', 'dark'] as const) {
  test.describe(`mode ${theme === 'light' ? 'clair' : 'sombre'}`, () => {
    test.use({ colorScheme: theme })

    test("un écran dont le fichier a disparu le dit, après un seul rechargement, et laisse revenir au jeu", async ({ page }) => {
      await retirer(page, '**/assets/EcranCarnet-*.js')
      await page.goto('/')
      const chargements = compterLesChargements(page)
      await page.evaluate(() => (window.location.hash = '#carnet'))
      const message = page.getByRole('alert')
      await expect(message.getByRole('heading', { name: PAGE_RATEE })).toBeVisible()
      await expect(message).toBeFocused()
      expect(chargements()).toBe(1)
      await verifierAccessibilite(page, 'écran qui ne se charge pas')

      await tabulerJusqua(page, /Recharger la page/)
      await tabulerJusqua(page, /Retour au jeu/)
      await page.keyboard.press('Enter')
      await expect(page.getByRole('button', { name: /Jouer le Duel du jour/ })).toBeEnabled()
      // Rouvert, il ne recharge plus rien tout seul.
      await page.evaluate(() => (window.location.hash = '#carnet'))
      await expect(message).toBeVisible()
      expect(chargements()).toBe(1)
    })

    test("l'écran de l'Animateur a son message, avec l'en-tête du jeu", async ({ page }) => {
      await retirer(page, '**/assets/ModeAnimation-*.js')
      await page.goto('/#animer')
      await expect(page.getByRole('heading', { name: PAGE_RATEE })).toBeVisible()
      await verifierAccessibilite(page, "écran de l'Animateur qui ne se charge pas")
    })

    test("l'accueil dit que le Duel du jour ne s'est pas chargé", async ({ page }) => {
      await retirer(page, '**/assets/calendrier-*.js')
      await page.goto('/')
      await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible()
      await verifierAccessibilite(page, 'accueil sans calendrier')
    })
  })
}

test('après une nouvelle version, la page se recharge toute seule et l’écran demandé s’ouvre', async ({ page }) => {
  await page.goto('/')
  const chargements = compterLesChargements(page)
  // Le fichier manque à la page ouverte ; il est là pour celle qui vient d'être rechargée.
  await page.route('**/assets/EcranCarnet-*.js', (route) => (chargements() === 0 ? route.fulfill({ status: 404 }) : route.continue()))
  await page.evaluate(() => (window.location.hash = '#carnet'))
  await expect(page.getByRole('heading', { level: 2, name: 'Carnet des gestes' })).toBeVisible()
  expect(chargements()).toBe(1)
})

test("une Partie en cours n'est ni rechargée ni perdue", async ({ page }) => {
  await retirer(page, '**/assets/EcranCarnet-*.js')
  await page.goto('/')
  await page.getByRole('button', { name: "S'entraîner" }).first().click()
  await jouerUnDuel(page, 1)
  const chargements = compterLesChargements(page)
  await page.evaluate(() => (window.location.hash = '#carnet'))
  await expect(page.getByRole('alert')).toContainText("Ta partie t'attend")
  await page.getByRole('link', { name: /Retour au jeu/ }).click()
  await expect(page.getByText('Duel 1/10', { exact: true })).toBeVisible()
  await expect(page.locator('.duel__verdict')).toBeVisible()
  expect(chargements()).toBe(0)
})

test('le Duel du jour se réveille quand le réseau revient', async ({ page, context }) => {
  await page.route('**/assets/calendrier-*.js', (route) => route.abort('internetdisconnected'))
  await page.goto('/')
  const duelDuJour = page.getByRole('button', { name: /Jouer le Duel du jour/ })
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible()
  await expect(duelDuJour).toBeDisabled()

  await context.setOffline(true)
  await page.unroute('**/assets/calendrier-*.js')
  await context.setOffline(false)
  await expect(duelDuJour).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeHidden()
})

test('« Réessayer » au clavier redemande le calendrier, et le clavier passe au Duel du jour', async ({ page }) => {
  await retirer(page, '**/assets/calendrier-*.js', 1)
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible()
  await tabulerJusqua(page, /Réessayer/)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: /Jouer le Duel du jour/ })).toBeFocused()
})
