import type { Page } from '@playwright/test'
import { expect, test } from './essai.ts'
import { jouerUnDuel } from './outils.ts'

/**
 * Le jeu sans réseau (issue 233) : à la première visite, le service worker garde une copie de tout le jeu, et une Partie
 * se joue ensuite sans connexion. Les autres essais bloquent le service worker (playwright.config.ts) ; ici, on le
 * laisse s'installer. Chaque essai a son propre navigateur vierge : aucune copie ne passe de l'un à l'autre.
 */
test.use({ serviceWorkers: 'allow' })

/** Ouvre le jeu et attend que la copie soit prête : le service worker ne devient actif qu'une fois tout téléchargé. */
async function ouvrirEtAttendreLaCopie(page: Page): Promise<void> {
  await page.goto('/')
  await expect
    .poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state ?? 'absent'), {
      message: 'la copie hors ligne du jeu est prête',
      timeout: 30_000,
    })
    .toBe('activated')
}

test('une fois ouvert, le jeu se recharge et se joue sans réseau', async ({ page, context }) => {
  await ouvrirEtAttendreLaCopie(page)

  await context.setOffline(true)
  // La coupure est réelle, pour la page comme pour le service worker : sinon, l'essai réussirait grâce au réseau.
  const joindreLeSite = () =>
    fetch('/robots.txt', { cache: 'no-store' }).then(
      () => 'joint',
      () => 'injoignable',
    )
  expect(await page.evaluate(joindreLeSite)).toBe('injoignable')
  expect(await context.serviceWorkers()[0].evaluate(joindreLeSite)).toBe('injoignable')

  await page.reload()
  // Le Duel du jour a besoin du calendrier, un fichier à part : lui aussi doit être dans la copie.
  const jouer = page.getByRole('button', { name: /^Jouer le Duel du jour n° \d+$/ })
  await expect(jouer).toBeEnabled()
  await jouer.click()
  await jouerUnDuel(page, 1)
  await page.keyboard.press('Enter')
  await expect(page.getByText('Duel 2/10', { exact: true })).toBeVisible()
})

test('le service worker du jeu répond au Rappel du matin', async ({ page, context }) => {
  // Le détail (textes, toucher de la notification) est vérifié dans src/navigateur/rappel-sw.test.ts. Ici, on vérifie
  // que ce code est bien branché sur le service worker construit. Chromium sans écran refuse toute notification : on
  // note donc ce que le service worker demande d'afficher, sans l'afficher.
  await ouvrirEtAttendreLaCopie(page)
  const demandees = await context.serviceWorkers()[0].evaluate(() => {
    // Les types de la page ne connaissent ni « registration » ni PushEvent, propres au service worker.
    const sw = globalThis as unknown as {
      registration: { showNotification: (titre: string, options: NotificationOptions) => Promise<void> }
      PushEvent: new (type: string, contenu: { data: string }) => Event
    }
    const notees: { titre: string; texte?: string; donnees: unknown }[] = []
    sw.registration.showNotification = async (titre, { body, data }) => {
      notees.push({ titre, texte: body, donnees: data })
    }
    const message = JSON.stringify({ titre: 'Titre du Rappel', texte: 'Texte du Rappel', adresse: '/?ref=notification' })
    globalThis.dispatchEvent(new sw.PushEvent('push', { data: message }))
    return notees
  })
  expect(demandees).toEqual([{ titre: 'Titre du Rappel', texte: 'Texte du Rappel', donnees: { adresse: '/?ref=notification' } }])
})
