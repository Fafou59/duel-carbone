import { readFileSync } from 'node:fs'
import { entetesPour, lireLesRegles } from '../scripts/lire-en-tetes.ts'
import { expect, test } from './essai.ts'
import { jouerUnDuel, SERVEUR_COMPLET } from './outils.ts'

/**
 * Les en-têtes de sécurité (ticket 116, docs/en-tetes-de-securite.md), tels qu'ils arrivent au navigateur. Que la CSP
 * ne bloque rien est vérifié par tous les parcours (essai.ts) ; ici, on vérifie que les en-têtes sont bien envoyés, que
 * la CSP protège vraiment, et que GoatCounter marche avec elle.
 */

/** dist/_headers : public/_headers, où le build a mis la liste des fichiers de /assets/. */
const regles = lireLesRegles(readFileSync(new URL('../dist/_headers', import.meta.url), 'utf8'))

test('chaque page et chaque fichier portent les en-têtes de public/_headers', async ({ request }) => {
  const accueil = await (await request.get(SERVEUR_COMPLET)).text()
  const code = /src="(\/assets\/index-[^"]+\.js)"/.exec(accueil)![1]
  for (const adresse of ['/', '/en-savoir-plus', '/classe', '/adresse-inconnue', '/favicon.svg', '/sw.js', code]) {
    const attendus = entetesPour(regles, adresse)
    expect(attendus).toHaveProperty('content-security-policy')
    expect((await request.get(SERVEUR_COMPLET + adresse)).headers(), adresse).toMatchObject(attendus)
    // vite preview, qui sert les autres parcours, envoie les mêmes.
    expect((await request.get(adresse)).headers(), `${adresse} (vite preview)`).toMatchObject(attendus)
  }
})

test('le navigateur ne garde longtemps que les fichiers de /assets/', async ({ request }) => {
  const cache = async (adresse: string) => (await request.get(SERVEUR_COMPLET + adresse)).headers()['cache-control']
  const accueil = await (await request.get(SERVEUR_COMPLET)).text()
  for (const fichier of accueil.match(/\/assets\/[^"]+/g)!) expect(await cache(fichier)).toBe('public, max-age=31536000, immutable')
  for (const adresse of ['/', '/en-savoir-plus', '/sw.js', '/rappel-sw.js', '/manifest.webmanifest']) {
    expect(await cache(adresse), adresse).toBe('public, max-age=0, must-revalidate')
  }
  // Un fichier pas encore arrivé, pendant une mise en ligne : gardé, il resterait introuvable un an.
  expect(await cache('/assets/index-absent.js')).toBe('public, max-age=0, must-revalidate')
})

test('les réponses du serveur, que _headers ne couvre pas, ont aussi les leurs', async ({ request }) => {
  const communs = entetesPour(regles, '/')
  delete communs['content-security-policy']
  for (const adresse of ['/api/inconnue', '/api/compte', '/rejoindre', '/rejoindre/K7RM4P']) {
    const entetes = (await request.get(SERVEUR_COMPLET + adresse, { maxRedirects: 0 })).headers()
    expect(entetes, adresse).toMatchObject(communs)
    expect(entetes['content-security-policy'], adresse).toBe("default-src 'none'; frame-ancestors 'none'")
  }
})

test.describe('la CSP à l’œuvre', () => {
  test.use({ blocagesAttendus: true })

  test("un script, un style ou une image qui ne viennent pas du jeu sont bloqués, et la surveillance le voit", async ({ page, blocages }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: /Jouer le Duel du jour/ })).toBeEnabled()
    await page.evaluate(() => {
      const script = document.createElement('script')
      script.textContent = 'window.scriptInvite = true'
      const style = document.createElement('style')
      style.textContent = 'body { color: red }'
      const image = new Image()
      image.src = 'https://exemple.fr/image.png'
      document.body.append(script, style, image)
    })
    await expect.poll(() => blocages.map((b) => b.split(' ')[0]).sort()).toEqual(['img-src', 'script-src-elem', 'style-src-elem'])
    expect(await page.evaluate(() => 'scriptInvite' in window)).toBe(false)
  })
})

test("l'image de partage se fabrique sur l'appareil, icônes comprises", async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: "S'entraîner" }).first().click()
  for (let n = 1; n <= 10; n++) {
    await jouerUnDuel(page, n)
    await page.keyboard.press('Enter')
  }
  // Une icône bloquée serait seulement absente de l'image : c'est la surveillance de la CSP (essai.ts) qui le verrait.
  const telechargement = page.waitForEvent('download')
  // Au clavier : un clic si tôt après l'arrivée de l'écran serait pris pour un double appui (src/ecrans/double-appui.ts).
  await page.getByRole('button', { name: "Enregistrer l'image" }).press('Enter')
  const octets = readFileSync(await (await telechargement).path())
  expect([octets.readUInt32BE(16), octets.readUInt32BE(20)]).toEqual([1080, 1920])
})

test('GoatCounter, dans sa version figée, compte la visite et les parties', async ({ page, baseURL }) => {
  // Il ne se charge que sur l'adresse publique du jeu : le navigateur croit y être, et reçoit le site construit ici.
  await page.route('https://duelcarbone.fr/**', async (route) => {
    const { pathname, search } = new URL(route.request().url())
    if (pathname.startsWith('/api/')) return route.fulfill({ status: 503, json: { erreur: 'absent' } })
    await route.fulfill({ response: await route.fetch({ url: `${baseURL}${pathname}${search}` }) })
  })
  // Une copie du vrai fichier : le navigateur vérifie son empreinte comme en production, sans dépendre du réseau.
  const copie = readFileSync(new URL('./copies/goatcounter-count.v5.js.txt', import.meta.url), 'utf8')
  const script = { contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }
  await page.route('https://gc.zgo.at/count.v5.js', (route) => route.fulfill({ ...script, body: copie }))
  // Les envois s'arrêtent ici : rien ne part chez GoatCounter.
  const recus: { p: string | null; q: string | null; e: string | null }[] = []
  await page.route('https://fafou59.goatcounter.com/**', async (route) => {
    const envoi = new URL(route.request().url())
    expect(envoi.pathname).toBe('/count')
    const lire = (cle: string) => envoi.searchParams.get(cle)
    recus.push({ p: lire('p'), q: lire('q'), e: lire('e') })
    await route.fulfill({ status: 200, body: '' })
  })

  await page.goto('https://duelcarbone.fr/?ref=qr-code-pc')
  // Une seule visite, comptée par le jeu (no_onload), avec sa provenance ; puis l'adresse redevient propre.
  await expect.poll(() => recus).toEqual([{ p: '/', q: '?ref=qr-code-pc', e: null }])
  await expect(page).toHaveURL('https://duelcarbone.fr/')
  await page.getByRole('button', { name: "S'entraîner" }).first().click()
  await expect.poll(() => recus.slice(1)).toEqual([{ p: 'partie_lancee/libre', q: null, e: 'true' }])

  // Un fichier modifié, même d'un caractère : le navigateur le refuse, et le jeu marche sans mesure.
  await page.unroute('https://gc.zgo.at/count.v5.js')
  await page.route('https://gc.zgo.at/count.v5.js', (route) => route.fulfill({ ...script, body: `${copie} ` }))
  await page.goto('https://duelcarbone.fr/?ref=qr-code-pc')
  await expect(page).toHaveURL('https://duelcarbone.fr/')
  // Le jeu se rouvre dans la partie commencée plus haut.
  await expect(page.getByText('Duel 1/10', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => 'goatcounter' in window)).toBe(false)
  expect(recus).toHaveLength(2)
})
