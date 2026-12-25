import { expect, test } from '@playwright/test'
import { attendreLaFermeture } from './outils.ts'

/** Un toucher moins de 0,4 s après le précédent est pris pour un double appui et ignoré (src/ecrans/double-appui.ts). */
const JOUEUR_RAPIDE_MS = 500

/**
 * Le seul parcours joué avec WebKit, le moteur de Safari (issue 233), à la taille d'un iPhone et au doigt : le Duel du
 * jour en entier, puis le jeu rouvert. Le projet « iphone » de playwright.config.ts ne joue que ce fichier ; tous les
 * autres restent sous Chromium. Ce n'est pas un vrai iPhone : l'installation sur l'écran d'accueil et les
 * notifications s'y vérifient à la main.
 */
test("le Duel du jour se joue en entier au doigt, et le jeu rouvert s'en souvient", async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ status: 503, json: { erreur: 'absent' } }))
  await page.goto('/')
  const jouer = page.getByRole('button', { name: /^Jouer le Duel du jour n° \d+$/ })
  await expect(jouer).toBeEnabled()
  await jouer.tap()

  let bonnes = 0
  for (let n = 1; n <= 10; n++) {
    await expect(page.getByText(`Duel ${n}/10`, { exact: true })).toBeVisible()
    // Le robot va plus vite qu'un joueur : sans ces pauses, son toucher suivrait de trop près le précédent.
    await page.waitForTimeout(JOUEUR_RAPIDE_MS)
    // Un Duel thématique s'ouvre sur son annonce.
    if ((await page.locator('.partie__entete .difficulte--thematique').count()) > 0) {
      await page.getByRole('button', { name: 'Au duel !' }).tap()
      await attendreLaFermeture(page, '.annonce-thematique')
      await page.waitForTimeout(JOUEUR_RAPIDE_MS)
    }
    await page.getByRole('region', { name: 'Lequel émet le plus ?' }).getByRole('button').first().tap()
    const verdict = page.locator('.duel__verdict')
    await expect(verdict).toBeVisible()
    if ((await verdict.textContent())?.includes('Bonne réponse')) bonnes++
    await page.getByRole('button', { name: n === 10 ? 'Voir mon score' : 'Duel suivant →' }).tap()
  }
  await expect(page.locator('.fin__score')).toHaveText(`${bonnes}/10`)

  await page.reload()
  await expect(page.getByLabel(`${bonnes} bonnes réponses sur 10`)).toBeVisible()
})
