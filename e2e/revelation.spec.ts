import type { Page } from '@playwright/test'
import { expect, test } from './essai.ts'
import { ALLUMAGE_MS } from '../src/ecrans/animations-partie.ts'

/**
 * La révélation sur un téléphone lent : l'écran se fige un instant juste après le choix. Le navigateur ne fait partir
 * les animations CSS (le bon Geste qui s'allume) qu'une fois l'écran dessiné. Le ×N et le score, menés par le code,
 * doivent les attendre : sinon le ×N a déjà fini de défiler quand la réponse arrive.
 */
const BLOCAGE_MS = 700

/** Ouvre une Partie, jusqu'à la question du premier Duel. */
async function ouvrirLePremierDuel(page: Page): Promise<void> {
  await page.goto('/')
  await page.getByRole('button', { name: "S'entraîner" }).first().click()
  await expect(page.getByText('Duel 1/10', { exact: true })).toBeVisible()
  const annonce = page.getByRole('dialog')
  if (await annonce.isVisible()) await page.keyboard.press('Enter')
  await expect(annonce).toBeHidden()
}

test("l'explication n'est mise en page qu'après la réponse : elle ne retarde pas son allumage", async ({ page }) => {
  await ouvrirLePremierDuel(page)
  await page.evaluate(() => {
    const hauteurs: number[] = []
    Object.assign(window, { hauteurs })
    const regarder = () => {
      const explication = document.querySelector<HTMLElement>('.duel__explication')
      if (explication) hauteurs.push(explication.offsetHeight)
      requestAnimationFrame(regarder)
    }
    requestAnimationFrame(regarder)
  })
  await page.keyboard.press('1')
  const hauteurs = () => page.evaluate(() => (window as unknown as { hauteurs: number[] }).hauteurs)
  await expect.poll(async () => (await hauteurs()).at(-1) ?? 0).toBeGreaterThan(100)
  expect((await hauteurs())[0]).toBeLessThan(50)
})

test('écran figé après le choix : la réponse s’allume quand même pendant que le ×N défile', async ({ page }) => {
  await ouvrirLePremierDuel(page)

  await page.evaluate((blocage) => {
    const releves: Record<string, number> = {}
    Object.assign(window, { releves })
    document.addEventListener(
      'keydown',
      () => {
        // Dans l'image qui suit le choix, avant que l'écran soit dessiné : comme un téléphone débordé.
        requestAnimationFrame(() => {
          const fin = performance.now() + blocage
          while (performance.now() < fin);
        })
        const regarder = () => {
          // Où en est l'étiquette de la réponse, dans sa propre animation (attente comprise).
          const etiquette = document.querySelector('.carte__etiquette--bon')?.getAnimations()[0]
          const temps = Number(etiquette?.currentTime ?? 0)
          if (etiquette && !document.querySelector('.nombre-qui-defile__en-cours')) releves.ratioFini ??= temps
          requestAnimationFrame(regarder)
        }
        requestAnimationFrame(regarder)
      },
      { once: true, capture: true },
    )
  }, BLOCAGE_MS)
  await page.keyboard.press('1')

  const ratioFini = () => page.evaluate(() => (window as unknown as { releves: { ratioFini?: number } }).releves.ratioFini ?? null)
  await expect.poll(ratioFini, { message: 'le ×N a fini de défiler' }).not.toBeNull()
  // La réponse est alors pleinement allumée (l'étiquette met 0,3 s à apparaître), quel que soit le blocage.
  expect(await ratioFini()).toBeGreaterThan(ALLUMAGE_MS + 250)
})
