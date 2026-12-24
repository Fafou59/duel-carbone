import { expect, test, type Page } from '@playwright/test'
import { attendreLesAnimations, focus, jouerUnDuel, tabulerJusqua, verifierAccessibilite } from './outils.ts'

/**
 * Le Carnet des Gestes (#carnet, issue 208) : après un Duel révélé, ses deux Gestes y sont découverts. On le
 * parcourt au clavier (focus visible à chaque arrêt), on ouvre une fiche, on passe à la suivante avec les flèches,
 * puis Échap rend le focus à l'icône. Chaque écran passe à axe-core, en clair et en sombre, et tient à 320 px.
 */

/** Joue un Duel d'Entraînement jusqu'à sa révélation, puis ouvre le Carnet. */
async function decouvrirDeuxGestes(page: Page): Promise<void> {
  await page.goto('/')
  await page.getByRole('button', { name: "S'entraîner" }).first().click()
  await jouerUnDuel(page, 1)
  await page.goto('/#carnet')
  await expect(page.getByRole('heading', { level: 2, name: 'Carnet des gestes' })).toBeVisible()
  await expect(page.locator('.carnet__total')).toHaveText(/^2\/\d+ gestes découverts$/)
}

for (const theme of ['light', 'dark'] as const) {
  test.describe(`mode ${theme === 'light' ? 'clair' : 'sombre'}`, () => {
    test.use({ colorScheme: theme })

    test('le Carnet et une fiche, au clavier', async ({ page }) => {
      await decouvrirDeuxGestes(page)
      await verifierAccessibilite(page, 'Carnet des gestes')

      // Le premier Geste découvert, atteint au clavier ; Entrée ouvre sa fiche.
      const premier = await tabulerJusqua(page, /, /)
      await page.keyboard.press('Enter')
      const fiche = page.getByRole('dialog')
      await expect(fiche).toBeVisible()
      await expect(fiche.getByText('1 / 2')).toBeVisible()
      await verifierAccessibilite(page, 'fiche d’un geste')

      // La flèche droite mène au Geste suivant ; Échap ferme la fiche et rend le focus à l'icône du Geste regardé.
      await page.keyboard.press('ArrowRight')
      await expect(fiche.getByText('2 / 2')).toBeVisible()
      await page.keyboard.press('ArrowLeft')
      await expect(fiche.getByText('1 / 2')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(fiche).toBeHidden()
      await expect(page).toHaveURL(/#carnet$/)
      await expect(focus(page)).toHaveAttribute('aria-label', premier)
    })
  })
}

test('le bouton « Retour » du téléphone referme la fiche sans quitter le Carnet', async ({ page }) => {
  await decouvrirDeuxGestes(page)
  await page.locator('button.carnet__tuile').first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByRole('heading', { level: 2, name: 'Carnet des gestes' })).toBeVisible()
})

test.describe('zoom à 200 %', () => {
  test.use({ viewport: { width: 320, height: 640 } })

  test('le Carnet et sa fiche se lisent sans défiler sur le côté', async ({ page }) => {
    await decouvrirDeuxGestes(page)
    const largeurs = () =>
      page.evaluate(() => ({
        page: document.documentElement.scrollWidth,
        ecran: document.documentElement.clientWidth,
      }))
    await attendreLesAnimations(page)
    let { page: largeur, ecran } = await largeurs()
    expect(largeur, 'le Carnet déborde sur le côté').toBeLessThanOrEqual(ecran)

    await page.locator('button.carnet__tuile').first().click()
    const fiche = page.getByRole('dialog')
    await expect(fiche).toBeVisible()
    await attendreLesAnimations(page)
    ;({ page: largeur, ecran } = await largeurs())
    expect(largeur, 'la fiche déborde sur le côté').toBeLessThanOrEqual(ecran)
    const { dedans, dehors } = await fiche.evaluate((d) => ({
      dedans: d.clientWidth,
      dehors: d.scrollWidth,
    }))
    expect(dehors, 'le contenu de la fiche déborde de sa fenêtre').toBeLessThanOrEqual(dedans)
  })
})

test.describe('zoom à 200 %, le geste au titre le plus long', () => {
  test.use({ viewport: { width: 320, height: 640 } })

  test('« visioconférence » se coupe au lieu d’élargir la fiche', async ({ page }) => {
    await page.addInitScript(() => {
      const progression = { partiesDuJour: [], joursProteges: [], jokers: 0, meilleureSerieDAvant: 0, recordEntrainement: null, recordSurvie: null, carnet: ['visioconference'] }
      localStorage.setItem('duel-carbone/memoire', JSON.stringify({ version: 4, progression, repereDuCompte: null, carnetDeDepartFait: true }))
    })
    await page.goto('/#carnet/visioconference')
    // Une police large : le mot dépasse avec celle de Linux, pas avec celle de Windows.
    await page.addStyleTag({ content: "* { font-family: Verdana, 'DejaVu Sans', sans-serif !important; }" })
    const fiche = page.getByRole('dialog')
    await expect(fiche.getByRole('heading', { level: 3 })).toHaveText(/visioconférence/i)
    const { dedans, dehors } = await fiche.evaluate((d) => ({ dedans: d.clientWidth, dehors: d.scrollWidth }))
    expect(dehors, 'le contenu de la fiche déborde de sa fenêtre').toBeLessThanOrEqual(dedans)
  })
})

test("de la fin d'une partie au Carnet, puis l'entrée de l'accueil", async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: "S'entraîner" }).first().click()
  for (let n = 1; n <= 10; n++) {
    await jouerUnDuel(page, n)
    await page.keyboard.press('Enter')
  }
  await expect(page.getByRole('heading', { level: 2, name: 'Partie terminée !' })).toBeVisible()
  // La carte des nouveaux Gestes, atteinte au clavier, mène au Carnet.
  await tabulerJusqua(page, /nouveaux gestes dans ton carnet/, 80)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 2, name: 'Carnet des gestes' })).toBeVisible()

  // L'accueil montre désormais l'entrée du Carnet, qui passe à axe-core en clair comme en sombre.
  await page.goto('/')
  const entree = page.getByRole('link', { name: /Carnet des gestes/ })
  await expect(entree).toBeVisible()
  await verifierAccessibilite(page, "accueil avec l'entrée du Carnet")
  await page.emulateMedia({ colorScheme: 'dark' })
  await verifierAccessibilite(page, "accueil avec l'entrée du Carnet (sombre)")
})

