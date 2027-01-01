import type { Page } from '@playwright/test'
import { expect, test } from './essai.ts'
import { fusionnerProgressions, lireProgression, offrirLeJoker, PROGRESSION_VIDE, type Progression } from '../src/domaine/progression.ts'
import { focus, jouerUnDuel, tabulerJusqua, verifierAccessibilite } from './outils.ts'

/**
 * « Retrouver ma progression » (le Compte facultatif, ADR 0009, issue 163), dans un vrai navigateur, au
 * clavier, et passé à axe-core en clair et en sombre.
 *
 * Le site est servi par Vite, sans le Worker : un faux serveur (page.route) joue le rôle de /api/compte, et un faux
 * Turnstile remplace le script de Cloudflare (le même que la clé de site d'essai, qui donne toujours un jeton). Le
 * vrai serveur se teste à part (serveur/compte.test.ts), et sur l'aperçu de la branche avec un vrai mail.
 */

/** Un faux Turnstile : la même interface que celui de Cloudflare, qui donne aussitôt un jeton factice. */
const FAUX_TURNSTILE = `window.turnstile = {
  render(conteneur, options) {
    conteneur.textContent = 'Vérification réussie'
    setTimeout(() => options.callback('XXXX.DUMMY.TOKEN.XXXX'), 50)
    return 'widget-1'
  },
  reset() {},
  remove() {},
}`

type FauxServeur = { demandes: Record<string, unknown>[]; codes: Record<string, unknown>[]; suppressions: number }

/** Ce que garde le faux serveur pour un Compte : sa Progression (null : jamais synchronisé) et son repère. */
type FauxCompte = { progression: Progression | null; repere: string }
const compteNeuf = (chiffre = 'a'): FauxCompte => ({ progression: null, repere: chiffre.repeat(32) })

/** Le faux serveur du Compte : non connecté au départ ; le Code « 123456 » est le bon. */
async function fauxServeur(
  page: Page,
  { ouvert = true, compte = compteNeuf(), dejaConnecte = false, enPanne = () => false }: { ouvert?: boolean; compte?: FauxCompte; dejaConnecte?: boolean; enPanne?: () => boolean } = {},
): Promise<FauxServeur> {
  const suivi: FauxServeur = { demandes: [], codes: [], suppressions: 0 }
  let connecte = dejaConnecte
  let adresse = 'joueur@exemple.fr'
  await page.route('https://challenges.cloudflare.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: FAUX_TURNSTILE }))
  await page.route('**/api/compte**', async (route) => {
    const requete = route.request()
    const chemin = new URL(requete.url()).pathname
    if (!ouvert) return route.fulfill({ status: 404, json: { erreur: 'adresse inconnue' } })
    if (chemin === '/api/compte') {
      if (enPanne()) return route.abort()
      return route.fulfill({ json: connecte ? { connecte, adresse, cleDeSite: '1x00000000000000000000AA' } : { connecte, cleDeSite: '1x00000000000000000000AA' } })
    }
    const corps = requete.postDataJSON() as Record<string, unknown>
    if (chemin === '/api/compte/code') {
      suivi.demandes.push(corps)
      return route.fulfill({ json: { envoye: true } })
    }
    if (chemin === '/api/compte/connexion') {
      suivi.codes.push(corps)
      if (corps.code !== '123456') return route.fulfill({ status: 401, json: { erreur: 'code refusé' } })
      connecte = true
      return route.fulfill({ json: { connecte: true, nouveau: true, adresse: corps.adresse } })
    }
    if (chemin === '/api/compte/progression') {
      if (enPanne()) return route.fulfill({ status: 503, json: { erreur: 'compte indisponible' } })
      if (!connecte) return route.fulfill({ status: 401, json: { erreur: 'non connecté' } })
      if (corps.repere !== null && corps.repere !== compte.repere) return route.fulfill({ status: 409, json: { erreur: 'autre Compte' } })
      // Les mêmes règles que le vrai serveur, puisque ce sont celles du jeu.
      const nouveau = compte.progression === null
      const fusion = fusionnerProgressions(compte.progression ?? PROGRESSION_VIDE, lireProgression(corps.progression))
      const { progression, joker } = nouveau ? offrirLeJoker(fusion) : { progression: fusion, joker: null }
      compte.progression = progression
      return route.fulfill({ json: { repere: compte.repere, progression, joker } })
    }
    if (chemin === '/api/compte/autres-appareils') return route.fulfill({ json: { autres: 1 } })
    if (chemin === '/api/compte/suppression') {
      suivi.suppressions++
      connecte = false
      return route.fulfill({ json: { supprime: true } })
    }
    if (chemin === '/api/compte/adresse/code') {
      suivi.demandes.push(corps)
      return route.fulfill({ json: { envoye: true } })
    }
    if (chemin === '/api/compte/adresse') {
      if (corps.code !== '123456') return route.fulfill({ status: 401, json: { erreur: 'code refusé' } })
      adresse = corps.adresse as string
      return route.fulfill({ json: { adresse } })
    }
    if (chemin === '/api/compte/deconnexion') {
      connecte = false
      return route.fulfill({ json: { connecte: false } })
    }
    return route.fulfill({ status: 404, json: { erreur: 'adresse inconnue' } })
  })
  return suivi
}

test("Compte fermé : aucune entrée sur l'accueil, et Turnstile jamais chargé", async ({ page }) => {
  await fauxServeur(page, { ouvert: false })
  const scripts: string[] = []
  page.on('request', (r) => scripts.push(r.url()))
  await page.goto('/')
  await expect(page.getByRole('button', { name: /^Jouer le Duel du jour n° \d+$/ })).toBeEnabled()
  await page.waitForLoadState('networkidle')
  await expect(page.getByRole('link', { name: 'Retrouver ma progression' })).toHaveCount(0)
  expect(scripts.filter((u) => u.includes('challenges.cloudflare.com'))).toEqual([])
})

for (const theme of ['light', 'dark'] as const) {
  test(`se connecter au clavier : l'adresse, puis le Code (mode ${theme === 'light' ? 'clair' : 'sombre'})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    const serveur = await fauxServeur(page)
    const turnstile: string[] = []
    page.on('request', (r) => r.url().includes('challenges.cloudflare.com') && turnstile.push(r.url()))
    await page.goto('/')
    await expect(page.getByRole('link', { name: 'Retrouver ma progression' })).toBeVisible()
    // L'accueil seul ne charge pas Turnstile : seulement le formulaire.
    expect(turnstile).toEqual([])

    await tabulerJusqua(page, /^Retrouver ma progression$/)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Retrouver ma progression' })).toBeFocused()
    await expect(page).toHaveTitle('Retrouver ma progression · Duel Carbone')
    await expect(page.getByText('Vérification réussie')).toBeVisible()
    expect(turnstile).toHaveLength(1)
    await expect(page.getByRole('link', { name: 'Mentions légales' }).first()).toBeVisible()
    await expect(page.getByText("Tu as moins de 15 ans ? Parles-en d'abord à un parent.")).toBeVisible()
    await verifierAccessibilite(page, "Retrouver ma progression : l'adresse")

    await page.keyboard.press('Tab') // du titre au champ de l'adresse
    await expect(focus(page)).toHaveAttribute('type', 'email')
    await page.keyboard.type('Joueur@Exemple.fr')
    await page.keyboard.press('Enter')
    const champDuCode = page.getByLabel('Le code reçu par mail')
    await expect(champDuCode).toBeFocused()
    await expect(page.getByText(/Un code vient de partir/)).toContainText('joueur@exemple.fr')
    expect(serveur.demandes).toEqual([{ adresse: 'joueur@exemple.fr', jeton: 'XXXX.DUMMY.TOKEN.XXXX' }])
    await verifierAccessibilite(page, 'Retrouver ma progression : le Code')

    // Un Code faux, puis le bon.
    await page.keyboard.type('000000')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('alert')).toContainText("Ce code n'est pas le bon, ou il n'est plus valable.")
    await champDuCode.fill('')
    await champDuCode.focus()
    await page.keyboard.type('123 456')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Mon compte' })).toBeFocused()
    await expect(page.getByText(/Ton compte est créé\. Ta progression y est à jour\. 🃏 Un joker t'est offert/)).toBeVisible()
    await expect(page.getByText(/Bientôt/)).toHaveCount(0)
    await verifierAccessibilite(page, 'Mon compte')

    await tabulerJusqua(page, /^Déconnecter mes autres appareils$/)
    await page.keyboard.press('Enter')
    await expect(page.getByText("1 autre appareil déconnecté.")).toBeVisible()
    await tabulerJusqua(page, /^← Retour au jeu$/)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('link', { name: 'Mon compte' })).toBeVisible()

    // Se déconnecter : l'entrée redevient « Retrouver ma progression ».
    await page.getByRole('link', { name: 'Mon compte' }).focus()
    await page.keyboard.press('Enter')
    // La page redemande l'état au serveur avant d'afficher ses boutons.
    await expect(page.getByRole('button', { name: 'Me déconnecter' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Mon compte' })).toBeFocused()
    await tabulerJusqua(page, /^Me déconnecter$/)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Te déconnecter ?' })).toBeFocused()
    await expect(page.getByText('Ta progression reste en sécurité dans ton compte. Reconnecte-toi pour la retrouver, ici ou sur un autre appareil.')).toBeVisible()
    await verifierAccessibilite(page, 'Mon compte : te déconnecter ?')
    await page.keyboard.press('Tab')
    await expect(focus(page)).toHaveText('Me déconnecter')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Retrouver ma progression' })).toBeFocused()
    await expect(page.getByText(/Cet appareil est déconnecté, et ta progression t'attend dans ton compte/)).toBeVisible()
  })

  test(`la Progression d'un autre Compte : le jeu demande, au clavier (mode ${theme === 'light' ? 'clair' : 'sombre'})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    // Cet appareil garde la Progression d'un autre Compte, dont la Connexion s'est fermée sans déconnexion ici.
    await page.addInitScript((repere) => {
      const progression = { partiesDuJour: [], joursProteges: [], jokers: 0, meilleureSerieDAvant: 0, recordEntrainement: 9, recordSurvie: null, carnet: [] }
      if (!localStorage.getItem('duel-carbone/memoire')) {
        localStorage.setItem('duel-carbone/memoire', JSON.stringify({ version: 4, progression, repereDuCompte: repere, carnetDeDepartFait: true }))
      }
    }, 'b'.repeat(32))
    const compte = compteNeuf()
    await fauxServeur(page, { compte, dejaConnecte: true })
    await page.goto('/#compte')
    await expect(page.getByRole('heading', { name: "Cet appareil garde la progression d'un autre compte" })).toBeFocused()
    await verifierAccessibilite(page, "Mon compte : la progression d'un autre compte")
    await page.keyboard.press('Tab')
    await expect(focus(page)).toHaveText("L'ajouter à mon compte")
    if (theme === 'light') {
      // Elle est à moi (un compte que j'ai supprimé, par exemple) : elle rejoint mon compte, rien n'est perdu.
      await page.keyboard.press('Enter')
      await expect(page.getByText(/Cette progression a rejoint ton compte\./)).toBeVisible()
      expect(compte.progression?.recordEntrainement).toBe(9)
    } else {
      // Elle est à quelqu'un d'autre : elle laisse la place.
      await page.keyboard.press('Tab')
      await expect(focus(page)).toHaveText('La remplacer par la mienne')
      await page.keyboard.press('Enter')
      await expect(page.getByText(/Cet appareil a maintenant ta progression\./)).toBeVisible()
      expect(compte.progression?.recordEntrainement).toBeNull()
    }
    // Le message arrive avant le focus, que la page pose sur son titre : un Tab entre les deux serait perdu.
    await expect(page.getByRole('heading', { name: 'Mon compte' })).toBeFocused()
    await tabulerJusqua(page, /^← Retour au jeu$/)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('link', { name: 'Mon compte' })).toBeVisible()
    await expect(page.getByText(/Ton record à l'entraînement/)).toHaveCount(theme === 'light' ? 1 : 0)
  })

  test(`les droits au clavier : télécharger, changer d'adresse, supprimer (mode ${theme === 'light' ? 'clair' : 'sombre'})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    const serveur = await fauxServeur(page, { dejaConnecte: true })
    await page.goto('/#compte')
    await expect(page.getByRole('button', { name: 'Me déconnecter' })).toBeVisible()
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('duel-carbone/memoire') ?? '{}').repereDuCompte)).toBe('a'.repeat(32))

    // Télécharger : un fichier JSON lisible, fait sur l'appareil.
    await tabulerJusqua(page, /^Télécharger ma progression$/)
    const [telechargement] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')])
    expect(telechargement.suggestedFilename()).toMatch(/^duel-carbone-progression-\d{4}-\d{2}-\d{2}\.json$/)
    await expect(page.getByText(/Ta progression est dans le fichier téléchargé/)).toBeVisible()

    // Changer d'adresse : la nouvelle adresse, puis le Code reçu à cette adresse.
    await tabulerJusqua(page, /^Changer d'adresse$/)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: "Changer d'adresse" })).toBeFocused()
    await expect(page.getByText('Vérification réussie')).toBeVisible()
    await verifierAccessibilite(page, "Mon compte : changer d'adresse")
    await page.keyboard.press('Tab')
    await expect(focus(page)).toHaveAttribute('type', 'email')
    await page.keyboard.type('nouvelle@exemple.fr')
    await page.keyboard.press('Enter')
    await expect(page.getByLabel('Le code reçu par mail')).toBeFocused()
    expect(serveur.demandes).toEqual([{ adresse: 'nouvelle@exemple.fr', jeton: 'XXXX.DUMMY.TOKEN.XXXX' }])
    await page.keyboard.type('123456')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Mon compte' })).toBeFocused()
    await expect(page.getByText(/Ton compte est relié à nouvelle@exemple\.fr/)).toBeVisible()
    await expect(page.getByText(/Cet appareil est connecté au compte/)).toContainText('nouvelle@exemple.fr')

    // Supprimer : la question, puis l'appareil redevient un jeu sans compte, sa progression gardée.
    await tabulerJusqua(page, /^Supprimer mon compte$/)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Supprimer ton compte ?' })).toBeFocused()
    await verifierAccessibilite(page, 'Mon compte : supprimer ton compte ?')
    await page.keyboard.press('Tab')
    await expect(focus(page)).toHaveText('Supprimer mon compte')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Retrouver ma progression' })).toBeFocused()
    await expect(page.getByText(/Ton compte est supprimé/)).toBeVisible()
    expect(serveur.suppressions).toBe(1)
    const memoire = await page.evaluate(() => JSON.parse(localStorage.getItem('duel-carbone/memoire') ?? '{}'))
    expect(memoire.repereDuCompte).toBeNull()
    expect(memoire.progression.jokers).toBe(1) // le Joker offert, gardé sur l'appareil
    await tabulerJusqua(page, /^← Retour au jeu$/)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('link', { name: 'Retrouver ma progression' })).toBeVisible()
  })
}

test("le Duel du jour terminé sur le téléphone s'affiche sur l'ordinateur, sans se rejouer ni se recompter", async ({ browser }) => {
  const compte = compteNeuf()
  const envoisAuRang: string[] = []
  /** Un appareil : sa mémoire à lui, le même Compte. */
  const appareil = async (nom: string) => {
    const page = await (await browser.newContext()).newPage()
    await fauxServeur(page, { compte, dejaConnecte: true })
    await page.route('**/api/rang-du-jour', (route) => {
      if (route.request().method() === 'POST') envoisAuRang.push(nom)
      return route.fulfill({ json: { numero: (route.request().postDataJSON() as { numero?: number } | null)?.numero ?? 1, effectifs: [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], paires: {} } })
    })
    await page.goto('/')
    return page
  }
  const ordinateur = await appareil('ordinateur')
  await expect(ordinateur.getByRole('button', { name: /^Jouer le Duel du jour/ })).toBeEnabled()

  const telephone = await appareil('téléphone')
  await expect(telephone.getByRole('button', { name: /^Jouer le Duel du jour/ })).toBeEnabled()
  await tabulerJusqua(telephone, /^Jouer le Duel du jour/)
  await telephone.keyboard.press('Enter')
  for (let n = 1; n <= 10; n++) {
    await jouerUnDuel(telephone, n)
    await telephone.keyboard.press('Enter')
  }
  await expect(telephone.getByRole('heading', { name: /^Duel du jour n° / })).toBeVisible()
  await expect.poll(() => compte.progression?.partiesDuJour.at(-1)?.compteAuRang).toBe(true)
  const score = compte.progression!.partiesDuJour.at(-1)!.score

  // L'ordinateur, resté ouvert sur l'ancien accueil, lance quand même la Partie : elle s'arrête d'elle-même.
  await tabulerJusqua(ordinateur, /^Jouer le Duel du jour/)
  await ordinateur.keyboard.press('Enter')
  await expect(ordinateur.getByText('Tu as déjà terminé ce Duel du jour sur un autre appareil. Voici ton résultat.')).toBeFocused()
  await expect(ordinateur.getByRole('img', { name: `${score} bonnes réponses sur 10` })).toBeVisible()
  await verifierAccessibilite(ordinateur, "L'accueil : Duel du jour terminé ailleurs")
  await tabulerJusqua(ordinateur, /^Revoir mon récapitulatif$/)
  await ordinateur.keyboard.press('Enter')
  await expect(ordinateur.getByRole('heading', { name: /^Duel du jour n° / })).toBeVisible()
  expect(envoisAuRang).toEqual(['téléphone'])
})

test("dernier dépôt impossible : la déconnexion n'oublie rien, et le dit", async ({ page }) => {
  let panne = false
  await fauxServeur(page, { dejaConnecte: true, enPanne: () => panne })
  await page.goto('/#compte')
  await expect(page.getByRole('button', { name: 'Me déconnecter' })).toBeVisible()
  // La première synchronisation est finie : sinon, la panne arriverait avant que l'appareil soit relié au Compte.
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('duel-carbone/memoire') ?? '{}').repereDuCompte)).toBe('a'.repeat(32))
  panne = true
  await page.getByRole('button', { name: 'Me déconnecter' }).press('Enter')
  await page.getByRole('button', { name: 'Me déconnecter' }).press('Enter')
  await expect(page.getByRole('alert')).toContainText('Pour ne rien perdre, cet appareil reste connecté et garde ta progression.')
  await verifierAccessibilite(page, 'Mon compte : déconnexion impossible')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('duel-carbone/memoire') ?? '{}').repereDuCompte)).toBe('a'.repeat(32))
})

test("page rouverte sans réseau : « Mon compte » reste, rien n'est perdu, et tout revient avec le réseau", async ({ page }) => {
  let panne = false
  await fauxServeur(page, { dejaConnecte: true, enPanne: () => panne })
  await page.goto('/#compte')
  await expect(page.getByRole('button', { name: 'Me déconnecter' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('duel-carbone/memoire') ?? '{}').repereDuCompte)).toBe('a'.repeat(32))
  panne = true
  await page.reload()
  await expect(page.getByText(/Rien n'est perdu : cet appareil garde ta progression/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Mon compte' })).toBeVisible()
  await verifierAccessibilite(page, 'Mon compte : hors ligne')
  await tabulerJusqua(page, /Retour au jeu/)
  await page.keyboard.press('Enter')
  // L'accueil est affiché : un Tab donné plus tôt partirait du bas de la page qu'on quitte.
  await expect(page.getByRole('link', { name: 'Mon compte' })).toBeVisible()
  await tabulerJusqua(page, /^Mon compte$/)
  await page.keyboard.press('Enter')
  await expect(page.getByText(/Rien n'est perdu/)).toBeVisible()
  panne = false
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(page.getByRole('button', { name: 'Me déconnecter' })).toBeVisible()
})

test.describe('zoom à 200 %', () => {
  test.use({ viewport: { width: 320, height: 640 } })
  test('le formulaire tient sans défiler sur le côté', async ({ page }) => {
    await fauxServeur(page)
    await page.goto('/#compte')
    await expect(page.getByLabel('Ton adresse mail')).toBeVisible()
    const largeur = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(largeur).toBeLessThanOrEqual(320)
    await verifierAccessibilite(page, 'Retrouver ma progression, à 320 px')
  })

  test('« Mon compte » et la confirmation aussi', async ({ page }) => {
    await fauxServeur(page, { dejaConnecte: true })
    await page.goto('/#compte')
    const largeur = () => page.evaluate(() => document.documentElement.scrollWidth)
    /** « Annuler », puis le focus revenu au titre : posé un instant après, il volerait l'Entrée du bouton suivant. */
    const annuler = async () => {
      await page.getByRole('button', { name: 'Annuler' }).press('Enter')
      await expect(page.getByRole('heading', { name: 'Mon compte' })).toBeFocused()
    }
    await expect(page.getByRole('button', { name: 'Me déconnecter' })).toBeVisible()
    expect(await largeur()).toBeLessThanOrEqual(320)
    await page.getByRole('button', { name: 'Me déconnecter' }).press('Enter')
    await expect(page.getByRole('heading', { name: 'Te déconnecter ?' })).toBeVisible()
    expect(await largeur()).toBeLessThanOrEqual(320)
    await annuler()
    await page.getByRole('button', { name: "Changer d'adresse" }).press('Enter')
    await expect(page.getByLabel('Ta nouvelle adresse mail')).toBeVisible()
    expect(await largeur()).toBeLessThanOrEqual(320)
    await verifierAccessibilite(page, "Changer d'adresse, à 320 px")
    await annuler()
    await page.getByRole('button', { name: 'Supprimer mon compte' }).press('Enter')
    await expect(page.getByRole('heading', { name: 'Supprimer ton compte ?' })).toBeVisible()
    expect(await largeur()).toBeLessThanOrEqual(320)
    await verifierAccessibilite(page, 'Supprimer ton compte, à 320 px')
  })
})
