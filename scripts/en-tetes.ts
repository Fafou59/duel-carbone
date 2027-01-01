/**
 * Les en-têtes de public/_headers, au build et dans « vite preview » (ticket 116).
 *
 * Au build : le cache d'un an de « /assets/* » est réécrit fichier par fichier dans dist/_headers. Cloudflare applique
 * ses règles à l'adresse demandée, même quand il répond « introuvable ». Un fichier demandé pendant les quelques secondes
 * d'une mise en ligne, avant d'être arrivé partout, resterait alors introuvable un an dans le navigateur du joueur. Avec
 * la liste exacte, un fichier absent n'a pas de règle : il sera redemandé la fois suivante.
 *
 * Le build vérifie aussi que la CSP admet chaque <script> et <style> écrit dans les pages construites : Vite les réécrit
 * (il raccourcit les styles), et sans JavaScript, personne ne signalerait le blocage.
 *
 * Dans vite preview : Cloudflare lit ce fichier tout seul, vite preview non. On le lit à sa place : les tests de bout en
 * bout jouent ainsi avec les mêmes protections que les joueurs, et un blocage de la CSP s'y voit avant la mise en ligne.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Plugin } from 'vite'
import { verifierLesBlocs } from './empreintes.ts'
import { detaillerLesFichiers, entetesPour, lireLesRegles } from './lire-en-tetes.ts'

export function entetesDuSite(): Plugin {
  let sortie = 'dist'
  return {
    name: 'duel-carbone:en-tetes',
    configResolved(config) {
      sortie = resolve(config.root, config.build.outDir)
    },
    writeBundle: {
      // Après les autres plugins : les pages fixes (pages-fixes.ts) s'écrivent au même moment.
      order: 'post',
      sequential: true,
      async handler(_options, fichiers) {
        const entetes = join(sortie, '_headers')
        const texte = await readFile(entetes, 'utf8')
        const adresses = Object.keys(fichiers).map((fichier) => `/${fichier}`)
        await writeFile(entetes, detaillerLesFichiers(texte, '/assets/*', adresses))

        const csp = entetesPour(lireLesRegles(texte), '/')['content-security-policy']
        const pages = (await readdir(sortie)).filter((fichier) => fichier.endsWith('.html'))
        for (const page of pages) verifierLesBlocs(page, await readFile(join(sortie, page), 'utf8'), csp)
      },
    },
    configurePreviewServer(serveur) {
      const regles = lireLesRegles(readFileSync(join(sortie, '_headers'), 'utf8'))
      serveur.middlewares.use((requete, reponse, suite) => {
        const { pathname } = new URL(requete.url ?? '/', 'http://localhost')
        for (const [nom, valeur] of Object.entries(entetesPour(regles, pathname))) reponse.setHeader(nom, valeur)
        suite()
      })
    },
  }
}
