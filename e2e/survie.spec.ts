import type { Page } from '@playwright/test'
import { expect, test } from './essai.ts'
import { calculerGeste } from '../src/domaine/geste.ts'
import { GESTE_CREATION_IA } from '../src/donnees/geste-ia.ts'
import { GESTES } from '../src/donnees/gestes.ts'
import instantane from '../src/donnees/instantane.json' with { type: 'json' }
import type { Instantane } from '../src/donnees/referentiel.ts'
import { CLE_MEMOIRE } from '../src/navigateur/memoire.ts'
import { attendreLaFermeture, focus, tabulerJusqua, verifierAccessibilite } from './outils.ts'

/**
 * La Survie (issue 169), dans un vrai navigateur et au clavier : lancée depuis l'accueil, cinq Duels gagnés,
 * l'annonce du Boss, le passage au Palier 2, un rechargement qui reprend au même Duel, puis la première erreur,
 * l'écran de fin et l'accueil qui montre le record. Chaque écran passe à axe-core, en mode clair et sombre.
 *
 * Pour gagner exprès (ou perdre exprès), le test lit le Duel en cours dans la mémoire du navigateur, où le jeu
 * le range dès qu'il est tiré (« idA>idB »), et cherche dans le catalogue lequel des deux émet le plus.
 */

/** L'empreinte d'un Geste, calculée comme le jeu la calcule. L'Easter Egg, hors catalogue, sort parfois au hasard. */
function empreinteDe(id: string): number {
  if (id === GESTE_CREATION_IA.id) return GESTE_CREATION_IA.empreinte
  const geste = GESTES.find((g) => g.id === id)
  if (!geste) throw new Error(`Geste « ${id} » absent du catalogue.`)
  return calculerGeste(geste, instantane as Instantane).empreinte
}

/** La touche de la bonne réponse (1 : la carte de gauche) ou de la mauvaise, pour le Duel affiché. */
async function toucheDu(page: Page, bonne: boolean): Promise<'1' | '2'> {
  const brut = await page.evaluate((cle) => localStorage.getItem(cle), CLE_MEMOIRE)
  const survie = (JSON.parse(brut ?? 'null') as { survie: { duels: string[] } | null } | null)?.survie
  if (!survie) throw new Error('Aucune Survie en cours dans la mémoire du navigateur.')
  const [a, b] = survie.duels[survie.duels.length - 1].split('>')
  const gaucheEmetPlus = empreinteDe(a) >= empreinteDe(b)
  return gaucheEmetPlus === bonne ? '1' : '2'
}

/** Joue le Duel de Survie affiché au clavier, bien ou mal, et vérifie le verdict. */
async function jouerUnDuelDeSurvie(page: Page, bonne: boolean): Promise<void> {
  // Les touches 1 et 2 se lisent sur toute la page, sauf pendant une boîte de dialogue (l'annonce du Boss).
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.keyboard.press(await toucheDu(page, bonne))
  const verdict = page.locator('.duel__verdict')
  await expect(verdict).toBeVisible()
  if (bonne) await expect(verdict).toContainText('Bonne réponse')
  else await expect(verdict).not.toContainText('Bonne réponse')
}

for (const theme of ['light', 'dark'] as const) {
  test(`une Survie jouée au clavier, du lancement au record (mode ${theme === 'light' ? 'clair' : 'sombre'})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await page.goto('/')
    await expect(page.getByRole('button', { name: /^Jouer le Duel du jour/ })).toBeEnabled()

    // Un nouveau joueur : la Survie au même rang que l'Entraînement, à côté de lui.
    await tabulerJusqua(page, /Lancer une Survie$/)
    await page.keyboard.press('Enter')

    // Palier 1, Duels 1 à 5 : tous gagnés. Le premier écran passe à axe-core, question puis réponse.
    await expect(page.locator('.partie__position')).toHaveText(/^Palier 1,/)
    await verifierAccessibilite(page, 'Survie : duel (question)')
    for (let n = 1; n <= 5; n++) {
      await jouerUnDuelDeSurvie(page, true)
      if (n === 1) await verifierAccessibilite(page, 'Survie : duel (réponse)')
      await page.keyboard.press('Enter')
    }

    // Le 6e Duel est le Boss : son annonce s'ouvre, le focus sur « Affronter le Boss », Entrée la ferme.
    const annonce = page.getByRole('dialog', { name: /Boss/ })
    await expect(annonce).toBeVisible()
    await expect(focus(page)).toHaveText('Affronter le boss')
    await verifierAccessibilite(page, 'Survie : annonce du boss')
    await page.keyboard.press('Enter')
    await attendreLaFermeture(page, '.survie__annonce')
    // Le jeu rend le focus à « Palier 1 » : tant qu'il est dans l'annonce, les touches 1 et 2 lui reviennent.
    await expect(focus(page)).toHaveText(/^Palier 1,/)
    await jouerUnDuelDeSurvie(page, true)
    await page.keyboard.press('Enter')

    // Le passage au Palier 2 : « Attendre » arrête le passage automatique, pour lire à son rythme.
    await expect(page.getByRole('heading', { level: 2, name: 'Palier 2' })).toBeVisible()
    await tabulerJusqua(page, /^Attendre$/)
    await page.keyboard.press('Enter')
    await verifierAccessibilite(page, 'Survie : passage de palier')
    // « Attendre » disparaît : le focus passe à « C'est parti → ».
    await expect(focus(page)).toHaveText("C'est parti →")
    await page.keyboard.press('Enter')
    await expect(page.locator('.partie__position')).toHaveText(/^Palier 2,/)

    // Un rechargement en plein Duel : le jeu se rouvre dans la Survie, au même Duel (issue 223).
    const duelAvant = await page.evaluate((cle) => localStorage.getItem(cle), CLE_MEMOIRE)
    await page.reload()
    await expect(page.locator('.partie__position')).toHaveText(/^Palier 2,/)
    expect(await page.evaluate((cle) => localStorage.getItem(cle), CLE_MEMOIRE)).toBe(duelAvant)

    // La première erreur met fin à la Survie : 6 Duels d'affilée, un nouveau record.
    await jouerUnDuelDeSurvie(page, false)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 2, name: 'Survie terminée' })).toBeVisible()
    await expect(page.locator('.fin')).toContainText('6')
    await verifierAccessibilite(page, 'Survie : fin')

    // Défier ses proches : sur ordinateur, le texte est copié, avec le lien marqué ?ref=survie.
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await tabulerJusqua(page, /^Défier mes proches$/)
    await page.keyboard.press('Enter')
    await expect(page.getByText('✓ Score copié !', { exact: false })).toBeVisible()
    const copie = await page.evaluate(() => navigator.clipboard.readText())
    expect(copie).toContain("J'ai survécu 6 duels d'affilée 👑")
    expect(copie).toContain('https://duelcarbone.fr/?ref=survie')
    await verifierAccessibilite(page, 'Survie : fin, score copié')
    // Le focus revient au début de l'écran, pour la suite au clavier.
    await page.locator('#fin-titre').focus()

    // Le Duel qui l'a eu se rouvre en détail.
    await tabulerJusqua(page, /Duel 7/)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog', { name: /Détail du duel 7/ })).toBeVisible()
    await verifierAccessibilite(page, "Survie : détail du duel qui l'a eu")
    await page.keyboard.press('Escape')
    // La fenêtre fermée, le jeu rend le focus à la case du Duel : avant cela, il le reprendrait au logo, et Entrée
    // rouvrirait le détail au lieu de mener à l'accueil.
    await attendreLaFermeture(page, '.panneau')
    await expect(page.locator('.survie__fin-rate')).toBeFocused()

    // Retour à l'accueil par le logo : le record s'affiche à côté du bouton de la Survie.
    await page.getByRole('link', { name: 'Duel Carbone' }).press('Enter')
    await expect(page.getByRole('button', { name: /^Jouer le Duel du jour/ })).toBeEnabled()
    await expect(page.getByText("Ton record de Survie : 6 duels d'affilée", { exact: true })).toBeVisible()
    await verifierAccessibilite(page, 'accueil, avec le record de Survie')
  })
}
