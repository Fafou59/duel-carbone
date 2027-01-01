import type { CDPSession, Page } from '@playwright/test'
import { expect, test } from './essai.ts'
import { attendreLaFermeture } from './outils.ts'

/**
 * Un double appui sur « Duel suivant » (issue 222). Le bouton est fixé en bas de l'écran et disparaît au premier
 * appui : le second tombe sur ce qui se trouve dessous, une carte sur un petit téléphone, un lien du pied de page sur
 * un moyen. Il ne doit rien déclencher (src/ecrans/double-appui.ts).
 *
 * De vrais touchers, au même endroit de l'écran. Les Duels sont tirés au hasard et leurs cartes n'ont pas toutes la
 * même hauteur : on en joue plusieurs, et on vérifie qu'au moins un second appui est bien tombé là où on l'attend.
 */

/** L'écart entre les deux touchers d'un double appui rapide. */
const ECART_MS = 120
/** Un joueur rapide qui touche une carte exprès : une demi-seconde après l'arrivée du Duel. */
const JOUEUR_RAPIDE_MS = 500

/** Le milieu d'un élément, tel qu'il est affiché maintenant. */
async function milieu(page: Page, selecteur: string): Promise<{ x: number; y: number }> {
  const boite = await page.locator(selecteur).first().boundingBox()
  if (!boite) throw new Error(`« ${selecteur} » n'est pas affiché.`)
  return { x: boite.x + boite.width / 2, y: boite.y + boite.height / 2 }
}

type Touche = 'carte' | 'pied de page' | 'annonce' | 'autre'

/** Fait noter par la page, à l'instant de chaque toucher, ce qui se trouve sous le doigt. */
async function noterLesTouchers(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const touches: string[] = []
    Object.assign(window, { touches })
    window.addEventListener(
      'pointerdown',
      ({ target }) => {
        const sous = (selecteur: string) => target instanceof Element && target.closest(selecteur) !== null
        touches.push(sous('dialog') ? 'annonce' : sous('.carte') ? 'carte' : sous('.pied a, .pied button') ? 'pied de page' : 'autre')
      },
      true,
    )
  })
}

/**
 * Un toucher à l'heure dite, envoyé à Chromium comme par un écran tactile. `page.touchscreen.tap` ferait le même toucher,
 * mais à l'heure où le robot y arrive : sur une machine chargée, les deux appuis s'écarteraient de plus de 0,4 s, et ce
 * ne serait plus un double appui.
 */
async function toucher(ecran: CDPSession, point: { x: number; y: number }, heureMs: number): Promise<void> {
  const timestamp = heureMs / 1000
  await ecran.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point], timestamp })
  await ecran.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp })
}

/** Touche deux fois « Duel suivant », et dit sur quoi le second toucher est tombé. */
async function doubleAppuiSurDuelSuivant(page: Page, ecran: CDPSession): Promise<Touche | undefined> {
  await expect(page.locator('.duel__suite .bouton')).toBeVisible()
  const point = await milieu(page, '.duel__suite .bouton')
  const premier = Date.now()
  await toucher(ecran, point, premier)
  await page.waitForTimeout(ECART_MS)
  await toucher(ecran, point, premier + ECART_MS)
  return page.evaluate(() => (window as unknown as { touches: Touche[] }).touches.at(-1))
}

for (const { appareil, viewport, attendu } of [
  { appareil: 'petit téléphone', viewport: { width: 375, height: 553 }, attendu: 'carte' },
  { appareil: 'téléphone moyen', viewport: { width: 390, height: 612 }, attendu: 'pied de page' },
]) {
  test.describe(`${appareil} (${viewport.width}×${viewport.height})`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true })

    test(`un double appui sur « Duel suivant » laisse le duel d'après intact (dessous : ${attendu})`, async ({ page, context, baseURL }) => {
      // Le test n'appelle aucun autre site que le jeu.
      await context.route((adresse) => adresse.origin !== baseURL, (route) => route.abort())

      await noterLesTouchers(page)
      const ecran = await context.newCDPSession(page)
      await page.goto('/')
      await page.getByRole('button', { name: "S'entraîner" }).first().click()

      const annonce = page.getByRole('dialog', { name: /Duel thématique/ })
      const dessous: (Touche | undefined)[] = []
      for (let n = 1; n <= 6; n++) {
        await expect(page.getByText(`Duel ${n}/10`, { exact: true })).toBeVisible()
        // Au clavier, qui n'est jamais freiné.
        if (await annonce.isVisible()) await annonce.getByRole('button').press('Enter')
        await attendreLaFermeture(page, '.annonce-thematique')
        await page.locator('.carte').first().press('Enter')
        // Le robot va plus vite qu'un joueur : sans cette pause, son premier appui suivrait de trop près l'annonce fermée.
        await page.waitForTimeout(JOUEUR_RAPIDE_MS)

        dessous.push(await doubleAppuiSurDuelSuivant(page, ecran))
        // Le temps qu'un appui de trop produise son effet.
        await page.waitForTimeout(JOUEUR_RAPIDE_MS)
        await expect(page.getByText(`Duel ${n + 1}/10`, { exact: true })).toBeVisible()
        await expect(page.locator('.duel__verdict'), `Duel ${n + 1} déjà répondu (dessous : ${dessous.at(-1)})`).toHaveCount(0)
        if (dessous.at(-1) === 'annonce') await expect(annonce).toBeVisible()
        // Le pied de page mène à une page à lire, ou ouvre « Comment ça marche ? » par-dessus le Duel.
        await expect(page, 'un lien du pied de page s’est ouvert').toHaveURL('/')
        await expect(page.getByRole('dialog', { name: 'Comment ça marche ?' })).toHaveCount(0)
      }
      // Sans cela, le test passerait sans rien vérifier le jour où la mise en page change.
      expect(dessous).toContain(attendu)

      // Une demi-seconde après, un toucher voulu répond normalement.
      if (await annonce.isVisible()) await annonce.getByRole('button').press('Enter')
      await page.waitForTimeout(JOUEUR_RAPIDE_MS)
      const carte = await milieu(page, '.carte')
      await page.touchscreen.tap(carte.x, carte.y)
      await expect(page.locator('.duel__verdict')).toBeVisible()
    })
  })
}
