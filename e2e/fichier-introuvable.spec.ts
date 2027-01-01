import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { entetesPour, lireLesRegles } from '../scripts/lire-en-tetes.ts'
import { expect, test } from './essai.ts'

/**
 * Un fichier demandé pendant les quelques secondes d'une mise en ligne, avant qu'il ne soit arrivé partout (ticket
 * 116). Cloudflare ajoute le cache long de /assets/ à sa réponse « introuvable » aussi : le navigateur la garderait un
 * an. Le jeu doit s'en remettre. Un vrai petit serveur, et non page.route, qui coupe le cache du navigateur.
 */
const TYPES: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png' }

/** Sert dist/ avec les en-têtes du site ; les fichiers qui correspondent à `manquant` sont introuvables une fois. */
async function servir(manquant: RegExp) {
  const regles = lireLesRegles(await readFile(new URL('../public/_headers', import.meta.url), 'utf8'))
  const dejaManques = new Set<string>()
  const serveur = createServer(async (requete, reponse) => {
    const { pathname } = new URL(requete.url!, 'http://localhost')
    for (const [nom, valeur] of Object.entries(entetesPour(regles, pathname))) reponse.setHeader(nom, valeur)
    const introuvable = () => reponse.writeHead(404, { 'Content-Type': 'text/html' }).end('introuvable')
    if (manquant.test(pathname) && !dejaManques.has(pathname)) {
      dejaManques.add(pathname)
      return introuvable()
    }
    const fichier = pathname === '/' ? '/index.html' : pathname
    try {
      const contenu = await readFile(new URL(`../dist${fichier}`, import.meta.url))
      reponse.writeHead(200, { 'Content-Type': TYPES[fichier.split('.').at(-1)!] ?? 'application/json' }).end(contenu)
    } catch {
      introuvable()
    }
  })
  await new Promise<void>((pret) => serveur.listen(0, pret))
  return { adresse: `http://localhost:${(serveur.address() as AddressInfo).port}`, fermer: () => serveur.close() }
}

test('le code du jeu : « Recharger la page » le retrouve, alors que recharger soi-même ne suffit pas', async ({ page }) => {
  const { adresse, fermer } = await servir(/^\/assets\/index-.*\.js$/)
  await page.goto(adresse)
  const recharger = page.getByRole('button', { name: 'Recharger la page' })
  await expect(recharger).toBeVisible()
  // La réponse « introuvable » est bien restée dans le navigateur : c'est ce que le bouton répare.
  await page.reload()
  await expect(recharger).toBeVisible()
  await recharger.click()
  await expect(page.getByRole('button', { name: /Jouer le Duel du jour/ })).toBeEnabled()
  fermer()
})

test("un écran chargé à part : le jeu se recharge tout seul et l'écran s'ouvre", async ({ page }) => {
  const { adresse, fermer } = await servir(/^\/assets\/EcranCarnet-.*\.js$/)
  await page.goto(`${adresse}/#carnet`)
  await expect(page.getByRole('heading', { level: 2, name: 'Carnet des gestes' })).toBeVisible()
  fermer()
})
