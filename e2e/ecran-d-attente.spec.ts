import type { Page } from '@playwright/test'
import { expect, test } from './essai.ts'
import { verifierAccessibilite } from './outils.ts'

/**
 * L'écran d'attente (#118) : ce que voit le joueur avant l'arrivée du code du jeu. Il est écrit dans index.html et animé
 * en CSS ; on retient ici le fichier principal du jeu, comme sur un réseau lent, ou on le retire.
 */
const CODE_DU_JEU = '**/assets/index-*.js'

/** Retient le code du jeu jusqu'à l'appel de la fonction rendue. */
async function retenirLeJeu(page: Page): Promise<() => void> {
  let laisserPasser = () => {}
  const feuVert = new Promise<void>((resoudre) => (laisserPasser = resoudre))
  await page.route(CODE_DU_JEU, async (route) => {
    await feuVert
    await route.continue()
  })
  return laisserPasser
}

const cercle = (page: Page) => page.locator('.attente__cercle')
const angle = (page: Page) => cercle(page).evaluate((element) => getComputedStyle(element).transform)

for (const theme of ['light', 'dark'] as const) {
  test(`mode ${theme === 'light' ? 'clair' : 'sombre'} : le logo et le cercle, puis le jeu, sans que le logo bouge`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    // Sans le Compte (ouvert sur un aperçu) : son bouton, plus haut que le logo, le décale d'une fraction de pixel.
    await page.route('**/api/compte', (route) => route.fulfill({ status: 503, json: {} }))
    const laisserPasser = await retenirLeJeu(page)
    await page.goto('/', { waitUntil: 'commit' })
    await expect(page.getByText('Le jeu arrive…')).toBeVisible()
    const angleDeDepart = await angle(page)
    await expect.poll(() => angle(page)).not.toBe(angleDeDepart)
    await expect(page.getByRole('button', { name: 'Recharger la page' })).toBeHidden()
    const logo = page.locator('.entete__logo')
    const place = await logo.boundingBox()

    laisserPasser()
    await expect(page.getByRole('button', { name: /Jouer le Duel du jour/ })).toBeEnabled()
    await expect(page.locator('.attente')).toHaveCount(0)
    expect(await logo.boundingBox()).toEqual(place)
  })

  test(`mode ${theme === 'light' ? 'clair' : 'sombre'} : si le jeu n'arrive pas, un message propose de recharger`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await page.route(CODE_DU_JEU, (route) => route.abort(), { times: 1 })
    await page.goto('/#rejoindre')
    const recharger = page.getByRole('button', { name: 'Recharger la page' })
    await expect(recharger).toBeVisible()
    await verifierAccessibilite(page, "écran d'attente, jeu absent")
    // L'adresse est gardée : l'élève qui rejoint une Séance y revient.
    await recharger.click()
    await expect(page.locator('.attente')).toHaveCount(0)
    expect(new URL(page.url()).hash).toBe('#rejoindre')
  })
}

test('animations réduites : le cercle ne tourne pas, le message reste', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route(CODE_DU_JEU, (route) => route.abort())
  await page.goto('/')
  await expect(page.getByText('Le jeu arrive…')).toBeVisible()
  expect(await angle(page)).toBe('none')
  await expect(page.getByRole('button', { name: 'Recharger la page' })).toBeVisible()
})

test.describe('sans JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test("la présentation du jeu s'affiche, pas l'écran d'attente", async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Lequel émet le plus ?' })).toBeVisible()
    await expect(page.getByText('Le jeu arrive…')).toBeHidden()
  })
})
