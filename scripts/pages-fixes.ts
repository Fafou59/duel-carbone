/**
 * Les pages fixes au build (le « pré-rendu ») : En savoir plus, Mentions légales et la page « introuvable » deviennent
 * des fichiers HTML qui contiennent déjà leur texte (dist/en-savoir-plus.html…). Cloudflare les sert à leur propre
 * adresse (/en-savoir-plus), gratuitement et sans appeler le serveur ; un moteur de recherche les lit sans lancer le
 * JavaScript du jeu.
 *
 * Comment : une fois le jeu construit, un second build, à part, prépare src/pages-fixes/rendu.tsx pour Node (les
 * écrans React, sans les styles) ; on l'exécute, et il écrit une page par écran, à partir du index.html construit.
 *
 * Quand : à l'étape « writeBundle », avant que vite-plugin-pwa dresse la liste des fichiers gardés hors ligne
 * (« closeBundle ») : les pages fixes en font partie, et le jeu installé les affiche aussi sans réseau.
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import react from '@vitejs/plugin-react'
import { build, type Plugin } from 'vite'

type Rendu = { fabriquerLesPagesFixes: (gabarit: string) => { fichier: string; html: string }[] }

export function pagesFixes(): Plugin {
  let racine = process.cwd()
  return {
    name: 'duel-carbone:pages-fixes',
    apply: 'build',
    configResolved(config) {
      racine = config.root
    },
    writeBundle: {
      // Après l'écriture de index.html, et avant les autres extensions (vite-plugin-pwa attend « closeBundle »).
      sequential: true,
      async handler(options) {
        const sortie = options.dir ?? resolve(racine, 'dist')
        // Dans node_modules, pour que le code préparé trouve React (il n'est pas recopié dans le build pour Node).
        const atelier = resolve(racine, 'node_modules/.cache/pages-fixes')
        await rm(atelier, { recursive: true, force: true })
        await mkdir(atelier, { recursive: true })
        await build({
          configFile: false,
          root: racine,
          logLevel: 'warn',
          plugins: [react()],
          build: {
            ssr: resolve(racine, 'src/pages-fixes/rendu.tsx'),
            outDir: atelier,
            emptyOutDir: true,
            minify: false,
            rollupOptions: { output: { entryFileNames: 'rendu.mjs' } },
          },
        })
        const { fabriquerLesPagesFixes } = (await import(pathToFileURL(join(atelier, 'rendu.mjs')).href)) as Rendu
        const gabarit = await readFile(join(sortie, 'index.html'), 'utf8')
        for (const { fichier, html } of fabriquerLesPagesFixes(gabarit)) await writeFile(join(sortie, fichier), html)
        await rm(atelier, { recursive: true, force: true })
      },
    },
  }
}
