import type { Page } from '@playwright/test'
import { expect, test } from './essai.ts'
import { verifierAccessibilite } from './outils.ts'

/**
 * Les pages à lire, chargées à part (#118), sur un réseau lent : on retient leur fichier. Ouvertes par leur adresse,
 * leur texte est déjà dans leur HTML et ne doit jamais disparaître ; ouvertes d'un clic, un cercle fait patienter.
 */

/** Le serveur complet (wrangler dev) : lui seul sert les pages fixes à leur adresse, comme Cloudflare. */
const SERVEUR_COMPLET = 'http://localhost:8788'

const PAGES = [
  { chemin: '/en-savoir-plus', ecran: 'EcranEnSavoirPlus', titre: 'En savoir plus' },
  { chemin: '/mentions-legales', ecran: 'EcranMentionsLegales', titre: 'Mentions légales et vie privée' },
  { chemin: '/classe', ecran: 'EcranClasse', titre: 'Faire jouer une classe' },
  { chemin: '/groupe', ecran: 'EcranGroupe', titre: 'Animer un groupe' },
]

/** Retient le fichier d'un écran jusqu'à l'appel de la fonction rendue. */
async function retenir(page: Page, ecran: string): Promise<() => void> {
  let laisserPasser = () => {}
  const feuVert = new Promise<void>((resoudre) => (laisserPasser = resoudre))
  await page.route(`**/assets/${ecran}-*.js`, async (route) => {
    await feuVert
    await route.continue()
  })
  return laisserPasser
}

/** La mise en forme du sommaire : elle vient des styles de la page, chargés à part eux aussi. */
const miseEnForme = (page: Page) =>
  page.locator('.lecture__sommaire').evaluate((sommaire) => {
    const { padding, border, borderRadius, backgroundColor } = getComputedStyle(sommaire)
    return { padding, border, borderRadius, backgroundColor }
  })

/** Le bouton « Comment ça marche ? » : absent du texte écrit d'avance, il dit que le jeu a pris la suite. */
const jeuDemarre = (page: Page) => page.getByRole('contentinfo').getByRole('button', { name: 'Comment ça marche ?' })

/** La hauteur à l'écran du dernier titre de la page. */
const hauteurDuDernierTitre = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll('.lecture h3')].at(-1)!.getBoundingClientRect().top)

for (const { chemin, ecran, titre } of PAGES) {
  test(`${chemin}, ouverte par son adresse : le texte ne disparaît jamais, et il est mis en forme`, async ({ page }) => {
    // Regarde, à chaque image affichée, si la page a du texte ; note quand elle en a eu, puis n'en a plus.
    await page.addInitScript(() => {
      const suivi = window as unknown as { trous: number }
      suivi.trous = 0
      let lisible = false
      const regarder = () => {
        const maintenant = (document.querySelector('main')?.innerText.trim().length ?? 0) > 500
        if (lisible && !maintenant) suivi.trous++
        lisible = maintenant
        requestAnimationFrame(regarder)
      }
      requestAnimationFrame(regarder)
    })
    const laisserPasser = await retenir(page, ecran)
    // Le fichier principal du jeu est arrivé : c'est là que le texte disparaissait.
    const jeuArrive = page.waitForResponse(/\/assets\/index-.*\.js/).then((reponse) => reponse.finished())
    await page.goto(`${SERVEUR_COMPLET}${chemin}`, { waitUntil: 'commit' })
    await jeuArrive
    await page.waitForTimeout(500) // le temps qu'il aurait eu pour effacer le texte
    await expect(page.getByRole('heading', { level: 2, name: titre })).toBeVisible()
    const avant = await miseEnForme(page)

    laisserPasser()
    await expect(jeuDemarre(page)).toBeVisible()
    // Le lecteur a pu commencer à lire : le jeu ne le ramène pas au titre.
    await expect(page.getByRole('heading', { level: 2, name: titre })).not.toBeFocused()
    expect(await miseEnForme(page)).toEqual(avant)
    expect(await page.evaluate(() => (window as unknown as { trous: number }).trous)).toBe(0)
  })
}

for (const { chemin, ecran } of PAGES) {
  test(`${chemin}, déjà lue à moitié quand le jeu démarre : la lecture reste au même endroit (#240)`, async ({ page }) => {
    const laisserPasser = await retenir(page, ecran)
    const jeuArrive = page.waitForResponse(/\/assets\/index-.*\.js/).then((reponse) => reponse.finished())
    await page.goto(`${SERVEUR_COMPLET}${chemin}`, { waitUntil: 'commit' })
    await expect(page.locator('.lecture__suite')).toBeAttached()
    await jeuArrive
    await page.waitForTimeout(500) // le temps que le texte écrit d'avance finisse de se mettre en forme
    // Au dernier titre de la page : sur En savoir plus, le réglage du Rappel et le guide d'installation, que le texte
    // écrit d'avance n'a pas, s'ajoutent au-dessus.
    await page.evaluate(() => [...document.querySelectorAll('.lecture h3')].at(-1)!.scrollIntoView({ block: 'start' }))
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
    const avant = await hauteurDuDernierTitre(page)

    laisserPasser()
    await expect(jeuDemarre(page)).toBeAttached()
    await page.waitForTimeout(500) // le temps que les réglages propres à l'appareil s'affichent
    const apres = await hauteurDuDernierTitre(page)
    expect(Math.abs(apres - avant)).toBeLessThanOrEqual(2)
  })
}

test('un lien vers une partie ouvre sur elle, et y reste quand le jeu démarre (#240)', async ({ page }) => {
  for (const [adresse, titre] of [
    ['/en-savoir-plus#lecture-projet', 'Suivre le projet'],
    ['/groupe#lecture-distance', 'À distance, ou sans téléphone'],
  ]) {
    await page.goto(`${SERVEUR_COMPLET}${adresse}`)
    await expect(jeuDemarre(page)).toBeAttached()
    await page.waitForTimeout(500)
    await expect(page.getByRole('heading', { level: 3, name: titre })).toBeInViewport()
  }
})

test("après l'arrivée du jeu, changer de page repart du haut, sur le titre", async ({ page }) => {
  await page.goto(`${SERVEUR_COMPLET}/en-savoir-plus`)
  await expect(jeuDemarre(page)).toBeAttached()
  await page.getByRole('contentinfo').getByRole('link', { name: 'Mentions légales' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Mentions légales et vie privée' })).toBeFocused()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await page.goBack()
  await expect(page.getByRole('heading', { level: 2, name: 'En savoir plus' })).toBeFocused()
})

for (const theme of ['light', 'dark'] as const) {
  test(`mode ${theme === 'light' ? 'clair' : 'sombre'}, ouverte d'un clic : le cercle seul, puis la page`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    const laisserPasser = await retenir(page, 'EcranEnSavoirPlus')
    await page.goto('/')
    await page.getByRole('contentinfo').getByRole('link', { name: 'En savoir plus' }).click()
    const cercle = page.getByRole('progressbar', { name: 'La page arrive' })
    await expect(cercle).toBeVisible()
    expect((await page.locator('main').innerText()).trim()).toBe('')
    await verifierAccessibilite(page, 'page à lire qui arrive')

    laisserPasser()
    await expect(page.getByRole('heading', { level: 2, name: 'En savoir plus' })).toBeFocused()
    await expect(cercle).toHaveCount(0)
  })
}

for (const [ancre, ecran] of [
  ['#carnet', 'EcranCarnet'],
  ['#compte', 'EcranCompte'],
]) {
  test(`${ancre}, chargé à part lui aussi : le même cercle, puis l'écran`, async ({ page }) => {
    const laisserPasser = await retenir(page, ecran)
    await page.goto('/')
    await expect(page.getByRole('button', { name: /Jouer le Duel du jour/ })).toBeEnabled()
    await page.evaluate((adresse) => (window.location.hash = adresse), ancre)
    const cercle = page.getByRole('progressbar', { name: 'La page arrive' })
    await expect(cercle).toBeVisible()
    expect((await page.locator('main').innerText()).trim()).toBe('')

    laisserPasser()
    await expect(page.locator('main').getByRole('heading', { level: 2 }).first()).toBeVisible()
    await expect(cercle).toHaveCount(0)
  })
}

test("le jeu ne demande pas les pages à lire tant qu'on ne les ouvre pas", async ({ page }) => {
  const demandes: string[] = []
  page.on('request', (demande) => demandes.push(demande.url()))
  await page.goto('/')
  await expect(page.getByRole('button', { name: /Jouer le Duel du jour/ })).toBeEnabled()
  expect(demandes.filter((adresse) => PAGES.some(({ ecran }) => adresse.includes(ecran)))).toEqual([])
})

test("une page à lire dont le fichier a disparu le dit, et laisse revenir au jeu", async ({ page }) => {
  await page.route('**/assets/EcranEnSavoirPlus-*.js', (route) => route.fulfill({ status: 404, body: 'introuvable' }))
  await page.goto('/')
  await page.getByRole('contentinfo').getByRole('link', { name: 'En savoir plus' }).click()
  await expect(page.getByRole('heading', { name: "Cette page ne s'est pas chargée" })).toBeVisible()
  await page.getByRole('link', { name: /Retour au jeu/ }).click()
  await expect(page.getByRole('button', { name: /Jouer le Duel du jour/ })).toBeEnabled()
})
