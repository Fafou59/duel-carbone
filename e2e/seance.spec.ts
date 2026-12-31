import { expect, test, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from '@playwright/test'
import { focus, tabulerJusqua, verifierAccessibilite } from './outils.ts'

/**
 * Une Séance du Mode animation entière, de bout en bout (PRD du Mode animation, section 8) : un Animateur sur un
 * ordinateur, deux Participants sur leur téléphone, l'un arrivé par le QR code, l'autre par l'adresse courte
 * (duelcarbone.fr/rejoindre) ; le second se reconnecte en plein Duel (téléphone en veille, onglet fermé puis
 * rouvert). Tout se joue au clavier : Espace pour l'Animateur, 1 et 2 pour les téléphones. La réponse se révèle
 * d'elle-même quand les deux ont répondu, et un double-clic ne fait jamais sauter d'étape.
 * Un autre parcours met l'écran de l'Animateur sur un téléphone posé en paysage (800 × 360, issue 179).
 * Chaque écran passe l'analyse d'accessibilité (axe-core), en mode clair et en mode sombre.
 *
 * Ici, pas de faux serveur : la Séance vit dans son vrai Durable Object, servi en local par `wrangler dev`
 * (le second serveur de playwright.config.ts), avec ses WebSockets.
 */
const SERVEUR_COMPLET = 'http://localhost:8788'

/** Les écrans déjà passés à axe-core : chacun ne l'est qu'une fois par thème (l'analyse prend quelques secondes). */
type Ecrans = Set<string>
async function analyser(page: Page, ecran: string, deja: Ecrans) {
  if (deja.has(ecran)) return
  deja.add(ecran)
  await verifierAccessibilite(page, ecran)
}

/** Le bouton principal de l'écran projeté, dont le texte dit l'étape suivante. */
const boutonPrincipal = (animateur: Page) => animateur.locator('button.an-bouton')

/**
 * L'animation de l'étape est finie (issue 179) : un appui pendant qu'elle joue l'amènerait seulement à sa fin, et
 * axe-core mesurerait des contrastes à moitié apparus. Le délai couvre la plus longue (4 s), sur une machine chargée.
 */
const animationFinie = (animateur: Page) =>
  expect(animateur.locator('.an--anime, .an-carte')).toHaveCount(0, { timeout: 15_000 })

/**
 * Les animations jouent aux trois premiers Duels et à la fin ; entre les deux, l'écran de l'Animateur demande de les
 * réduire : attendre la fin de vingt animations identiques doublerait la durée du parcours.
 */
const animer = (animateur: Page, oui: boolean) => animateur.emulateMedia({ reducedMotion: oui ? 'no-preference' : 'reduce' })
const DERNIER_DUEL_ANIME = 3

/**
 * L'Animateur appuie sur Espace (le focus est sur la page, pas sur un autre bouton), puis l'écran passe à `suite`.
 * Comme un vrai Animateur, il laisse passer un instant après le changement d'étape : un appui trop rapproché est
 * ignoré (EcranSeance.tsx, DELAI_ENTRE_DEUX_APPUIS_MS).
 */
async function espace(animateur: Page, suite: RegExp) {
  await expect(boutonPrincipal(animateur)).toBeEnabled()
  await animationFinie(animateur)
  await animateur.waitForTimeout(1000)
  await animateur.keyboard.press('Space')
  await expect(boutonPrincipal(animateur)).toHaveText(suite)
}

/**
 * Le détail des émissions, ouvert à la souris : il tient à l'écran sans défiler. Une fois fermé, le bouton principal a
 * le focus : Espace fait avancer la Séance au lieu de rouvrir le détail (constaté par Fabien le 10/12).
 */
async function parcourirLeDetail(animateur: Page, deja: Ecrans) {
  await animateur.getByRole('button', { name: 'Voir le détail des émissions' }).click()
  const fenetre = animateur.getByRole('dialog', { name: 'Le détail des émissions' })
  await expect(fenetre).toBeVisible()
  expect(await fenetre.evaluate((f) => f.scrollHeight <= f.clientHeight)).toBe(true)
  await analyser(animateur, 'Animateur : détail des émissions', deja)
  await animateur.keyboard.press('Escape')
  await expect(fenetre).toBeHidden()
  await expect(boutonPrincipal(animateur)).toBeFocused()
}

/**
 * Un Participant rejoint la Séance : par le QR code (il arrive sur #rejoindre/<code>, code rempli), par le lien que
 * l'Animateur lui a envoyé (/rejoindre/<code>, code rempli aussi), ou par l'adresse courte affichée sous le QR code
 * (/rejoindre, que le serveur renvoie vers #rejoindre), où il tape le code lui-même.
 */
async function rejoindre(page: Page, code: string, pseudo: string, deja: Ecrans, par: 'qr' | 'adresse courte' | 'lien' = 'qr') {
  await page.goto({ qr: `/#rejoindre/${code}`, 'adresse courte': '/rejoindre', lien: `/rejoindre/${code}` }[par])
  await expect(page.getByRole('heading', { name: 'Rejoindre la séance' })).toBeVisible()
  if (par === 'adresse courte') {
    expect(new URL(page.url()).hash).toBe('#rejoindre')
    await page.getByLabel('Code de la séance').pressSequentially(code.toLowerCase())
  }
  const champ = page.getByLabel('Ton pseudo (affiché au classement)')
  await expect(champ).toBeVisible()
  await expect(page.getByLabel('Code de la séance')).toHaveValue(code)
  await analyser(page, 'téléphone : rejoindre', deja)
  await champ.pressSequentially(pseudo)
  await champ.press('Enter')
  await expect(page.getByRole('heading', { name: `C'est bon, ${pseudo} !` })).toBeVisible()
  await analyser(page, 'téléphone : attente', deja)
}

/**
 * « Comment ça marche », au clavier : la fenêtre s'ouvre, les flèches font défiler ses quatre vues (chacune arrive
 * vraiment à l'écran), Échap la ferme et rend le focus au bouton.
 */
async function parcourirLeCarrousel(page: Page, deja: Ecrans) {
  await tabulerJusqua(page, /^Comment ça marche$/)
  await page.keyboard.press('Enter')
  const fenetre = page.getByRole('dialog', { name: 'Comment ça marche' })
  const titres = ["Affiche l'écran", 'Fais entrer les participants', 'Lance les duels', 'Découvrez le podium']
  for (const [i, titre] of titres.entries()) {
    if (i > 0) await page.keyboard.press('ArrowRight')
    await expect(fenetre.getByText(`Étape ${i + 1} sur 4 : ${titre}`)).toBeAttached()
    await expect(fenetre.getByRole('heading', { name: `${i + 1}. ${titre}` })).toBeInViewport({ ratio: 1 })
    if (i === 0 || i === titres.length - 1) await analyser(page, `Animateur : carrousel, vue ${i + 1}`, deja)
  }
  await page.keyboard.press('Escape')
  await expect(fenetre).toBeHidden()
  await expect(focus(page)).toHaveText('Comment ça marche')
}

/** Un Participant répond au Duel affiché avec la touche 1 ou 2, et attend la révélation. */
async function repondre(page: Page, numero: number, touche: '1' | '2') {
  await expect(page.getByText(`Duel ${numero}/10`, { exact: true })).toBeVisible()
  await page.keyboard.press(touche)
  await expect(page.locator('.telephone__bandeau').getByText(/Réponse envoyée/)).toBeVisible()
}

async function nouveauContexte(
  browser: Browser,
  theme: 'light' | 'dark',
  largeur: number,
  hauteur: number,
  options: BrowserContextOptions = {},
): Promise<BrowserContext> {
  return browser.newContext({
    ...options,
    baseURL: SERVEUR_COMPLET,
    colorScheme: theme,
    viewport: { width: largeur, height: hauteur },
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    serviceWorkers: 'block',
  })
}

for (const theme of ['light', 'dark'] as const) {
  test(`une Séance entière au clavier, un téléphone qui se reconnecte (mode ${theme === 'light' ? 'clair' : 'sombre'})`, async ({
    browser,
  }) => {
    // 10 Duels, trois écrans à suivre et une dizaine d'analyses d'accessibilité.
    test.setTimeout(240_000)
    const deja: Ecrans = new Set()

    // L'Animateur, sur un ordinateur relié au projecteur (16:9).
    const ordinateur = await nouveauContexte(browser, theme, 1280, 720)
    await ordinateur.grantPermissions(['clipboard-read', 'clipboard-write'])
    const animateur = await ordinateur.newPage()
    await animateur.goto('/#animer')
    await expect(animateur.getByRole('heading', { level: 1, name: 'Animer une séance' })).toBeVisible()
    await analyser(animateur, 'Animateur : création', deja)
    await parcourirLeCarrousel(animateur, deja)
    // « Créer la Séance » est juste avant : Maj+Tab, Entrée. Rien d'autre à choisir.
    await animateur.keyboard.press('Shift+Tab')
    await expect(focus(animateur)).toHaveText('Créer la séance')
    await animateur.keyboard.press('Enter')
    await expect(animateur.getByRole('heading', { name: 'Rejoins la séance avec ton téléphone' })).toBeVisible()
    const code = (await animateur.locator('.an-rejoindre__code').first().textContent())?.trim() ?? ''
    expect(code).toMatch(/^[A-Z0-9]{6}$/)
    await analyser(animateur, 'Animateur : attente', deja)

    // Le lien à partager : l'adresse seule, vraiment copiée. Après un clic, Espace reste le bouton principal.
    await animateur.getByRole('button', { name: 'Copier le lien' }).click()
    await expect(animateur.getByRole('button', { name: '✓ Lien copié' })).toBeVisible()
    const lien = await animateur.evaluate(() => navigator.clipboard.readText())
    expect(lien).toBe(`${SERVEUR_COMPLET}/rejoindre/${code}`)
    expect(await animateur.evaluate(() => document.activeElement === document.body)).toBe(true)

    // Deux Participants, chacun sur son téléphone.
    const telephoneDeCamille = await nouveauContexte(browser, theme, 375, 812)
    const telephoneDeLeo = await nouveauContexte(browser, theme, 375, 812)
    const camille = await telephoneDeCamille.newPage()
    let leo = await telephoneDeLeo.newPage()
    await rejoindre(camille, code, 'Camille', deja, theme === 'light' ? 'qr' : 'lien')
    await rejoindre(leo, code, 'Léo', deja, 'adresse courte')
    await expect(animateur.getByRole('listitem').filter({ hasText: 'Camille' })).toBeVisible()
    await expect(animateur.getByRole('listitem').filter({ hasText: 'Léo' })).toBeVisible()
    await expect(boutonPrincipal(animateur)).toHaveText(/Lancer le premier duel/)

    for (let n = 1; n <= 10; n++) {
      // L'Animateur lance le Duel : il s'affiche en même temps sur l'écran projeté et sur les téléphones.
      await animer(animateur, n <= DERNIER_DUEL_ANIME || n === 10)
      await espace(animateur, /Révéler la réponse/)
      await expect(animateur.getByText(`Duel ${n}/10`, { exact: true })).toBeVisible()
      await repondre(camille, n, '1')
      if (n === 1) {
        await animationFinie(animateur)
        await analyser(animateur, 'Animateur : duel', deja)
        await analyser(camille, 'téléphone : réponse envoyée', deja)
      }

      if (n === 3) {
        // Le téléphone de Léo se met en veille avant qu'il réponde : l'onglet se ferme, puis se rouvre sur l'adresse
        // du QR code. Le jeton gardé dans le navigateur lui rend sa place, sans repasser par le formulaire.
        await leo.close()
        leo = await telephoneDeLeo.newPage()
        await leo.goto(`/#rejoindre/${code}`)
        await expect(leo.getByText('Duel 3/10', { exact: true })).toBeVisible()
        await expect(leo.getByRole('heading', { name: 'Rejoindre la séance' })).toHaveCount(0)
      }
      await repondre(leo, n, '2')
      await expect(animateur.getByText(/2\s*\/\s*2 ont répondu/)).toBeVisible()

      // Tout le monde a répondu : la révélation part toute seule, partout à la fois (après la carte d'un Duel thématique).
      await expect(boutonPrincipal(animateur)).toHaveText(n < 10 ? /^Voir le classement\b(?! final)/ : /Voir le classement final/, {
        timeout: 15_000,
      })
      if (n === 1) await expect(camille.locator('.telephone__suspense')).toHaveText('Et la réponse est…')
      for (const telephone of [camille, leo]) {
        await expect(telephone.getByRole('region', { name: 'Explication' })).toBeVisible()
        await expect(telephone.getByText(/de la salle comme toi/)).toBeVisible()
      }
      if (n === 1) {
        await animationFinie(animateur)
        await analyser(animateur, 'Animateur : révélation', deja)
        await parcourirLeDetail(animateur, deja)
        await analyser(camille, 'téléphone : révélation', deja)
      }
      if (n === 10) break

      // Le classement intermédiaire : la place de chacun sur son téléphone. Au Duel 2, l'Animateur double-clique :
      // une seule étape passe (constaté le 28/11 : un double-clic sautait le classement).
      if (n === 2) {
        await animationFinie(animateur)
        await animateur.waitForTimeout(1000)
        await boutonPrincipal(animateur).dblclick()
        await expect(boutonPrincipal(animateur)).toHaveText(/Duel 3/)
        await animateur.waitForTimeout(1500)
        await expect(boutonPrincipal(animateur)).toHaveText(/Duel 3/)
      } else {
        await espace(animateur, new RegExp(`Duel ${n + 1}`))
      }
      for (const telephone of [camille, leo]) {
        await expect(telephone.locator('#telephone-classement-titre')).toBeVisible()
      }
      if (n === 1) {
        await animationFinie(animateur)
        await analyser(animateur, 'Animateur : classement intermédiaire', deja)
        await analyser(leo, 'téléphone : classement intermédiaire', deja)
      }
    }

    // La fin : le classement final projeté, et sur chaque téléphone le score, la place, le Conseil et le Récapitulatif.
    await espace(animateur, /Rejouer une nouvelle séance/)
    await expect(animateur.getByRole('heading', { level: 1, name: 'Classement final' })).toBeVisible()
    for (const telephone of [camille, leo]) {
      await expect(telephone.getByRole('heading', { name: "Regarde l'écran : le podium se dévoile !" })).toBeVisible()
    }
    // Le podium se dévoile d'abord seul. Un appui l'amène à sa fin, sans relancer une nouvelle Séance.
    await expect(animateur.getByRole('table')).toHaveCount(0)
    await animateur.waitForTimeout(1000)
    await animateur.keyboard.press('Space')
    await expect(animateur.getByRole('table')).toBeVisible()
    await expect(animateur.getByRole('heading', { level: 1, name: 'Classement final' })).toBeVisible()
    // Page rechargée : l'état final, sans rejouer le podium.
    await animateur.reload()
    await expect(animateur.getByRole('heading', { level: 1, name: 'Classement final' })).toBeVisible()
    await expect(animateur.getByRole('table')).toBeVisible()
    expect(await animateur.locator('.an--anime').count()).toBe(0)
    await analyser(animateur, 'Animateur : classement final', deja)
    for (const telephone of [camille, leo]) {
      await expect(telephone.getByRole('heading', { name: 'Séance terminée !' })).toBeVisible({ timeout: 15_000 })
      await expect(telephone.getByRole('link', { name: 'Jouer le Duel du jour' })).toHaveAttribute('href', '/?ref=seance')
      await expect(telephone.getByRole('list', { name: 'Récapitulatif' }).getByRole('button')).toHaveCount(10)
    }
    await analyser(leo, 'téléphone : fin de la séance', deja)

    await Promise.all([ordinateur.close(), telephoneDeCamille.close(), telephoneDeLeo.close()])
  })
}

/**
 * Une discussion collective : aucun téléphone, l'Animateur projette les 10 Duels et la salle en débat à voix haute
 * (décidé le 28/11). Ni jauge, ni part de la salle, ni classement : la fin montre « Les 10 Duels sont joués ! » et le
 * Conseil. axe-core sur l'écran de fin, en mode clair et en mode sombre.
 * L'ordinateur demande de réduire les animations : tout s'affiche fixe, et chaque appui fait avancer (issue 179).
 */
test("une discussion collective, sans aucun téléphone, jusqu'à la fin", async ({ browser }) => {
  test.setTimeout(120_000)
  for (const theme of ['light', 'dark'] as const) {
    const ordinateur = await nouveauContexte(browser, theme, 1280, 720, { reducedMotion: 'reduce' })
    const animateur = await ordinateur.newPage()
    await animateur.goto('/#animer')
    await expect(animateur.getByRole('heading', { level: 1, name: 'Animer une séance' })).toBeVisible()
    await tabulerJusqua(animateur, /^Créer la séance$/)
    await animateur.keyboard.press('Enter')
    await expect(animateur.getByText(/Pas de téléphone dans la salle \? Lance quand même les duels/)).toBeVisible()

    await espace(animateur, /Révéler la réponse/)
    await expect(animateur.getByText(/ont répondu/)).toHaveCount(0)
    for (let n = 1; n <= 10; n++) {
      await expect(animateur.getByText(`Duel ${n}/10`, { exact: true })).toBeVisible()
      expect(await animateur.locator('.an--anime, .an-carte').count()).toBe(0)
      await espace(animateur, n < 10 ? new RegExp(`Duel ${n + 1}`) : /Voir les résultats/)
      await expect(animateur.getByText(/de la salle/)).toHaveCount(0)
      if (n < 10) await espace(animateur, /Révéler la réponse/)
    }
    await espace(animateur, /Rejouer une nouvelle séance/)
    await expect(animateur.getByRole('heading', { level: 1, name: 'Les 10 duels sont joués !' })).toBeVisible()
    await expect(animateur.getByRole('table')).toHaveCount(0)
    await verifierAccessibilite(animateur, `discussion collective : fin (${theme === 'light' ? 'clair' : 'sombre'})`)
    await ordinateur.close()
  }
})

/**
 * Le détail des émissions tient à l'écran quels que soient les titres et la police (issue 232). Le tirage au hasard ne
 * donne que rarement les Duels qui débordaient : ils sont imposés ici, à la création de la Séance. Chacun débordait avec
 * une police au moins, d'où les deux passes : celle de la machine, puis une police large, comme sur certains ordinateurs.
 */
const DUELS_AU_LONG_DETAIL = ['bouilloire>colis-magasin-voiture', 'bouilloire>livraison-point-relais', 'colis-magasin-velo>nuit-hotel']
const DUELS_POUR_FINIR = [
  'four-electrique>colis-magasin-voiture',
  'lave-linge>colis-magasin-voiture',
  'micro-ondes>colis-magasin-voiture',
  'aspirateur>colis-magasin-voiture',
  'refrigerateur>colis-magasin-voiture',
  'aspirateur>livraison-point-relais',
  'micro-ondes>livraison-point-relais',
]
const POLICE_LARGE = "* { font-family: Verdana, 'DejaVu Sans', sans-serif !important; }"

test('le détail des émissions tient à l’écran, même pour les duels aux titres les plus longs', async ({ browser }) => {
  const ordinateur = await nouveauContexte(browser, 'light', 1280, 720, { reducedMotion: 'reduce' })
  const animateur = await ordinateur.newPage()
  await animateur.route('**/api/seance', (route) =>
    route.continue({ postData: JSON.stringify({ duels: [...DUELS_AU_LONG_DETAIL, ...DUELS_POUR_FINIR] }) }),
  )
  await animateur.goto('/#animer')
  await animateur.getByRole('button', { name: 'Créer la séance' }).press('Enter')
  await expect(animateur.getByRole('heading', { name: 'Rejoins la séance avec ton téléphone' })).toBeVisible()
  await espace(animateur, /Révéler la réponse/)
  const deja: Ecrans = new Set(['Animateur : détail des émissions'])
  for (const [i, duel] of DUELS_AU_LONG_DETAIL.entries()) {
    await test.step(duel, async () => {
      await espace(animateur, new RegExp(`Duel ${i + 2}`))
      await parcourirLeDetail(animateur, deja)
      const police = await animateur.addStyleTag({ content: POLICE_LARGE })
      await parcourirLeDetail(animateur, deja)
      await police.evaluate((style) => (style as HTMLStyleElement).remove())
      await espace(animateur, /Révéler la réponse/)
    })
  }
  await ordinateur.close()
})

/**
 * L'écran de l'Animateur sur un téléphone posé en paysage (issue 179) : pendant un Duel, tout tient sans défiler, et le
 * bouton principal, toujours visible, ne recouvre aucun Geste.
 */
async function verifierLaMiseEnPage(animateur: Page, { sansDefiler }: { sansDefiler: boolean }) {
  await expect(boutonPrincipal(animateur)).toBeInViewport({ ratio: 1 })
  const mesures = await animateur.evaluate(() => {
    const page = document.documentElement
    const barre = document.querySelector('.an-pied')!.getBoundingClientRect()
    const gestes = [...document.querySelectorAll('.an-ligne')].map((ligne) => ligne.getBoundingClientRect())
    return {
      defile: page.scrollHeight > window.innerHeight,
      deborde: page.scrollWidth > window.innerWidth,
      recouverts: gestes.filter((geste) => geste.bottom > barre.top + 0.5).length,
    }
  })
  expect(mesures.deborde, 'la page dépasse en largeur').toBe(false)
  if (sansDefiler) expect(mesures, 'un duel tient sans défiler').toEqual({ defile: false, deborde: false, recouverts: 0 })
}

for (const theme of ['light', 'dark'] as const) {
  test(`l'écran de l'Animateur sur un téléphone, en paysage puis debout (mode ${theme === 'light' ? 'clair' : 'sombre'})`, async ({
    browser,
  }) => {
    test.setTimeout(240_000)
    const deja: Ecrans = new Set()
    const telephoneDeLAnimateur = await nouveauContexte(browser, theme, 800, 360, { hasTouch: true, isMobile: true })
    const animateur = await telephoneDeLAnimateur.newPage()
    await animateur.goto('/#animer')
    await animateur.getByRole('button', { name: 'Créer la séance' }).tap()
    await expect(animateur.getByRole('heading', { name: 'Rejoins la séance avec ton téléphone' })).toBeVisible()
    const code = (await animateur.locator('.an-rejoindre__code').first().textContent())?.trim() ?? ''

    const contextes = [await nouveauContexte(browser, theme, 375, 812), await nouveauContexte(browser, theme, 375, 812)]
    const [camille, leo] = [await contextes[0].newPage(), await contextes[1].newPage()]
    // Les écrans des Participants sont déjà analysés dans le parcours au clavier.
    const dejaAnalyses: Ecrans = new Set(['téléphone : rejoindre', 'téléphone : attente'])
    await rejoindre(camille, code, 'Camille', dejaAnalyses)
    await expect(animateur.getByRole('listitem').filter({ hasText: 'Camille' })).toBeVisible()
    await verifierLaMiseEnPage(animateur, { sansDefiler: false })
    await analyser(animateur, 'Animateur au téléphone : attente', deja)

    /** L'Animateur touche le bouton principal, en laissant passer un instant après le changement d'étape. */
    const toucher = async (suite: string) => {
      await animationFinie(animateur)
      await animateur.waitForTimeout(1000)
      await boutonPrincipal(animateur).tap()
      await expect(boutonPrincipal(animateur)).toHaveText(suite)
    }
    let cartesVues = 0

    for (let n = 1; n <= 10; n++) {
      // La carte d'un Duel thématique peut venir à n'importe quel Duel : elle joue toujours.
      await animer(animateur, true)
      await toucher('Révéler la réponse')
      await expect(animateur.getByText(`Duel ${n}/10`, { exact: true })).toBeVisible()
      await verifierLaMiseEnPage(animateur, { sansDefiler: true })
      // Un Duel thématique : sa carte tient tout entière à l'écran, et un toucher n'importe où la range.
      const carte = animateur.locator('.an-carte__contenu')
      if ((await animateur.locator('.an-annonce').count()) > 0) {
        await expect(carte).toBeInViewport({ ratio: 1 })
        cartesVues += 1
        await animateur.waitForTimeout(1000)
        await animateur.touchscreen.tap(20, 180)
        await expect(carte).toHaveCount(0)
        await expect(boutonPrincipal(animateur)).toHaveText('Révéler la réponse')
      }

      if (n === 1) {
        await analyser(animateur, 'Animateur au téléphone : duel', deja)
        // Un retardataire : « Inviter » montre le QR code, le code et le lien, sans quitter le Duel.
        await animateur.getByRole('button', { name: 'Inviter' }).tap()
        const fenetre = animateur.getByRole('dialog', { name: 'Rejoindre la séance' })
        await expect(fenetre.getByRole('img', { name: 'QR code pour rejoindre la séance' })).toBeInViewport({ ratio: 1 })
        await expect(fenetre.getByText(code)).toBeInViewport({ ratio: 1 })
        await analyser(animateur, 'Animateur au téléphone : Inviter', deja)
        await fenetre.getByRole('button', { name: 'Fermer' }).tap()
        await expect(fenetre).toBeHidden()
        // Il entre en plein Duel, qu'il voit aussitôt.
        await leo.goto(`/#rejoindre/${code}`)
        await leo.getByLabel('Ton pseudo (affiché au classement)').fill('Léo')
        await leo.keyboard.press('Enter')
        await expect(animateur.getByText(/0\s*\/\s*2 ont répondu/)).toBeVisible()
      }

      await animer(animateur, n <= DERNIER_DUEL_ANIME || n === 10)
      await repondre(camille, n, '1')
      await repondre(leo, n, '2')
      // La révélation part toute seule. Seule l'explication d'un Duel thématique peut demander de défiler.
      await expect(boutonPrincipal(animateur)).toHaveText(n < 10 ? 'Voir le classement' : 'Voir le classement final', { timeout: 15_000 })
      await animationFinie(animateur)
      const explication = await animateur.locator('.an-explication-duel').count()
      await verifierLaMiseEnPage(animateur, { sansDefiler: explication === 0 })
      if (n === 1) {
        await analyser(animateur, 'Animateur au téléphone : révélation', deja)
        // Debout : tout s'empile, rien ne dépasse, et un bandeau propose de tourner le téléphone.
        await animateur.setViewportSize({ width: 360, height: 740 })
        await expect(animateur.getByText('Tourne ton téléphone pour mieux voir')).toBeVisible()
        await verifierLaMiseEnPage(animateur, { sansDefiler: false })
        await analyser(animateur, 'Animateur au téléphone, debout : révélation', deja)
        await animateur.setViewportSize({ width: 800, height: 360 })
        await expect(animateur.getByText('Tourne ton téléphone pour mieux voir')).toHaveCount(0)
      }
      if (n === 10) break

      await toucher(`Duel ${n + 1}`)
      if (n === 1) {
        await expect(animateur.getByRole('heading', { name: 'Le classement après 1 duel' })).toBeVisible()
        await animationFinie(animateur)
        for (const pseudo of ['Camille', 'Léo']) {
          await expect(animateur.getByRole('list', { name: 'Classement' }).getByText(pseudo)).toBeInViewport({ ratio: 1 })
        }
        await verifierLaMiseEnPage(animateur, { sansDefiler: false })
        await analyser(animateur, 'Animateur au téléphone : classement intermédiaire', deja)
      }
    }

    // Chaque Séance a au moins un Duel thématique.
    expect(cartesVues).toBeGreaterThan(0)
    await toucher('Rejouer une nouvelle séance')
    await expect(animateur.getByRole('heading', { level: 1, name: 'Classement final' })).toBeVisible()
    await verifierLaMiseEnPage(animateur, { sansDefiler: false })
    await animationFinie(animateur)
    await verifierLaMiseEnPage(animateur, { sansDefiler: false })
    await analyser(animateur, 'Animateur au téléphone : classement final', deja)
    await Promise.all([telephoneDeLAnimateur, ...contextes].map((contexte) => contexte.close()))
  })
}
