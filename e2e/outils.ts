import AxeBuilder from '@axe-core/playwright'
import { expect, type Locator, type Page } from '@playwright/test'

/** Le site servi avec son Worker : wrangler dev (playwright.config.ts), ou l'aperçu essayé. */
export const SERVEUR_COMPLET = process.env.APERCU ?? 'http://localhost:8788'

/**
 * Appuie sur Tab jusqu'à atteindre l'élément dont le nom correspond, comme un joueur sans souris.
 * À chaque arrêt, l'élément atteint doit montrer un indicateur de focus (un contour) : sinon, le joueur
 * ne saurait pas où il se trouve. Renvoie le texte de l'élément atteint.
 */
export async function tabulerJusqua(page: Page, nom: RegExp, maximum = 40): Promise<string> {
  const vus: string[] = []
  for (let i = 0; i < maximum; i++) {
    await page.keyboard.press('Tab')
    const atteint = await page.evaluate(() => {
      const element = document.activeElement
      // Le focus est sorti de la page (après le dernier élément) : rien n'est atteint.
      if (!element || element === document.body) return null
      const style = getComputedStyle(element)
      const contour = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
      return {
        texte: (element.getAttribute('aria-label') ?? element.textContent ?? '').replace(/\s+/g, ' ').trim(),
        visible: contour || style.boxShadow !== 'none',
      }
    })
    if (!atteint) break
    const { texte, visible } = atteint
    expect(visible, `focus sans contour visible sur « ${texte} »`).toBe(true)
    vus.push(texte)
    if (nom.test(texte)) return texte
  }
  throw new Error(`« ${nom} » introuvable au clavier. Éléments atteints : ${vus.join(' | ')}`)
}

/** L'élément qui a le focus, pour vérifier où se trouve le joueur au clavier. */
export const focus = (page: Page): Locator => page.locator(':focus')

/**
 * Attend que le jeu ait fini de fermer une fenêtre qu'il retire de la page (détail d'un Duel, annonce, QR code).
 * À la fermeture, le navigateur cache la fenêtre et rend aussitôt le focus ; le jeu ne l'apprend qu'un instant après,
 * et place alors le focus à son tour. Une touche entre les deux serait détournée. « Cachée » (toBeHidden, ou un rôle
 * introuvable) est donc vrai trop tôt : on attend que la balise elle-même ait disparu.
 */
export async function attendreLaFermeture(page: Page, balise: '.panneau' | '.annonce-thematique' | '.survie__annonce' | '.qr-code'): Promise<void> {
  await expect(page.locator(`dialog${balise}`)).toHaveCount(0)
}

/** Attend la fin des animations d'apparition (pas celles qui tournent en boucle, comme la frise). */
export async function attendreLesAnimations(page: Page): Promise<void> {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  )
}

/**
 * Analyse automatique de l'accessibilité de l'écran affiché (axe-core) : contrastes, noms des boutons,
 * structure des tableaux, rôles ARIA… selon les règles WCAG 2.2 niveaux A et AA.
 *
 * axe-core ne regarde pas le contraste d'un bouton désactivé (aria-disabled). Or les cartes révélées le sont toutes, et c'est là que
 * s'affichent le résultat et « ✗ Ton choix » : on les réactive le temps de l'analyse (#236).
 */
export async function verifierAccessibilite(page: Page, ecran: string): Promise<void> {
  await attendreLesAnimations(page)
  const cartes = await page.evaluateHandle(() => {
    const revelees = [...document.querySelectorAll(".carte[aria-disabled='true']")]
    for (const carte of revelees) carte.removeAttribute('aria-disabled')
    return revelees
  })
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'])
    .analyze()
  await cartes.evaluate((revelees) => {
    for (const carte of revelees) carte.setAttribute('aria-disabled', 'true')
  })
  const resume = violations.map((v) => `${v.id} (${v.impact}) : ${v.help}\n    ${v.nodes.map((n) => n.target.join(' ')).join('\n    ')}`)
  expect(resume, `Défauts d'accessibilité sur l'écran « ${ecran} »`).toEqual([])
}

/**
 * Joue le Duel affiché au clavier : passe l'annonce s'il est thématique, choisit avec la touche donnée,
 * puis renvoie le verdict (vrai : bonne réponse).
 */
export async function jouerUnDuel(page: Page, numero: number, touche: '1' | '2' = '1'): Promise<boolean> {
  await expect(page.getByText(`Duel ${numero}/10`, { exact: true })).toBeVisible()
  // Un Duel thématique s'ouvre sur son annonce : le focus est sur « Au Duel ! », Entrée la ferme.
  // (On teste la présence de l'étiquette, pas sa visibilité : elle apparaît en grandissant depuis une taille nulle.)
  if ((await page.locator('.partie__entete .difficulte--thematique').count()) > 0) {
    const annonce = page.getByRole('dialog', { name: /Duel thématique/ })
    await expect(annonce).toBeVisible()
    await expect(focus(page)).toHaveText('Au duel !')
    await page.keyboard.press('Enter')
    await attendreLaFermeture(page, '.annonce-thematique')
    // Le jeu rend le focus à « Duel n/10 » : tant qu'il est encore dans l'annonce, les touches 1 et 2 lui
    // reviennent (et sont ignorées). On attend donc qu'il soit revenu avant de choisir.
    await expect(focus(page)).toHaveText(`Duel ${numero}/10`)
  }
  await page.keyboard.press(touche)
  const verdict = page.locator('.duel__verdict')
  await expect(verdict).toBeVisible()
  return (await verdict.textContent())?.includes('Bonne réponse') ?? false
}

/**
 * Impose une police large à toute la page, ou l'enlève : un titre qui tient avec celle de la machine peut déborder avec
 * une autre. Par une feuille de style fabriquée en JavaScript : la CSP refuse un <style> ajouté à la page (page.addStyleTag).
 */
export const imposerUnePoliceLarge = (page: Page, imposer = true): Promise<void> =>
  page.evaluate((regle) => {
    const feuille = new CSSStyleSheet()
    feuille.replaceSync(regle)
    document.adoptedStyleSheets = [feuille]
  }, imposer ? "* { font-family: Verdana, 'DejaVu Sans', sans-serif !important; }" : '')
