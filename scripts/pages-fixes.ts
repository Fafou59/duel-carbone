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
import { build, type Plugin, type Rolldown } from 'vite'
import type { FichiersDeLaPage } from '../src/pages-fixes/composer.ts'

/** L'écran de chaque page chargée à part (src/ecrans/pages-a-lire.ts). La page « introuvable » est dans le code principal. */
const ECRANS_A_PART = {
  enSavoirPlus: 'EcranEnSavoirPlus.tsx',
  mentionsLegales: 'EcranMentionsLegales.tsx',
  classe: 'EcranClasse.tsx',
  groupe: 'EcranGroupe.tsx',
}

type Rendu = {
  fabriquerLesPagesFixes: (gabarit: string, fichiers: Record<string, FichiersDeLaPage>) => { fichier: string; html: string }[]
}

/** Les fichiers dont chaque page chargée à part a besoin, en plus de ceux du jeu, tels que Vite les a nommés. */
function fichiersDesPages(bundle: Rolldown.OutputBundle, base: string): Record<string, FichiersDeLaPage> {
  const morceaux = Object.values(bundle).filter((fichier) => fichier.type === 'chunk')
  /** Un morceau et tous ceux qu'il importe d'emblée. */
  const avecSesImports = (depart: Rolldown.OutputChunk[]) => {
    const vus = new Set(depart)
    for (const morceau of vus) for (const nom of morceau.imports) for (const m of morceaux) if (m.fileName === nom) vus.add(m)
    return vus
  }
  const styles = (groupe: Set<Rolldown.OutputChunk>) => [...groupe].flatMap((m) => [...(m.viteMetadata?.importedCss ?? [])])
  const duJeu = avecSesImports(morceaux.filter((m) => m.isEntry))
  const stylesDuJeu = new Set(styles(duJeu))
  return Object.fromEntries(
    Object.entries(ECRANS_A_PART).map(([page, ecran]) => {
      const morceau = morceaux.find((m) => m.facadeModuleId?.replaceAll('\\', '/').endsWith(`/src/ecrans/${ecran}`))
      if (!morceau) throw new Error(`Pages fixes : ${ecran} n'est plus chargé à part (voir src/ecrans/pages-a-lire.ts).`)
      const dela = avecSesImports([morceau])
      return [
        page,
        {
          codes: [...dela].filter((m) => !duJeu.has(m)).map((m) => base + m.fileName),
          styles: [...new Set(styles(dela))].filter((s) => !stylesDuJeu.has(s)).map((s) => base + s),
        },
      ]
    }),
  )
}

export function pagesFixes(): Plugin {
  let racine = process.cwd()
  let base = '/'
  return {
    name: 'duel-carbone:pages-fixes',
    apply: 'build',
    configResolved(config) {
      racine = config.root
      base = config.base
    },
    writeBundle: {
      // Après l'écriture de index.html, et avant les autres extensions (vite-plugin-pwa attend « closeBundle »).
      sequential: true,
      async handler(options, bundle) {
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
        for (const { fichier, html } of fabriquerLesPagesFixes(gabarit, fichiersDesPages(bundle, base))) await writeFile(join(sortie, fichier), html)
        await rm(atelier, { recursive: true, force: true })
      },
    },
  }
}
