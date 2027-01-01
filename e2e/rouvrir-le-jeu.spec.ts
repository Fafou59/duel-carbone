import type { Page } from '@playwright/test'
import { expect, test } from './essai.ts'
import { jouerUnDuel, verifierAccessibilite } from './outils.ts'

/**
 * Quand la Partie compte-t-elle, et où revient un joueur qui rouvre le jeu ? (issue 223) Dans un vrai navigateur : la
 * page se recharge vraiment, l'historique est le vrai, et l'horloge est réglée autour de minuit, heure de Paris.
 */

const lancerLeDuelDuJour = async (page: Page, numero: number) => {
  const jouer = page.getByRole('button', { name: `Jouer le Duel du jour n° ${numero}` })
  await expect(jouer).toBeEnabled()
  await jouer.click()
}
/** Joue les Duels de `de` à `a` compris, et s'arrête sur le verdict du dernier. */
const jouerDuels = async (page: Page, de: number, a: number) => {
  for (let n = de; n <= a; n++) {
    await jouerUnDuel(page, n, '1')
    if (n < a) await page.keyboard.press('Enter')
  }
}

test.describe('Rouvrir le jeu', () => {
  test.beforeEach(({ page }) => page.route('**/api/**', (route) => route.fulfill({ status: 503, json: { erreur: 'absent' } })))

  test('un Duel du jour commencé à 23 h 50 se finit à 0 h 20, et compte pour la veille', async ({ page }) => {
    await page.clock.setFixedTime('2026-11-20T23:50:00+01:00')
    await page.goto('/')
    await lancerLeDuelDuJour(page, 7)
    await jouerDuels(page, 1, 4)

    await page.clock.setFixedTime('2026-11-21T00:20:00+01:00')
    await page.reload()
    await expect(page.locator('.partie__position')).toHaveText(/5\/10/)
    await verifierAccessibilite(page, 'Duel du jour rouvert après minuit')
    await jouerDuels(page, 5, 10)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 2, name: 'Duel du jour n° 7' })).toBeVisible()
    await expect(page.locator('.fin__complement').getByText("Série : 1 jour d'affilée")).toBeVisible()
    await expect(page.getByText('Prochain Duel du jour dans')).toHaveCount(0)

    // De retour à l'accueil : le nouveau Duel du jour, et la Série de la veille.
    await page.reload()
    await expect(page.getByRole('button', { name: 'Jouer le Duel du jour n° 8' })).toBeVisible()
    await expect(page.getByText(/Série de 1 jour\./)).toBeVisible()
  })

  test('rouvert après 1 h, le Duel du jour de la veille est perdu : le jeu propose le nouveau', async ({ page }) => {
    await page.clock.setFixedTime('2026-11-20T23:50:00+01:00')
    await page.goto('/')
    await lancerLeDuelDuJour(page, 7)
    await jouerDuels(page, 1, 2)
    await page.clock.setFixedTime('2026-11-21T01:05:00+01:00')
    await page.reload()
    await expect(page.getByRole('button', { name: 'Jouer le Duel du jour n° 8' })).toBeVisible()
  })

  test("un Entraînement se rouvre au même Duel, et « Retour » ramène à l'accueil", async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: "S'entraîner" }).click()
    await jouerDuels(page, 1, 2)
    await page.reload()
    await expect(page.locator('.partie__position')).toHaveText(/3\/10/)
    await page.goBack()
    await expect(page.getByRole('button', { name: "S'entraîner" })).toBeVisible()
    // Quitté : un nouveau rechargement ouvre bien l'accueil.
    await page.reload()
    await expect(page.getByRole('button', { name: "S'entraîner" })).toBeVisible()
  })
})
