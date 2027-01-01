import type { Page } from '@playwright/test'
import { expect, test } from './essai.ts'
import { decalerJour, jourDeParis } from '../src/domaine/jour.ts'
import { joursDeSuite } from '../src/domaine/serie.ts'
import { CLE_MEMOIRE } from '../src/navigateur/memoire.ts'
import { focus, jouerUnDuel, tabulerJusqua, verifierAccessibilite } from './outils.ts'

/**
 * Les Jokers de la Série (issue 108), dans un vrai navigateur et au clavier : le retour après un jour manqué (le
 * Joker protège la Série), puis le palier de 14 jours atteint à la fin du Duel du jour (un Joker gagné, expliqué
 * la première fois), et l'accueil qui montre les Jokers à côté de la Série. Chaque écran passe à axe-core, en mode
 * clair et sombre.
 *
 * La mémoire du navigateur est préparée avant le chargement : 13 jours joués d'affilée, jusqu'à avant-hier (heure
 * de Paris, comme le jeu), un Joker en réserve, pas encore expliqué.
 */
async function revenirApresUnJourManque(page: Page): Promise<void> {
  // Sans le Compte (ouvert sur un aperçu) : son bouton s'ajouterait à l'en-tête, entre le titre et le logo.
  await page.route('**/api/compte', (route) => route.fulfill({ status: 503, json: {} }))
  const aujourdhui = jourDeParis(new Date())
  const memoire = {
    version: 3,
    meilleurScore: null,
    partiesRecentes: [],
    duJour: null,
    joursJoues: joursDeSuite(decalerJour(aujourdhui, -2), 13),
    joursProteges: [],
    jokers: 1,
    jokerExplique: false,
    meilleureSerie: 13,
    conseilsRecents: [],
  }
  await page.addInitScript(
    ([cle, contenu]) => {
      // Une seule fois : un rechargement de la page garde ce que le jeu a écrit depuis.
      if (!sessionStorage.getItem('memoire-preparee')) {
        localStorage.setItem(cle, contenu)
        sessionStorage.setItem('memoire-preparee', 'oui')
      }
    },
    [CLE_MEMOIRE, JSON.stringify(memoire)] as const,
  )
  await page.goto('/')
  await expect(page.getByRole('button', { name: /^Jouer le Duel du jour/ })).toBeEnabled()
}

for (const theme of ['light', 'dark'] as const) {
  test(`le Joker protège la Série, puis un Joker se gagne au palier, au clavier (mode ${theme === 'light' ? 'clair' : 'sombre'})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await revenirApresUnJourManque(page)

    // L'accueil, avant de jouer : le Joker a protégé hier, la Série de 13 jours est en jeu.
    await expect(page.getByText('Ton joker a protégé ta série hier')).toBeVisible()
    await expect(page.getByText('Série de 13 jours.')).toBeVisible()
    await verifierAccessibilite(page, 'accueil, série protégée par un joker')

    await tabulerJusqua(page, /^Jouer le Duel du jour n° \d+$/)
    await page.keyboard.press('Enter')
    for (let n = 1; n <= 10; n++) {
      await jouerUnDuel(page, n)
      await page.keyboard.press('Enter')
    }

    // La fin : 13 jours, un protégé, un joué : 14, le deuxième palier. Le Joker dépensé est remplacé.
    await expect(page.getByRole('heading', { level: 2, name: /^Duel du jour n° \d+$/ })).toBeFocused()
    await expect(page.locator('.fin__complement').getByText(/Série : 14 jours d'affilée/)).toBeVisible()
    const annonce = page.locator('.fin__joker')
    await expect(annonce).toContainText('Tu gagnes un joker !')
    await expect(annonce).toContainText('Si tu manques un jour, il protégera ta série tout seul')
    await verifierAccessibilite(page, 'fin du Duel du jour, joker gagné')

    // Retour à l'accueil par le logo, juste avant le titre : plus de message de protection, le Joker est à côté de
    // la Série.
    await page.keyboard.press('Shift+Tab')
    await expect(focus(page)).toHaveText('Duel Carbone')
    await page.keyboard.press('Enter')
    await expect(page.getByText('🔥 14 jours')).toBeVisible()
    await expect(page.locator('.accueil__ligne small').first()).toHaveText('de série · 🃏 1 joker')
    await expect(page.getByText(/a protégé ta série/)).toHaveCount(0)
    await verifierAccessibilite(page, 'accueil, Duel du jour joué, avec un joker')

    // La mémoire garde le tout : rechargée, la page montre la même chose.
    await page.reload()
    await expect(page.locator('.accueil__ligne small').first()).toHaveText('de série · 🃏 1 joker')
  })
}
