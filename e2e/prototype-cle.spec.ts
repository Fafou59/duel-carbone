import { expect, test, type BrowserContext, type CDPSession, type Page } from '@playwright/test'
import { verifierAccessibilite } from './outils.ts'

/**
 * PROTOTYPE JETABLE : le parcours de la clé d'accès dans un vrai Chromium, avec son authentificateur virtuel (protocole
 * CDP) : un faux trousseau, qui fabrique de vraies clés et de vraies signatures sans demander de doigt.
 * Le serveur est le vrai Worker, servi en local par `wrangler dev` (playwright.config.ts).
 */
const SERVEUR = 'http://localhost:8788'
const PAGE = `${SERVEUR}/#prototype-cle`

type Reglages = { synchronise?: boolean; verifie?: boolean }

async function brancherUnTrousseau(cdp: CDPSession, { synchronise = true, verifie = true }: Reglages = {}) {
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: verifie,
      automaticPresenceSimulation: true,
      defaultBackupEligibility: synchronise,
      defaultBackupState: synchronise,
    },
  })
  return authenticatorId
}

async function ouvrir(contexte: BrowserContext, reglages?: Reglages) {
  const page = await contexte.newPage()
  const cdp = await contexte.newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  const trousseau = await brancherUnTrousseau(cdp, reglages)
  await page.goto(PAGE)
  await expect(page.getByRole('button', { name: 'Créer mon Compte' })).toBeEnabled()
  return { page, cdp, trousseau }
}

const cliquer = (page: Page, name: string) => page.getByRole('button', { name }).click()
const message = (page: Page) => page.getByRole('status')
const journal = (page: Page) => page.locator('.pc__journal')

async function creer(page: Page) {
  await cliquer(page, 'Créer mon Compte')
  await expect(message(page)).toContainText('Compte créé')
}

test('créer, compter, se déconnecter, se reconnecter, et une signature rejouée est refusée', async ({ context }) => {
  const { page } = await ouvrir(context)
  await verifierAccessibilite(page, 'prototype : pas connecté')
  await creer(page)
  await expect(page.locator('.pc__cles')).toContainText('synchronisée : une copie suit le joueur (BE oui, BS oui)')
  await cliquer(page, 'Ajouter 1')
  await expect(message(page)).toContainText('vaut maintenant 1')
  await page.reload()
  await expect(page.locator('.pc__nombre')).toContainText('1') // le cookie suffit
  await cliquer(page, 'Me déconnecter')
  await expect(message(page)).toContainText('Déconnecté')
  await cliquer(page, 'Me connecter')
  await expect(message(page)).toContainText('nombre 1')
  await verifierAccessibilite(page, 'prototype : connecté')
  await cliquer(page, 'Rejouer la dernière signature')
  await expect(message(page)).toHaveText('Le serveur a refusé : défi inconnu ou déjà utilisé.')
})

test('la clé copiée par le trousseau retrouve le même Compte sur un autre appareil', async ({ browser, context }) => {
  const telephone = await ouvrir(context)
  await creer(telephone.page)
  await cliquer(telephone.page, 'Ajouter 1')
  await expect(message(telephone.page)).toContainText('vaut maintenant 1')
  const { credentials } = await telephone.cdp.send('WebAuthn.getCredentials', { authenticatorId: telephone.trousseau })

  const ordinateur = await ouvrir(await browser.newContext({ serviceWorkers: 'block' }))
  await ordinateur.cdp.send('WebAuthn.addCredential', { authenticatorId: ordinateur.trousseau, credential: credentials[0] })
  await cliquer(ordinateur.page, 'Me connecter')
  await expect(message(ordinateur.page)).toContainText('nombre 1')
  await ordinateur.page.context().close()
})

test('une deuxième clé : refusée dans le même trousseau, acceptée dans un autre, et elle ouvre le Compte', async ({ context }) => {
  const { page, cdp, trousseau } = await ouvrir(context)
  await creer(page)
  await cliquer(page, 'Ajouter une deuxième clé')
  await expect(message(page)).toContainText('Ce trousseau a déjà une clé de ce Compte')
  await expect(journal(page)).toContainText('InvalidStateError')

  await cdp.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId: trousseau })
  await brancherUnTrousseau(cdp, { synchronise: false })
  await cliquer(page, 'Ajouter une deuxième clé')
  await expect(message(page)).toContainText('ton Compte en a maintenant 2')
  await expect(page.locator('.pc__cles')).toContainText('appareil perdu, clé perdue (BE non, BS non)')
  await cliquer(page, 'Me déconnecter')
  await cliquer(page, 'Me connecter')
  await expect(page.locator('.pc__cles li').nth(1)).toContainText('a ouvert cette Connexion')
})

test('un refus du joueur laisse un message clair, et on peut recommencer', async ({ context }) => {
  const { page, cdp, trousseau } = await ouvrir(context, { verifie: false })
  await cliquer(page, 'Créer mon Compte')
  await expect(message(page)).toContainText('la fenêtre a été fermée, ou le temps est écoulé')
  await expect(journal(page)).toContainText('texte exact : NotAllowedError')
  await cdp.send('WebAuthn.setUserVerified', { authenticatorId: trousseau, isUserVerified: true })
  await creer(page)
})

test('une signature faite pour un site est refusée par un autre, et ne repasse plus ensuite', async ({ context }) => {
  const { page } = await ouvrir(context)
  await creer(page)
  await cliquer(page, 'Me déconnecter')
  // On intercepte la signature avant qu'elle n'atteigne le serveur, comme le ferait un voleur.
  let volee = ''
  await page.route('**/api/prototype-cle/connexion', (route) => {
    volee = route.request().postData() ?? ''
    return route.abort()
  })
  await cliquer(page, 'Me connecter')
  await expect(message(page)).toContainText('serveur injoignable')

  const envoyerA = (origine: string) =>
    context.request.post(`${origine}/api/prototype-cle/connexion`, {
      data: volee,
      headers: { Origin: origine, 'Content-Type': 'application/json' },
    })
  const ailleurs = await envoyerA('http://127.0.0.1:8788')
  expect(ailleurs.status()).toBe(400)
  expect(((await ailleurs.json()) as { erreur: string }).erreur).toContain('mauvaise origine')
  const ensuite = await envoyerA(SERVEUR)
  expect(((await ensuite.json()) as { erreur: string }).erreur).toBe('défi inconnu ou déjà utilisé')
})
