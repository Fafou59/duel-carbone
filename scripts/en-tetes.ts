/**
 * Les en-têtes de public/_headers, pour « vite preview » (ticket 116).
 *
 * Cloudflare lit ce fichier et ajoute ces en-têtes à ses réponses ; vite preview, lui, ne le connaît pas. Ce petit
 * module le lit à sa place : les tests de bout en bout jouent alors avec les mêmes protections que les joueurs, et un
 * blocage de la CSP s'y voit avant la mise en ligne.
 */
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { entetesPour, lireLesRegles } from './lire-en-tetes.ts'

/** Les règles du projet. */
const reglesDuSite = () => lireLesRegles(readFileSync(new URL('../public/_headers', import.meta.url), 'utf8'))

/** Ajoute ces en-têtes aux réponses de « vite preview ». */
export function entetesDuSite(): Plugin {
  return {
    name: 'duel-carbone:en-tetes',
    configurePreviewServer(serveur) {
      const regles = reglesDuSite()
      serveur.middlewares.use((requete, reponse, suite) => {
        const { pathname } = new URL(requete.url ?? '/', 'http://localhost')
        const entetes = entetesPour(regles, pathname)
        for (const [nom, valeur] of Object.entries(entetes)) reponse.setHeader(nom, valeur)
        suite()
      })
    },
  }
}
