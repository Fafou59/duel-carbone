import { test as essaiDeBase, expect, type BrowserContext } from '@playwright/test'

/**
 * Le « test » de tous les parcours : celui de Playwright, plus une surveillance de la CSP (ticket 116).
 *
 * La CSP (public/_headers) dit au navigateur ce que la page a le droit de charger. Un blocage ne se voit pas toujours à
 * l'écran (une image absente, un style perdu) : le navigateur le signale par l'événement « securitypolicyviolation ».
 * On l'écoute dans chaque page, et le test échoue s'il y en a eu un seul. Chaque parcours vérifie ainsi la CSP.
 */

/** Ajoute à `blocages` ceux de toutes les pages du navigateur `contexte`. À appeler avant d'y ouvrir une page. */
async function surveillerLaCsp(contexte: BrowserContext, blocages: string[]): Promise<void> {
  await contexte.exposeFunction('noterUnBlocage', (blocage: string) => void blocages.push(blocage))
  await contexte.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (b) => {
      // Ouvrir directement une image ou le plan du site : Chrome fabrique une page autour, avec ses propres styles en
      // ligne, que la CSP bloque. Ce n'est pas le jeu, et le contenu s'affiche quand même.
      if (document.contentType !== 'text/html') return
      const { noterUnBlocage } = window as unknown as { noterUnBlocage: (blocage: string) => void }
      noterUnBlocage(`${b.effectiveDirective} bloque ${b.blockedURI} (page ${b.documentURI}, ${b.sourceFile}:${b.lineNumber})`)
    })
  })
}

export const test = essaiDeBase.extend<{ blocagesAttendus: boolean; blocages: string[] }>({
  /** Vrai dans le seul test qui provoque un blocage pour vérifier la surveillance elle-même. */
  blocagesAttendus: [false, { option: true }],
  blocages: [
    async ({ browser, context, blocagesAttendus }, utiliser) => {
      const blocages: string[] = []
      await surveillerLaCsp(context, blocages)
      // Une Séance ouvre un navigateur par appareil (browser.newContext) : ceux-là sont surveillés aussi.
      const ouvrir = browser.newContext
      browser.newContext = async (...options) => {
        const contexte = await ouvrir.apply(browser, options)
        await surveillerLaCsp(contexte, blocages)
        return contexte
      }
      await utiliser(blocages)
      browser.newContext = ouvrir
      if (!blocagesAttendus) expect(blocages, 'la CSP a bloqué quelque chose (public/_headers)').toEqual([])
    },
    { auto: true },
  ],
})
export { expect }
