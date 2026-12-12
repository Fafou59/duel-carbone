import { expect, test, type Page } from '@playwright/test'
import { calculerGeste } from '../src/domaine/geste.ts'
import { GESTE_CREATION_IA } from '../src/donnees/geste-ia.ts'
import { GESTES } from '../src/donnees/gestes.ts'
import instantane from '../src/donnees/instantane.json' with { type: 'json' }
import type { Instantane } from '../src/donnees/referentiel.ts'
import { CLE_MEMOIRE } from '../src/navigateur/memoire.ts'
import { focus, jouerUnDuel, tabulerJusqua, verifierAccessibilite } from './outils.ts'

/**
 * Les invitations au Compte (ADR 0009, « Les droits et les invitations »), dans un vrai navigateur, au clavier :
 * à la fin du Duel du jour quand la série atteint 3 jours, à la fin d'une Survie qui bat le record, et l'avertissement
 * avant d'installer le jeu sur iPhone. Le site est servi par Vite, sans le Worker : un faux serveur (page.route)
 * répond pour /api/compte, ouvert ou fermé (404, la production pour l'instant).
 */

const CLE_DE_SITE = '1x00000000000000000000AA'

/** Le Compte ouvert, cet appareil non connecté ; ou fermé, comme en production. */
async function compte(page: Page, ouvert: boolean): Promise<void> {
  await page.route('**/api/compte**', (route) =>
    ouvert
      ? route.fulfill({ json: { connecte: false, cleDeSite: CLE_DE_SITE } })
      : route.fulfill({ status: 404, json: { erreur: 'adresse inconnue' } }),
  )
  // Le formulaire charge Turnstile : un faux, qui ne fait rien (le test s'arrête à l'ouverture de la page).
  await page.route('https://challenges.cloudflare.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }))
}

/** Une mémoire où le joueur a terminé les Duels du jour d'hier et d'avant-hier, et a déjà un record de Survie. */
async function memoire(page: Page, { recordSurvie = null }: { recordSurvie?: number | null } = {}): Promise<void> {
  await page.addInitScript(
    ({ cle, recordSurvie }) => {
      if (localStorage.getItem(cle)) return
      // Les jours de Paris, comme le jeu (AAAA-MM-JJ).
      const jour = (decalage: number) =>
        new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(Date.now() + decalage * 86_400_000))
      const progression = {
        partiesDuJour: [-2, -1].map((d) => ({ jour: jour(d), score: 7, compteAuRang: true })),
        joursProteges: [],
        jokers: 0,
        meilleureSerieDAvant: 0,
        recordEntrainement: null,
        recordSurvie,
        carnet: [],
      }
      localStorage.setItem(cle, JSON.stringify({ version: 4, progression, repereDuCompte: null, carnetDeDepartFait: true }))
    },
    { cle: CLE_MEMOIRE, recordSurvie },
  )
}

async function jouerLeDuelDuJour(page: Page): Promise<void> {
  await page.goto('/')
  const jouer = page.getByRole('button', { name: /^Jouer le Duel du jour n° \d+$/ })
  await expect(jouer).toBeEnabled()
  await jouer.click()
  for (let n = 1; n <= 10; n++) {
    await jouerUnDuel(page, n)
    await page.keyboard.press('Enter')
  }
  await expect(page.getByRole('heading', { name: /^Duel Carbone du jour n° / })).toBeVisible()
}

const invitationDuJour = (page: Page) => page.getByRole('region', { name: 'Ne perds pas ta série' })

for (const theme of ['light', 'dark'] as const) {
  test(`fin du Duel du jour, série de 3 jours : l'invitation au compte, au clavier (mode ${theme === 'light' ? 'clair' : 'sombre'})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await compte(page, true)
    await memoire(page)
    await jouerLeDuelDuJour(page)

    const carte = invitationDuJour(page)
    await expect(carte).toContainText("3 jours d'affilée, bravo ! Ta série n'est gardée que dans ce navigateur.")
    await expect(carte).toContainText("🃏 Un joker t'est offert à la création de ton compte.")
    // Elle passe devant le Rappel du matin, qui attendra demain.
    await expect(page.getByRole('region', { name: 'Ne rate pas le duel de demain' })).toHaveCount(0)
    await verifierAccessibilite(page, 'fin du Duel du jour : invitation au compte')

    await tabulerJusqua(page, /^Créer mon compte$/)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Retrouver ma progression' })).toBeFocused()

    // Une seule fois : revoir son Récapitulatif ne la remontre pas.
    await tabulerJusqua(page, /^← Retour au jeu$/)
    await page.keyboard.press('Enter')
    await page.reload()
    await tabulerJusqua(page, /^Revoir mon récapitulatif$/)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: /^Duel Carbone du jour n° / })).toBeVisible()
    await expect(invitationDuJour(page)).toHaveCount(0)
  })
}

test('« Non merci » ferme la carte au clavier, et le focus reste sur la page', async ({ page }) => {
  await compte(page, true)
  await memoire(page)
  await jouerLeDuelDuJour(page)
  await expect(invitationDuJour(page)).toBeVisible()
  await invitationDuJour(page).getByRole('button', { name: 'Non merci' }).focus()
  await page.keyboard.press('Enter')
  await expect(invitationDuJour(page)).toHaveCount(0)
  const retenu = await page.evaluate(() => localStorage.getItem('duel-carbone/invitation-compte'))
  expect(JSON.parse(retenu ?? '{}')).toEqual({ duJour: true, ecartee: true })
})

test('Compte fermé (la production pour l’instant) : rien ne parle du compte à la fin du Duel du jour', async ({ page }) => {
  await compte(page, false)
  await memoire(page)
  await jouerLeDuelDuJour(page)
  // Pas « compte » tout court : un texte de l'écran de fin peut le dire dans un autre sens (« le trajet compte »).
  await expect(page.locator('.fin')).not.toContainText(/créer mon compte|ton compte|un compte|ta série n'est gardée/i)
  await expect(invitationDuJour(page)).toHaveCount(0)
})

/** L'empreinte d'un Geste, calculée comme le jeu la calcule (comme e2e/survie.spec.ts). */
function empreinteDe(id: string): number {
  if (id === GESTE_CREATION_IA.id) return GESTE_CREATION_IA.empreinte
  const geste = GESTES.find((g) => g.id === id)
  if (!geste) throw new Error(`Geste « ${id} » absent du catalogue.`)
  return calculerGeste(geste, instantane as Instantane).empreinte
}

/** Répond au Duel de Survie affiché, bien ou mal, d'après la mémoire où le jeu range le Duel tiré. */
async function repondreEnSurvie(page: Page, bonne: boolean): Promise<void> {
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const brut = await page.evaluate((cle) => localStorage.getItem(cle), CLE_MEMOIRE)
  const survie = (JSON.parse(brut ?? 'null') as { survie: { duels: string[] } | null } | null)?.survie
  if (!survie) throw new Error('Aucune Survie en cours dans la mémoire du navigateur.')
  const [a, b] = survie.duels[survie.duels.length - 1].split('>')
  await page.keyboard.press((empreinteDe(a) >= empreinteDe(b)) === bonne ? '1' : '2')
  await expect(page.locator('.duel__verdict')).toBeVisible()
  await page.keyboard.press('Enter')
}

test('fin de Survie, record battu : « Garde ton record », au clavier', async ({ page }) => {
  await compte(page, true)
  await memoire(page, { recordSurvie: 0 })
  await page.goto('/')
  await expect(page.getByRole('button', { name: /^Jouer le Duel du jour/ })).toBeEnabled()
  await tabulerJusqua(page, /^tente une Survie$/)
  await page.keyboard.press('Enter')
  await repondreEnSurvie(page, true)
  await repondreEnSurvie(page, false)
  await expect(page.getByRole('heading', { level: 2, name: 'Survie terminée' })).toBeVisible()
  const carte = page.getByRole('region', { name: 'Garde ton record' })
  await expect(carte).toContainText("Ton record de Survie n'est gardé que dans ce navigateur.")
  await verifierAccessibilite(page, 'fin de Survie : invitation au compte')
  await tabulerJusqua(page, /^Non merci$/)
  await page.keyboard.press('Enter')
  await expect(carte).toHaveCount(0)
})

test.describe('sur iPhone, avec Safari', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
    viewport: { width: 390, height: 844 },
  })

  test("avant d'installer : se connecter d'abord, avec un lien vers « Retrouver ma progression »", async ({ page }) => {
    await compte(page, true)
    await page.route('**/api/rappel/cle', (route) => route.fulfill({ status: 404, json: {} }))
    await jouerLeDuelDuJour(page)
    const avertissement = page.getByText(/Installer le jeu le sépare de Safari/)
    await expect(avertissement).toHaveText("Installer le jeu le sépare de Safari : connecte-toi d'abord pour garder ta progression.")
    await verifierAccessibilite(page, "fin du Duel du jour sur iPhone : avertissement avant d'installer")
    await avertissement.getByRole('link', { name: "connecte-toi d'abord" }).focus()
    await expect(focus(page)).toHaveAttribute('href', '#compte')
  })
})

test.describe('zoom à 200 %', () => {
  test.use({ viewport: { width: 320, height: 640 } })
  test("l'invitation tient sans défiler sur le côté", async ({ page }) => {
    await compte(page, true)
    await memoire(page)
    await jouerLeDuelDuJour(page)
    await expect(invitationDuJour(page)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
    await verifierAccessibilite(page, 'invitation au compte, à 320 px')
  })
})
