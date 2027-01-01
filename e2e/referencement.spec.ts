import { expect, test } from '@playwright/test'

/**
 * Ce que reçoivent les robots (moteurs de recherche, aperçus de lien), servi par le site construit.
 * Le contenu des balises est vérifié par src/referencement.test.ts ; ici, on vérifie que les fichiers sont bien
 * servis, sans JavaScript, et que le service worker (le mode hors ligne) ne les remplace pas par le jeu.
 */

/**
 * Le serveur complet (wrangler dev, playwright.config.ts) : il sert dist/ comme Cloudflare en production, avec ses
 * règles (adresses sans « .html », page 404). vite preview, lui, renvoie le jeu pour toute adresse inconnue.
 */
const SERVEUR_COMPLET = 'http://localhost:8788'

/** Les dimensions d'une image PNG, lues dans son en-tête (largeur et hauteur aux octets 16 et 20). */
const dimensionsPng = (octets: Buffer) => ({ largeur: octets.readUInt32BE(16), hauteur: octets.readUInt32BE(20) })

test("l'image de partage est un PNG de 1200 × 630", async ({ request }) => {
  const reponse = await request.get('/apercu-partage.png')
  expect(reponse.status()).toBe(200)
  expect(reponse.headers()['content-type']).toBe('image/png')
  expect(dimensionsPng(await reponse.body())).toEqual({ largeur: 1200, hauteur: 630 })
})

test('robots.txt et sitemap.xml sont servis tels quels', async ({ request }) => {
  const robots = await request.get('/robots.txt')
  expect(robots.status()).toBe(200)
  expect(await robots.text()).toContain('Sitemap: https://duelcarbone.fr/sitemap.xml')

  const plan = await request.get('/sitemap.xml')
  expect(plan.status()).toBe(200)
  expect(plan.headers()['content-type']).toMatch(/xml/)
  expect(await plan.text()).toContain('<loc>https://duelcarbone.fr/</loc>')
  expect(await plan.text()).toContain('<loc>https://duelcarbone.fr/en-savoir-plus</loc>')
  expect(await plan.text()).toContain('<loc>https://duelcarbone.fr/classe</loc>')
  expect(await plan.text()).toContain('<loc>https://duelcarbone.fr/groupe</loc>')
})

test('les pages à lire sont servies à leur propre adresse, et une adresse inconnue reçoit la page « introuvable » (404)', async ({
  request,
}) => {
  const enSavoirPlus = await request.get(`${SERVEUR_COMPLET}/en-savoir-plus`)
  expect(enSavoirPlus.status()).toBe(200)
  expect(await enSavoirPlus.text()).toContain('<link rel="canonical" href="https://duelcarbone.fr/en-savoir-plus" />')

  const classe = await request.get(`${SERVEUR_COMPLET}/classe`)
  expect(classe.status()).toBe(200)
  expect(await classe.text()).toContain('<link rel="canonical" href="https://duelcarbone.fr/classe" />')
  expect(await classe.text()).not.toContain('noindex')

  const groupe = await request.get(`${SERVEUR_COMPLET}/groupe`)
  expect(groupe.status()).toBe(200)
  expect(await groupe.text()).toContain('<link rel="canonical" href="https://duelcarbone.fr/groupe" />')
  expect(await groupe.text()).not.toContain('noindex')

  const mentions = await request.get(`${SERVEUR_COMPLET}/mentions-legales`)
  expect(mentions.status()).toBe(200)
  expect(await mentions.text()).toContain('<meta name="robots" content="noindex" />')

  // La forme avec une barre finale renvoie vers la forme officielle, sans barre.
  const avecBarre = await request.get(`${SERVEUR_COMPLET}/en-savoir-plus/`, { maxRedirects: 0 })
  expect(avecBarre.status()).toBeGreaterThanOrEqual(300)
  expect(avecBarre.status()).toBeLessThan(400)
  expect(avecBarre.headers()['location']).toMatch(/\/en-savoir-plus$/)

  const inconnue = await request.get(`${SERVEUR_COMPLET}/classe-verte`)
  expect(inconnue.status()).toBe(404)
  // React écrit l'apostrophe sous sa forme HTML (&#x27;) : le navigateur l'affiche pareil.
  expect(await inconnue.text()).toMatch(/Cette page n(?:'|&#x27;)existe pas/)
  // Les adresses du serveur gardent leurs propres réponses.
  expect((await request.get(`${SERVEUR_COMPLET}/api/inconnue`)).headers()['content-type']).toMatch(/json/)
})

test.describe('sans JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('la page présente le jeu et dit comment jouer', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Duel Carbone' })).toBeVisible()
    await expect(page.getByText(/Lequel émet le plus/).first()).toBeVisible()
    await expect(page.getByRole('link', { name: /Impact C O 2/ })).toHaveAttribute('href', 'https://impactco2.fr')
    await expect(page.getByText(/active JavaScript/)).toBeVisible()
    await expect(page.getByRole('link', { name: 'En savoir plus sur le jeu et ses chiffres' })).toHaveAttribute(
      'href',
      '/en-savoir-plus',
    )
  })

  test("En savoir plus se lit en entier, et son sommaire mène à chaque partie", async ({ page }) => {
    await page.goto(`${SERVEUR_COMPLET}/en-savoir-plus`)
    await expect(page.getByRole('heading', { level: 2, name: 'En savoir plus' })).toBeVisible()
    await expect(page.getByRole('heading', { name: "D'où viennent les chiffres" })).toBeAttached()
    await page.getByRole('navigation', { name: 'Sommaire' }).getByRole('link', { name: "D'où viennent les chiffres" }).click()
    await expect(page).toHaveURL(/\/en-savoir-plus#lecture-/)
    await expect(page.getByRole('heading', { name: "D'où viennent les chiffres" })).toBeInViewport()
    // Le pied de page mène aux Mentions légales, elles aussi lisibles sans JavaScript.
    await page.getByRole('contentinfo').getByRole('link', { name: 'Mentions légales' }).click()
    await expect(page.getByRole('heading', { level: 2, name: 'Mentions légales et vie privée' })).toBeVisible()
  })
})

test.describe('sans JavaScript, la page pour la classe', () => {
  test.use({ javaScriptEnabled: false })

  test("se lit en entier, depuis le lien de l'accueil, et mène à la création d'une séance", async ({ page }) => {
    await page.goto(`${SERVEUR_COMPLET}/classe`)
    await expect(page.getByRole('heading', { level: 2, name: 'Faire jouer une classe' })).toBeVisible()
    await expect(page.getByText(/Personne n'a besoin de la rejoindre/)).toBeVisible()
    await page.getByRole('navigation', { name: 'Sommaire' }).getByRole('link', { name: 'De quoi faire parler la classe' }).click()
    await expect(page).toHaveURL(/\/classe#lecture-debat$/)
    await expect(page.getByRole('heading', { name: 'De quoi faire parler la classe' })).toBeInViewport()
    await expect(page.getByRole('link', { name: 'Animer une séance →' })).toHaveAttribute('href', '/#animer')
  })
})

test.describe('sans JavaScript, la page pour les groupes', () => {
  test.use({ javaScriptEnabled: false })

  test("se lit en entier, et mène à la création d'une séance", async ({ page }) => {
    await page.goto(`${SERVEUR_COMPLET}/groupe`)
    await expect(page.getByRole('heading', { level: 2, name: 'Animer un groupe' })).toBeVisible()
    await expect(page.getByText(/Si tu connais Kahoot/)).toBeVisible()
    await page.getByRole('navigation', { name: 'Sommaire' }).getByRole('link', { name: 'De quoi faire parler le groupe' }).click()
    await expect(page).toHaveURL(/\/groupe#lecture-discussion$/)
    await expect(page.getByRole('heading', { name: 'De quoi faire parler le groupe' })).toBeInViewport()
    await expect(page.getByRole('link', { name: 'Animer une séance →' })).toHaveAttribute('href', '/#animer')
  })
})

test("les anciennes adresses (#en-savoir-plus, #mentions-legales) mènent à la nouvelle, sans recharger", async ({ page }) => {
  await page.goto('/#en-savoir-plus')
  await expect(page.getByRole('heading', { level: 2, name: 'En savoir plus' })).toBeVisible()
  await expect(page).toHaveURL(/\/en-savoir-plus$/)
  await page.goto('/#mentions-legales')
  await expect(page).toHaveURL(/\/mentions-legales$/)
})

test('une Partie reste en place pendant la lecture, et « Retour au jeu » la retrouve', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: "S'entraîner" }).first().click()
  await expect(page.getByText('Duel 1/10')).toBeVisible()
  await page.getByRole('contentinfo').getByRole('link', { name: 'En savoir plus' }).click()
  await expect(page).toHaveURL(/\/en-savoir-plus$/)
  await expect(page.getByRole('heading', { level: 2, name: 'En savoir plus' })).toBeVisible()
  await page.getByRole('link', { name: '← Retour au jeu' }).click()
  await expect(page.getByText('Duel 1/10')).toBeVisible()
})

test('avec JavaScript, la présentation laisse la place au jeu', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: "S'entraîner" }).first()).toBeVisible()
  await expect(page.getByText(/active JavaScript/)).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
})

test.describe('avec le service worker (mode hors ligne)', () => {
  // Les autres tests le coupent (playwright.config.ts) ; ici, on veut justement le voir à l'œuvre.
  test.use({ serviceWorkers: 'allow' })

  test("ne remplace ni robots.txt, ni sitemap.xml, ni l'image de partage par le jeu", async ({ page }) => {
    await page.goto('/')
    // On attend que le service worker soit installé et pilote la page (il se met en place à la première visite).
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)

    // L'image de partage ne sert qu'aux réseaux : elle n'est pas gardée en copie sur l'appareil des joueurs.
    const copies = await page.evaluate(async () => {
      const adresses: string[] = []
      for (const nom of await caches.keys()) {
        for (const requete of await (await caches.open(nom)).keys()) adresses.push(requete.url)
      }
      return adresses
    })
    expect(copies.some((adresse) => adresse.includes('apercu-partage'))).toBe(false)

    // Ouvrir ces adresses dans le navigateur ne doit pas afficher le jeu (la page de secours du service worker).
    await page.goto('/robots.txt')
    await expect(page.locator('body')).toContainText('Sitemap: https://duelcarbone.fr/sitemap.xml')
    await page.goto('/sitemap.xml')
    await expect(page.locator('body')).toContainText('https://duelcarbone.fr/')
    await expect(page.locator('#root')).toHaveCount(0)
    const image = await page.goto('/apercu-partage.png')
    expect(image?.headers()['content-type']).toBe('image/png')

    // Les pages fixes sont gardées en copie : le jeu installé les affiche aussi sans réseau.
    expect(copies.some((adresse) => adresse.includes('en-savoir-plus.html'))).toBe(true)
    expect(copies.some((adresse) => adresse.includes('mentions-legales.html'))).toBe(true)
    expect(copies.some((adresse) => adresse.includes('classe.html'))).toBe(true)
    expect(copies.some((adresse) => adresse.includes('groupe.html'))).toBe(true)
  })
})
