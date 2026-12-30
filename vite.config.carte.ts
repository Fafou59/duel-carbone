/**
 * La carte du premier chargement (npm run carte, ticket #118) : le jeu est construit comme d'habitude, puis chaque
 * fichier source est dessiné en rectangle, d'autant plus grand qu'il prend de place. La page s'ouvre toute seule.
 *
 * Une configuration à part, pour que la construction normale (npm run build) ne change pas. Tout est écrit dans
 * node_modules/.carte, un dossier que Git ignore et que rien ne publie.
 *
 * La carte pèse le code avant qu'il soit tassé (minifié) : elle dit QUI est là, pas combien il pèse à l'arrivée. Les
 * vraies tailles sont celles que la construction affiche dans le terminal. L'option « sourcemap » du plugin donnerait
 * les tailles tassées, mais l'Instantané (un fichier JSON) disparaîtrait de la carte.
 */
import { visualizer } from 'rollup-plugin-visualizer'
import { mergeConfig, type PluginOption } from 'vite'
import configurationDuJeu from './vite.config.ts'

export default mergeConfig(configurationDuJeu, {
  build: { outDir: 'node_modules/.carte/site', emptyOutDir: true },
  plugins: [
    visualizer({
      filename: 'node_modules/.carte/carte.html',
      title: 'Duel Carbone : la carte du premier chargement',
      gzipSize: true,
      open: true,
    }) as PluginOption,
  ],
})
