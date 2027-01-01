import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { configDefaults } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'
import { entetesDuSite } from './scripts/en-tetes.ts'
import { pagesFixes } from './scripts/pages-fixes.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // En savoir plus, Mentions légales et la page « introuvable », avec leur texte, lisibles sans JavaScript.
    pagesFixes(),
    // Les en-têtes de public/_headers, pour « vite preview » et les tests de bout en bout.
    entetesDuSite(),
    // L'application installable et jouable hors ligne (ticket #16) : le manifeste et le service worker.
    VitePWA({
      // « prompt » : une nouvelle version attend qu'on l'applique. C'est le jeu qui décide quand (sur l'accueil,
      // jamais en pleine Partie) : voir src/navigateur/mise-a-jour.ts.
      registerType: 'prompt',
      // Le service worker est enregistré par notre code (mise-a-jour.ts), pas par un script ajouté à la page.
      injectRegister: false,
      manifest: {
        id: '/',
        name: 'Duel Carbone',
        short_name: 'Duel Carbone',
        description: "Lequel émet le plus ? Un jeu pour deviner quel geste du quotidien émet le plus de CO2e. Chiffres de l'ADEME.",
        lang: 'fr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#1F6F50',
        background_color: '#F6F4EE',
        categories: ['games', 'education'],
        icons: [
          { src: '/application/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/application/icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/application/icone-masquable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Tout le jeu est gardé en copie à la première visite (environ 1,5 Mo) : le code, les styles, le calendrier
        // des Duels du jour et les icônes. Une Partie se joue ensuite sans réseau.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        // Sauf l'image des aperçus de lien (50 Ko) : elle ne sert qu'aux réseaux sociaux, jamais pendant le jeu.
        globIgnores: ['**/apercu-partage.png'],
        // Hors ligne, toute adresse ouverte dans le navigateur affiche le jeu (index.html)… sauf les fichiers
        // (un nom avec une extension : robots.txt, sitemap.xml, l'image de partage), qui restent eux-mêmes,
        // ni les adresses du serveur (/api/…, le Rang du jour).
        navigateFallbackDenylist: [/\/[^/]+\.[^/]+$/, /^\/api\//],
        // Les copies d'une ancienne version sont effacées dès que la nouvelle prend la main.
        cleanupOutdatedCaches: true,
        // Le Rappel du matin (ADR 0008) : ce que fait le service worker quand un push arrive, et au toucher de la
        // notification (public/rappel-sw.js, ajouté tel quel au service worker de Workbox).
        importScripts: ['/rappel-sw.js'],
      },
    }),
  ],
  test: {
    // jsdom simule un navigateur dans Node.js, pour tester les composants React sans ouvrir de vraie page.
    environment: 'jsdom',
    // Chaque fichier de test reste dans son propre bac à sable (un contexte « vm » de Node), mais jsdom n'est créé
    // qu'une fois par fil d'exécution au lieu d'une fois par fichier : 832 tests en 23 s au lieu de 93 s
    // (ticket #119). L'isolation entre fichiers est gardée, contrairement à isolate: false.
    pool: 'vmThreads',
    // Revers de ce réglage : tous les fils jouent leurs tests en même temps (la création de jsdom ne les étale plus),
    // et sur une machine chargée un test peut dépasser les 5 s prévues par défaut sans être faux. On laisse 10 s ;
    // l'attente des éléments à l'écran est élargie de même dans src/test/setup.ts.
    testTimeout: 10_000,
    setupFiles: './src/test/setup.ts',
    // Vitest ne lance pas les tests de bout en bout (Playwright, dossier e2e), ni ceux du Durable Object de la
    // Séance (serveur/objet, qui ont leur propre configuration : vitest.objet.config.ts), ni les copies du projet
    // rangées dans .claude/worktrees (les sessions parallèles).
    exclude: [...configDefaults.exclude, 'e2e/**', 'serveur/objet/**', '.claude/**'],
  },
})
