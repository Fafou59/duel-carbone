// @vitest-environment node
// (Le serveur ne tourne pas dans un navigateur : pas besoin de jsdom, et node:sqlite n'existe que dans Node.)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COMPTE } from '../src/domaine/compte.ts'
import { mailDeLAvisDeChangement, mailDeLAvisDInactivite, mailDuChangement, mailDuCode } from '../src/domaine/mails.ts'
import { baseDeTest } from './base-de-test.ts'
import {
  egalesATempsConstant,
  empreinte,
  envoyerLeCode,
  EXPEDITEUR,
  nettoyerLesComptes,
  NOM_DU_COOKIE,
  tirerUnCode,
  traiterLeCompte,
  traiterLesComptesInactifs,
  type EnvironnementDuCompte,
} from './compte.ts'

// Le 8 décembre 2026 à midi, heure de Paris (l'hiver : UTC+1).
const MIDI = new Date('2026-12-08T11:00:00Z')
const plus = (instant: Date, ms: number) => new Date(instant.getTime() + ms)
const MINUTE = 60_000
const JOUR = 24 * 60 * MINUTE

const BON_JETON = 'jeton-turnstile-valide'

/** Les objets des deux avis : ils ne dépendent ni de l'adresse, ni de la date. */
const OBJET_DE_L_AVIS_DE_CHANGEMENT = mailDeLAvisDeChangement('a@b.fr').objet
const OBJET_DE_L_AVIS_D_INACTIVITE = mailDeLAvisDInactivite('2028-12-14').objet

/**
 * Un petit monde de test : une base SQLite en mémoire avec les vraies migrations, de faux Turnstile et Scaleway (qui
 * notent ce qu'on leur demande), un faux binding d'alertes, et un faux ctx.waitUntil qui garde les tâches de fond.
 */
function monde(reglages: Partial<EnvironnementDuCompte> = {}) {
  const base = baseDeTest()
  /** Les e-mails confiés à Scaleway : destinataire, objet, et Code lu dans le texte (vide pour un avis). */
  const emails: { adresse: string; code: string; objet: string; corps: Record<string, unknown> }[] = []
  /** Scaleway peut refuser tous les envois (panne). */
  let scalewayEnPanne = false
  const alertes: { to: string; subject: string; text: string }[] = []
  let hoteDeTurnstile = 'duelcarbone.fr'
  /** Scaleway peut être mis en attente, pour vérifier que la réponse n'attend pas l'e-mail. */
  let scalewayEnAttente: Promise<void> | null = null

  const transport = vi.fn(async (requete: Request) => {
    const corps = (await requete.json()) as Record<string, unknown>
    if (requete.url.includes('turnstile')) {
      const bon = corps.response === BON_JETON
      return Response.json({ success: bon, hostname: hoteDeTurnstile, 'error-codes': bon ? [] : ['invalid-input-response'] })
    }
    if (scalewayEnAttente) await scalewayEnAttente
    if (scalewayEnPanne) return Response.json({ type: 'internal_error' }, { status: 500 })
    const destinataire = (corps.to as { email: string }[])[0].email
    const code = /(?<!\d)\d{6}(?!\d)/.exec(corps.text as string)
    emails.push({ adresse: destinataire, code: code ? code[0] : '', objet: corps.subject as string, corps })
    return Response.json({ emails: [{ id: '1', status: 'new' }] })
  })

  const env: EnvironnementDuCompte = {
    BASE: base,
    COMPTE_OUVERT: 'oui',
    TURNSTILE_CLE_DE_SITE: 'cle-de-site',
    TURNSTILE_CLE_SECRETE: 'cle-secrete-de-production',
    SCALEWAY_CLE_SECRETE: 'cle-scaleway',
    COMPTE_ADRESSE_ALERTES: 'fabien@exemple.fr',
    ALERTES: { send: vi.fn(async (m) => void alertes.push(m)) },
    ...reglages,
  }
  const taches: Promise<unknown>[] = []
  const ctx = { waitUntil: (p: Promise<unknown>) => void taches.push(p) }

  /** Appelle une adresse du Compte, puis attend la fin des tâches de fond (l'e-mail). */
  const appeler = async (
    chemin: string,
    { corps, cookie, maintenant = MIDI, methode, attendre = true }: { corps?: unknown; cookie?: string | null; maintenant?: Date; methode?: string; attendre?: boolean } = {},
  ) => {
    const headers = new Headers()
    if (corps !== undefined) headers.set('Content-Type', 'application/json')
    if (cookie) headers.set('Cookie', `autre=1; ${NOM_DU_COOKIE}=${cookie}`)
    const requete = new Request(`https://duelcarbone.fr/api/compte${chemin}`, {
      method: methode ?? (corps === undefined ? 'GET' : 'POST'),
      headers,
      body: corps === undefined ? undefined : JSON.stringify(corps),
    })
    const reponse = (await traiterLeCompte(requete, env, ctx, maintenant, transport))!
    if (attendre) await Promise.all(taches.splice(0))
    return reponse
  }

  const demander = (adresse: string, options: { maintenant?: Date; jeton?: string; attendre?: boolean } = {}) =>
    appeler('/code', { corps: { adresse, jeton: options.jeton ?? BON_JETON }, ...options })
  const essayer = (adresse: string, code: string, maintenant = MIDI) => appeler('/connexion', { corps: { adresse, code }, maintenant })

  /** Demande un Code et se connecte : rend le jeton du cookie. */
  const seConnecter = async (adresse: string, maintenant = MIDI) => {
    await demander(adresse, { maintenant })
    const reponse = await essayer(adresse, emails.at(-1)!.code, maintenant)
    return jetonDe(reponse)!
  }

  return {
    base,
    env,
    emails,
    alertes,
    transport,
    taches,
    appeler,
    demander,
    essayer,
    seConnecter,
    turnstileRepondPour: (hote: string) => (hoteDeTurnstile = hote),
    mettreScalewayEnPanne: (enPanne: boolean) => (scalewayEnPanne = enPanne),
    mettreScalewayEnAttente: () => {
      let liberer!: () => void
      scalewayEnAttente = new Promise<void>((r) => (liberer = r))
      return () => {
        scalewayEnAttente = null
        liberer()
      }
    },
    compteur: (cle: string, jour = '2026-12-08') =>
      (base.sqlite.prepare('SELECT envois FROM envois_de_codes WHERE jour = ? AND cle = ?').get(jour, cle) as { envois: number } | undefined)?.envois ?? 0,
  }
}

/** Le corps JSON d'une réponse. */
const lire = async (reponse: Response) => (await reponse.json()) as Record<string, unknown>

/** Le jeton posé par une réponse (Set-Cookie), ou null. */
const jetonDe = (reponse: Response) => new RegExp(`${NOM_DU_COOKIE}=([^;]*)`).exec(reponse.headers.get('Set-Cookie') ?? '')?.[1] ?? null

describe('les outils du Code', () => {
  it('tire 6 chiffres, sans biais : un tirage de la dernière tranche incomplète est rejeté', () => {
    const tirages = [4_294_967_295, 4_294_000_000, 123]
    const hasard = (o: Uint32Array) => {
      o[0] = tirages.shift()!
    }
    // 2³² = 4 294 967 296 : la dernière tranche complète d'un million s'arrête à 4 294 000 000 (exclu).
    expect(tirerUnCode(hasard)).toBe('000123')
    expect(tirages).toEqual([])
    for (let i = 0; i < 50; i++) expect(tirerUnCode()).toMatch(/^\d{6}$/)
  })

  it("compare deux empreintes sans s'arrêter à la première différence", async () => {
    const a = await empreinte('sel123456')
    expect(egalesATempsConstant(a, await empreinte('sel123456'))).toBe(true)
    expect(egalesATempsConstant(a, await empreinte('sel123457'))).toBe(false)
    expect(egalesATempsConstant(a, a.slice(1))).toBe(false)
  })
})

describe("l'interrupteur COMPTE_OUVERT", () => {
  it("éteint : toutes les adresses du Compte répondent 404", async () => {
    const m = monde({ COMPTE_OUVERT: undefined })
    expect((await m.appeler('')).status).toBe(404)
    expect((await m.demander('joueur@exemple.fr')).status).toBe(404)
    expect((await m.essayer('joueur@exemple.fr', '123456')).status).toBe(404)
    expect((await m.appeler('/deconnexion', { corps: {} })).status).toBe(404)
    expect(m.transport).not.toHaveBeenCalled()
  })

  it('laisse les autres adresses aux autres modules', async () => {
    const m = monde()
    expect(await traiterLeCompte(new Request('https://duelcarbone.fr/api/rang-du-jour'), m.env)).toBeNull()
    expect(await traiterLeCompte(new Request('https://duelcarbone.fr/api/comptes'), m.env)).toBeNull()
  })

  it("allumé : l'état dit « non connecté » et donne la clé de site de Turnstile", async () => {
    const m = monde()
    const reponse = await m.appeler('')
    expect(reponse.status).toBe(200)
    expect(reponse.headers.get('Cache-Control')).toBe('no-store')
    expect(await reponse.json()).toEqual({ connecte: false, cleDeSite: 'cle-de-site' })
  })

  it('sans les secrets de Scaleway ou de Turnstile, ne propose pas de Code (pas de clé de site)', async () => {
    const m = monde({ SCALEWAY_CLE_SECRETE: undefined })
    expect(await (await m.appeler('')).json()).toEqual({ connecte: false, cleDeSite: null })
    expect((await m.demander('joueur@exemple.fr')).status).toBe(503)
  })
})

describe('demander un Code', () => {
  it("exige du JSON (un formulaire d'un autre site ne peut pas demander de Code)", async () => {
    const m = monde()
    const requete = new Request('https://duelcarbone.fr/api/compte/code', { method: 'POST', body: 'adresse=a@b.fr' })
    expect((await traiterLeCompte(requete, m.env, undefined, MIDI, m.transport))!.status).toBe(415)
  })

  it("envoie par Scaleway le mail du Code, en texte et en HTML, sans rien d'autre qu'une adresse et un expéditeur", async () => {
    const m = monde()
    const reponse = await m.demander('  Joueur@Exemple.FR ')
    expect(reponse.status).toBe(200)
    expect(await reponse.json()).toEqual({ envoye: true })
    expect(m.emails).toHaveLength(1)
    const { adresse, code, corps } = m.emails[0]
    expect(adresse).toBe('joueur@exemple.fr') // normalisée
    expect(corps.from).toEqual(EXPEDITEUR)
    // Les deux versions du même mail, avec le même Code (leur contenu est vérifié dans src/domaine/mails.test.ts).
    const mail = mailDuCode(code)
    expect(corps).toMatchObject({ subject: mail.objet, text: mail.texte, html: mail.html })
    expect(Object.keys(corps).sort()).toEqual(['from', 'html', 'project_id', 'subject', 'text', 'to'])
    // Dans la base : l'empreinte du Code, jamais le Code lui-même.
    const ligne = m.base.sqlite.prepare('SELECT * FROM codes_de_connexion').get() as Record<string, unknown>
    expect(JSON.stringify(ligne)).not.toContain(code)
    expect(ligne.expire_le).toBe(MIDI.getTime() + 10 * MINUTE)
  })

  it("répond toujours la même chose, que l'adresse ait un Compte ou non, sans même le regarder", async () => {
    const m = monde()
    await m.seConnecter('ancien@exemple.fr')
    const pourUnCompte = await m.demander('ancien@exemple.fr')
    const sansCompte = await m.demander('nouveau@exemple.fr')
    expect(pourUnCompte.status).toBe(sansCompte.status)
    expect(await pourUnCompte.text()).toBe(await sansCompte.text())
    expect([...pourUnCompte.headers]).toEqual([...sansCompte.headers])
  })

  it("présente sa clé à Scaleway, et si l'envoi est refusé, ne note que la raison (ni l'adresse, ni le Code)", async () => {
    const journal = vi.spyOn(console, 'error').mockImplementation(() => {})
    const requetes: Request[] = []
    const refuser = async (requete: Request) => {
      requetes.push(requete.clone())
      return Response.json({ type: 'permissions_denied', message: 'refus pour joueur@exemple.fr', details: [{ resource: 'email', action: 'create' }] }, { status: 403 })
    }
    expect(await envoyerLeCode('joueur@exemple.fr', '123456', 'cle-scaleway', refuser)).toBe('403, permissions_denied email create')
    expect(requetes[0].url).toBe('https://api.scaleway.com/transactional-email/v1alpha1/regions/fr-par/emails')
    expect(requetes[0].headers.get('X-Auth-Token')).toBe('cle-scaleway')
    expect(await requetes[0].json()).toHaveProperty('project_id')
    const ecrit = journal.mock.calls.flat().join(' ')
    expect(ecrit).toContain('403, permissions_denied')
    expect(ecrit).not.toMatch(/joueur|123\s?456/)
    journal.mockRestore()
  })

  it("répond avant d'envoyer l'e-mail : la réponse n'attend pas Scaleway (ctx.waitUntil)", async () => {
    const m = monde()
    const liberer = m.mettreScalewayEnAttente()
    const reponse = await m.demander('joueur@exemple.fr', { attendre: false })
    expect(reponse.status).toBe(200)
    expect(m.emails).toHaveLength(0) // Scaleway n'a pas encore répondu…
    expect(m.taches).toHaveLength(1) // …l'envoi continue en arrière-plan
    liberer()
    await Promise.all(m.taches)
    expect(m.emails).toHaveLength(1)
  })

  it('refuse sans une vérification Turnstile réussie, sans rien envoyer ni compter', async () => {
    const m = monde()
    expect((await m.demander('joueur@exemple.fr', { jeton: 'jeton-de-robot' })).status).toBe(403)
    expect((await m.appeler('/code', { corps: { adresse: 'joueur@exemple.fr' } })).status).toBe(400)
    expect(m.emails).toHaveLength(0)
    expect(m.compteur('*')).toBe(0)
  })

  it("refuse un jeton Turnstile résolu sur un autre site (contrôle du nom d'hôte)", async () => {
    const m = monde()
    m.turnstileRepondPour('site-copieur.example')
    expect((await m.demander('joueur@exemple.fr')).status).toBe(403)
    expect(m.emails).toHaveLength(0)
  })

  it('sur un aperçu, dit pourquoi Turnstile refuse ; en production, seulement le refus', async () => {
    const apercu = monde({ COMPTE_ENVOIS: 'essai' })
    apercu.turnstileRepondPour('site-copieur.example')
    expect(await (await apercu.demander('joueur@exemple.fr')).json()).toEqual({
      erreur: 'vérification refusée',
      raison: 'jeton valable ; erreurs : aucune ; site attendu duelcarbone.fr, reçu site-copieur.example',
    })
    const production = monde()
    expect(await (await production.demander('joueur@exemple.fr', { jeton: 'jeton-de-robot' })).json()).toEqual({ erreur: 'vérification refusée' })
  })

  it("accepte « example.com » avec la clé secrète d'essai de Cloudflare (en local et dans les tests)", async () => {
    const m = monde({ TURNSTILE_CLE_SECRETE: '1x0000000000000000000000000000000AA' })
    m.turnstileRepondPour('example.com')
    expect((await m.demander('joueur@exemple.fr')).status).toBe(200)
    expect(m.emails).toHaveLength(1)
  })

  it("refuse une adresse qui n'en est pas une", async () => {
    const m = monde()
    for (const adresse of ['', 'joueur', 'joueur@exemple', '@exemple.fr', 42, `${'a'.repeat(250)}@exemple.fr`]) {
      expect((await m.appeler('/code', { corps: { adresse, jeton: BON_JETON } })).status).toBe(400)
    }
  })

  it('5 Codes par jour et par adresse : le 6e reçoit la même réponse, mais aucun e-mail ne part', async () => {
    const m = monde()
    for (let i = 0; i < 5; i++) expect((await m.demander('joueur@exemple.fr')).status).toBe(200)
    // Majuscules et espaces : la même adresse, donc la même limite.
    const sixieme = await m.demander('JOUEUR@exemple.fr ')
    expect(sixieme.status).toBe(200)
    expect(await sixieme.json()).toEqual({ envoye: true })
    expect(m.emails).toHaveLength(5)
    // Une autre adresse n'est pas gênée.
    await m.demander('autre@exemple.fr')
    expect(m.emails).toHaveLength(6)
    // Le lendemain (à minuit, heure de Paris), la limite repart à zéro.
    await m.demander('joueur@exemple.fr', { maintenant: new Date('2026-12-08T23:00:00Z') })
    expect(m.emails).toHaveLength(7)
  })

  it("les adresses en « + » d'une même boîte partagent ses 5 Codes du jour, et chaque mail part à l'adresse demandée", async () => {
    const m = monde()
    const demandees = ['lea@exemple.fr', 'lea+jeux@exemple.fr', 'Lea+Test@exemple.fr', 'lea+a+b@exemple.fr', 'lea+jeux@exemple.fr']
    for (const adresse of demandees) expect((await m.demander(adresse)).status).toBe(200)
    expect(m.emails.map((e) => e.adresse)).toEqual(demandees.map((a) => a.toLowerCase()))
    expect(m.compteur('lea@exemple.fr')).toBe(5)
    const sixieme = await m.demander('lea+encore@exemple.fr')
    expect(sixieme.status).toBe(200)
    expect(await sixieme.json()).toEqual({ envoye: true })
    expect(m.emails).toHaveLength(5)
    // Une autre boîte n'est pas gênée, ni le même nom chez un autre hébergeur.
    await m.demander('leane@exemple.fr')
    await m.demander('lea+jeux@ailleurs.fr')
    expect(m.emails).toHaveLength(7)
  })

  it("les adresses en « + » gardent chacune leur Compte et leur Code", async () => {
    const m = monde()
    await m.seConnecter('lea@exemple.fr')
    await m.demander('lea+jeux@exemple.fr')
    const { code } = m.emails.at(-1)!
    expect((await m.essayer('lea@exemple.fr', code)).status).toBe(401)
    const reponse = await m.essayer('lea+jeux@exemple.fr', code)
    expect(await reponse.json()).toMatchObject({ connecte: true, nouveau: true, adresse: 'lea+jeux@exemple.fr' })
    expect(numeroDe(m, 'lea+jeux@exemple.fr')).not.toBe(numeroDe(m, 'lea@exemple.fr'))
  })

  it("plafond atteint : le Code est rendu à la boîte, même demandé pour une adresse en « + »", async () => {
    const m = monde()
    await m.demander('lea@exemple.fr')
    m.base.sqlite.prepare("UPDATE envois_de_codes SET envois = 250 WHERE cle = '*'").run()
    expect((await m.demander('lea+jeux@exemple.fr')).status).toBe(429)
    expect(m.compteur('lea@exemple.fr')).toBe(1)
  })

  it("plafond de 250 envois par jour pour tout le jeu, sans prendre de Code à l'adresse refusée", async () => {
    const m = monde()
    m.base.sqlite.prepare("INSERT INTO envois_de_codes (jour, cle, envois) VALUES ('2026-12-08', '*', 249)").run()
    expect((await m.demander('a@exemple.fr')).status).toBe(200)
    expect(m.compteur('*')).toBe(250)
    const refusee = await m.demander('b@exemple.fr')
    expect(refusee.status).toBe(429)
    expect(await refusee.json()).toEqual({ erreur: 'plafond' })
    expect(m.emails.map((e) => e.adresse)).toEqual(['a@exemple.fr'])
    expect(m.compteur('b@exemple.fr')).toBe(0)
    expect(m.compteur('*')).toBe(250)
    // Le lendemain, tout repart.
    expect((await m.demander('b@exemple.fr', { maintenant: plus(MIDI, JOUR) })).status).toBe(200)
  })

  it('prévient Fabien à 200 puis à 250 envois, une seule fois chacun dans la journée', async () => {
    const m = monde()
    m.base.sqlite.prepare("INSERT INTO envois_de_codes (jour, cle, envois) VALUES ('2026-12-08', '*', 198)").run()
    await m.demander('a@exemple.fr') // 199
    expect(m.alertes).toHaveLength(0)
    await m.demander('b@exemple.fr') // 200
    await m.demander('c@exemple.fr') // 201
    expect(m.alertes).toHaveLength(1)
    expect(m.alertes[0]).toMatchObject({ to: 'fabien@exemple.fr', subject: "Duel Carbone : 200 codes de connexion envoyés aujourd'hui" })
    m.base.sqlite.prepare("UPDATE envois_de_codes SET envois = 249 WHERE cle = '*'").run()
    await m.demander('d@exemple.fr') // 250
    await m.demander('e@exemple.fr') // refusé : plafond
    expect(m.alertes.map((a) => a.subject)).toEqual([
      "Duel Carbone : 200 codes de connexion envoyés aujourd'hui",
      "Duel Carbone : 250 codes de connexion envoyés aujourd'hui",
    ])
  })

  it("si l'envoi échoue : un aperçu dit pourquoi à une adresse d'essai, la production ne dit rien", async () => {
    const journal = vi.spyOn(console, 'error').mockImplementation(() => {})
    const avecPanne = (reglages: Partial<EnvironnementDuCompte>) => {
      const m = monde(reglages)
      const normal = m.transport.getMockImplementation()!
      m.transport.mockImplementation(async (requete) =>
        requete.url.includes('scaleway') ? Response.json({ type: 'denied_authentication' }, { status: 401 }) : normal(requete),
      )
      return m
    }
    const apercu = await avecPanne({ COMPTE_ENVOIS: 'essai', COMPTE_ADRESSES_ESSAI: 'essai@exemple.fr' }).demander('essai@exemple.fr')
    expect(apercu.status).toBe(502)
    expect(await apercu.json()).toEqual({ erreur: 'envoi refusé', raison: '401, denied_authentication' })
    const production = await avecPanne({}).demander('joueur@exemple.fr')
    expect(production.status).toBe(200)
    expect(await production.json()).toEqual({ envoye: true })
    journal.mockRestore()
  })

  it("sur les aperçus, n'écrit qu'aux adresses d'essai, et le dit aux autres (sans citer la liste)", async () => {
    const m = monde({ COMPTE_ENVOIS: 'essai', COMPTE_ADRESSES_ESSAI: 'essai1@exemple.fr, Essai2@Exemple.fr' })
    const horsListe = await m.demander('inconnu@exemple.fr')
    const dansLaListe = await m.demander('essai2@exemple.fr')
    expect(await dansLaListe.json()).toEqual({ envoye: true })
    expect(horsListe.status).toBe(502)
    expect(await horsListe.json()).toEqual({
      erreur: 'envoi refusé',
      raison: "adresse absente de la liste d'essai de cet aperçu (adresses dans la liste : 2)",
    })
    expect(m.emails.map((e) => e.adresse)).toEqual(['essai2@exemple.fr'])
  })
})

describe('se connecter avec le Code', () => {
  it("un Code juste crée le Compte et ouvre une Connexion, avec un cookie __Host-, HttpOnly, Secure, SameSite, d'un an", async () => {
    const m = monde()
    await m.demander('joueur@exemple.fr')
    const reponse = await m.essayer('joueur@exemple.fr', m.emails[0].code)
    expect(reponse.status).toBe(200)
    expect(await reponse.json()).toEqual({ connecte: true, nouveau: true, adresse: 'joueur@exemple.fr' })
    const cookie = reponse.headers.get('Set-Cookie')!
    expect(cookie).toMatch(new RegExp(`^${NOM_DU_COOKIE}=[A-Za-z0-9_-]{43}; `))
    expect(cookie).toContain('Max-Age=31536000')
    expect(cookie).toContain('Path=/')
    expect(cookie).toContain('Secure')
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('SameSite=Strict')
    expect(cookie).not.toContain('Domain')
    // Dans la base : l'empreinte du jeton, jamais le jeton ; et le Code est effacé (il ne sert qu'une fois).
    const jeton = jetonDe(reponse)!
    const connexion = m.base.sqlite.prepare('SELECT * FROM connexions').get() as Record<string, unknown>
    expect(connexion.empreinte).toBe(await empreinte(jeton))
    expect(JSON.stringify(m.base.sqlite.prepare('SELECT * FROM connexions, comptes').all())).not.toContain(jeton)
    expect(m.base.sqlite.prepare('SELECT * FROM codes_de_connexion').all()).toEqual([])
    // L'état le dit, avec l'adresse du Compte.
    expect(await (await m.appeler('', { cookie: jeton })).json()).toEqual({ connecte: true, adresse: 'joueur@exemple.fr', cleDeSite: 'cle-de-site' })
  })

  it('accepte le Code recopié avec un espace, et retrouve le même Compte la fois suivante', async () => {
    const m = monde()
    await m.seConnecter('joueur@exemple.fr')
    await m.demander('Joueur@exemple.fr')
    const code = m.emails[1].code
    const reponse = await m.essayer('JOUEUR@exemple.fr', `${code.slice(0, 3)} ${code.slice(3)}`)
    expect(await reponse.json()).toEqual({ connecte: true, nouveau: false, adresse: 'joueur@exemple.fr' })
    expect(m.base.sqlite.prepare('SELECT numero FROM comptes').all()).toHaveLength(1)
  })

  it("un Code ne sert qu'une fois", async () => {
    const m = monde()
    await m.demander('joueur@exemple.fr')
    expect((await m.essayer('joueur@exemple.fr', m.emails[0].code)).status).toBe(200)
    expect((await m.essayer('joueur@exemple.fr', m.emails[0].code)).status).toBe(401)
  })

  it("un seul Code actif : un nouveau Code annule l'ancien", async () => {
    const m = monde()
    await m.demander('joueur@exemple.fr')
    await m.demander('joueur@exemple.fr')
    const [ancien, nouveau] = m.emails.map((e) => e.code)
    if (ancien === nouveau) return // une chance sur un million : rien à vérifier
    expect((await m.essayer('joueur@exemple.fr', ancien)).status).toBe(401)
    expect((await m.essayer('joueur@exemple.fr', nouveau)).status).toBe(200)
  })

  it('5 essais par Code : après 5 Codes faux, même le bon est refusé', async () => {
    const m = monde()
    await m.demander('joueur@exemple.fr')
    const bon = m.emails[0].code
    const faux = bon === '000000' ? '111111' : '000000'
    for (let i = 0; i < COMPTE.essaisParCode; i++) {
      const reponse = await m.essayer('joueur@exemple.fr', faux)
      expect(reponse.status).toBe(401)
      expect(await reponse.json()).toEqual({ erreur: 'code refusé' })
    }
    expect((await m.essayer('joueur@exemple.fr', bon)).status).toBe(401)
  })

  it('un Code expire au bout de 10 minutes', async () => {
    const m = monde()
    await m.demander('joueur@exemple.fr')
    const { code } = m.emails[0]
    expect((await m.essayer('joueur@exemple.fr', code, plus(MIDI, 10 * MINUTE))).status).toBe(401)
    await m.demander('joueur@exemple.fr')
    expect((await m.essayer('joueur@exemple.fr', m.emails[1].code, plus(MIDI, 10 * MINUTE - 1000))).status).toBe(200)
  })

  it('faux, expiré, jamais demandé : la même réponse', async () => {
    const m = monde()
    const jamais = await m.essayer('personne@exemple.fr', '123456')
    await m.demander('joueur@exemple.fr')
    const expire = await m.essayer('joueur@exemple.fr', m.emails[0].code, plus(MIDI, JOUR))
    expect(jamais.status).toBe(401)
    expect(await jamais.text()).toBe(await expire.text())
  })

  it('refuse un Code mal formé', async () => {
    const m = monde()
    for (const code of ['12345', '1234567', 'abcdef', 123456]) {
      expect((await m.appeler('/connexion', { corps: { adresse: 'joueur@exemple.fr', code } })).status).toBe(400)
    }
  })
})

describe('rester connecté, se déconnecter', () => {
  it("un an glissant : chaque visite repousse l'échéance d'un an", async () => {
    const m = monde()
    const jeton = await m.seConnecter('joueur@exemple.fr')
    // 364 jours plus tard : toujours connecté, et le cookie est reposé pour un an de plus.
    const visite = await m.appeler('', { cookie: jeton, maintenant: plus(MIDI, 364 * JOUR) })
    expect((await lire(visite)).connecte).toBe(true)
    expect(visite.headers.get('Set-Cookie')).toContain(`${NOM_DU_COOKIE}=${jeton}; Max-Age=31536000`)
    // Encore 364 jours (728 depuis la Connexion) : toujours connecté, grâce à la visite.
    expect((await lire((await m.appeler('', { cookie: jeton, maintenant: plus(MIDI, 728 * JOUR) })))).connecte).toBe(true)
    // Puis plus d'un an sans visite : la Connexion n'est plus valable, et le cookie est effacé.
    const tropTard = await m.appeler('', { cookie: jeton, maintenant: plus(MIDI, (728 + 366) * JOUR) })
    expect((await lire(tropTard)).connecte).toBe(false)
    expect(tropTard.headers.get('Set-Cookie')).toContain('Max-Age=0')
  })

  it("la visite note aussi la dernière Connexion du Compte (pour l'effacement après 2 ans, au lot 4)", async () => {
    const m = monde()
    const jeton = await m.seConnecter('joueur@exemple.fr')
    await m.appeler('', { cookie: jeton, maintenant: plus(MIDI, 30 * JOUR) })
    expect(m.base.sqlite.prepare('SELECT cree_le, derniere_connexion FROM comptes').get()).toEqual({
      cree_le: '2026-12-08',
      derniere_connexion: '2027-01-07',
    })
  })

  it('la déconnexion efface la Connexion sur le serveur : le ticket ne vaut plus rien', async () => {
    const m = monde()
    const jeton = await m.seConnecter('joueur@exemple.fr')
    const reponse = await m.appeler('/deconnexion', { corps: {}, cookie: jeton })
    expect(reponse.status).toBe(200)
    expect(reponse.headers.get('Set-Cookie')).toMatch(new RegExp(`^${NOM_DU_COOKIE}=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Strict$`))
    expect(m.base.sqlite.prepare('SELECT * FROM connexions').all()).toEqual([])
    expect((await lire((await m.appeler('', { cookie: jeton })))).connecte).toBe(false)
  })

  it('« Déconnecter mes autres appareils » efface les autres Connexions du Compte, pas celle-ci, ni celles des autres Comptes', async () => {
    const m = monde()
    const telephone = await m.seConnecter('joueur@exemple.fr')
    const ordinateur = await m.seConnecter('joueur@exemple.fr')
    const tablette = await m.seConnecter('joueur@exemple.fr')
    const voisin = await m.seConnecter('voisin@exemple.fr')
    const reponse = await m.appeler('/autres-appareils', { corps: {}, cookie: telephone })
    expect(await reponse.json()).toEqual({ autres: 2 })
    const connecte = async (jeton: string) => (await lire((await m.appeler('', { cookie: jeton })))).connecte
    expect(await connecte(telephone)).toBe(true)
    expect(await connecte(ordinateur)).toBe(false)
    expect(await connecte(tablette)).toBe(false)
    expect(await connecte(voisin)).toBe(true)
    expect(await (await m.appeler('/autres-appareils', { corps: {}, cookie: telephone })).json()).toEqual({ autres: 0 })
  })

  it('« Déconnecter mes autres appareils » sans être connecté : refusé', async () => {
    const m = monde()
    expect((await m.appeler('/autres-appareils', { corps: {} })).status).toBe(401)
    expect((await m.appeler('/autres-appareils', { corps: {}, cookie: 'x'.repeat(43) })).status).toBe(401)
  })
})

describe('déposer et reprendre sa Progression', () => {
  const vide = { partiesDuJour: [], joursProteges: [], jokers: 0, meilleureSerieDAvant: 0, recordEntrainement: null, recordSurvie: null, carnet: [] }

  it('connecté : rend la Progression réunie, le repère du Compte et le Joker offert', async () => {
    const m = monde()
    const jeton = await m.seConnecter('joueur@exemple.fr')
    const reponse = await m.appeler('/progression', { corps: { progression: { ...vide, carnet: ['pates'] }, repere: null }, cookie: jeton })
    expect(reponse.status).toBe(200)
    const corps = await lire(reponse)
    expect(corps).toEqual({ repere: expect.stringMatching(/^[0-9a-f]{32}$/), joker: 'gagne', progression: { ...vide, carnet: ['pates'], jokers: 1 } })
    // Un autre appareil du même Compte la retrouve ; un autre Compte, non.
    const ordinateur = await m.seConnecter('joueur@exemple.fr')
    expect(await lire(await m.appeler('/progression', { corps: { progression: vide, repere: null }, cookie: ordinateur }))).toEqual({ ...corps, joker: null })
    const voisin = await m.seConnecter('voisin@exemple.fr')
    const chezLeVoisin = await m.appeler('/progression', { corps: { progression: vide, repere: corps.repere }, cookie: voisin })
    expect(chezLeVoisin.status).toBe(409)
    expect(await chezLeVoisin.text()).not.toContain('pates')
  })

  it('refuse sans Connexion, et efface le cookie qui ne vaut plus rien', async () => {
    const m = monde()
    const corps = { progression: vide, repere: null }
    expect((await m.appeler('/progression', { corps })).status).toBe(401)
    const perime = await m.appeler('/progression', { corps, cookie: 'x'.repeat(43) })
    expect(perime.status).toBe(401)
    expect(perime.headers.get('Set-Cookie')).toContain('Max-Age=0')
    expect(m.base.sqlite.prepare('SELECT * FROM progressions').all()).toEqual([])
  })

  it('refuse un envoi trop long, sans Progression, ou avec un repère illisible', async () => {
    const m = monde()
    const jeton = await m.seConnecter('joueur@exemple.fr')
    const statut = async (corps: unknown) => (await m.appeler('/progression', { corps, cookie: jeton })).status
    expect(await statut({ progression: { ...vide, carnet: ['x'.repeat(256_000)] }, repere: null })).toBe(400)
    expect(await statut({ repere: null })).toBe(400)
    expect(await statut({ progression: 'tout', repere: null })).toBe(400)
    expect(await statut({ progression: vide })).toBe(400)
    expect(await statut({ progression: vide, repere: "' OR 1=1" })).toBe(400)
    expect(m.base.sqlite.prepare('SELECT * FROM progressions').all()).toEqual([])
    // Dix ans de Duels du jour, sans en manquer un, tiennent dans la limite.
    const dixAns = Array.from({ length: 3650 }, () => ({ jour: '2026-12-08', score: 10, compteAuRang: false }))
    expect(await statut({ progression: { ...vide, partiesDuJour: dixAns }, repere: null })).toBe(200)
  })

  it('base en panne : 503, le jeu réessaiera', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const m = monde()
    const jeton = await m.seConnecter('joueur@exemple.fr')
    m.base.sqlite.exec('DROP TABLE progressions')
    expect((await m.appeler('/progression', { corps: { progression: vide, repere: null }, cookie: jeton })).status).toBe(503)
    vi.restoreAllMocks()
  })

  it("n'écrit rien dans les tables du Rang du jour ni du Taux d'erreur", async () => {
    const m = monde()
    const jeton = await m.seConnecter('joueur@exemple.fr')
    const partiesDuJour = [{ jour: '2026-12-08', score: 8, compteAuRang: false }]
    await m.appeler('/progression', { corps: { progression: { ...vide, partiesDuJour }, repere: null }, cookie: jeton })
    expect(m.base.sqlite.prepare('SELECT * FROM effectifs').all()).toEqual([])
    expect(m.base.sqlite.prepare('SELECT * FROM reponses').all()).toEqual([])
  })
})

describe('les journaux du Worker', () => {
  let journaux: string[]
  beforeEach(() => {
    journaux = []
    const noter = (...args: unknown[]) => void journaux.push(args.map(String).join(' '))
    vi.spyOn(console, 'log').mockImplementation(noter)
    vi.spyOn(console, 'error').mockImplementation(noter)
    vi.spyOn(console, 'warn').mockImplementation(noter)
  })
  afterEach(() => vi.restoreAllMocks())

  it("ne contiennent jamais d'adresse e-mail, de Code ni de jeton", async () => {
    const m = monde()
    const jeton = await m.seConnecter('secret.joueur@exemple.fr')
    await m.essayer('secret.joueur@exemple.fr', '000000')
    await m.appeler('/progression', { corps: { progression: { carnet: ['geste-secret'] }, repere: null }, cookie: jeton })
    await m.appeler('/autres-appareils', { corps: {}, cookie: jeton })
    await m.appeler('/deconnexion', { corps: {}, cookie: jeton })
    for (let i = 0; i < 6; i++) await m.demander('secret.joueur@exemple.fr')
    expect(journaux.length).toBeGreaterThan(0)
    const tout = journaux.join('\n')
    expect(tout).not.toContain('geste-secret')
    expect(tout).not.toContain('secret.joueur')
    expect(tout).not.toContain('@')
    expect(tout).not.toContain(jeton)
    for (const { code } of m.emails) expect(tout).not.toContain(code)
  })

  it("disent pourquoi Turnstile refuse (codes d'erreur, nom du site), sans le jeton", async () => {
    const m = monde()
    await m.demander('joueur@exemple.fr', { jeton: 'jeton-de-robot-tres-reconnaissable' })
    m.turnstileRepondPour('site-copieur.example')
    await m.demander('joueur@exemple.fr')
    const tout = journaux.join('\n')
    expect(tout).toContain('jeton refusé ; erreurs : invalid-input-response ; site attendu duelcarbone.fr')
    expect(tout).toContain('jeton valable ; erreurs : aucune ; site attendu duelcarbone.fr, reçu site-copieur.example')
    expect(tout).not.toContain('jeton-de-robot-tres-reconnaissable')
    expect(tout).not.toContain('@')
  })
})

describe('le ménage du matin', () => {
  it('efface les réponses aux Duels du jour passés, pas le reste de la Progression', async () => {
    const m = monde()
    const jeton = await m.seConnecter('joueur@exemple.fr')
    const reponses = { duels: Array.from({ length: 10 }, (_, i) => `a${i}>b${i}`), choix: Array.from({ length: 10 }, (_, i) => `a${i}`) }
    const partiesDuJour = [{ jour: '2026-12-08', score: 8, compteAuRang: true, reponses }]
    await m.appeler('/progression', { corps: { progression: { partiesDuJour }, repere: null }, cookie: jeton })
    const gardees = () => m.base.sqlite.prepare('SELECT jour_des_reponses, reponses, faits FROM progressions').get()
    await nettoyerLesComptes(m.env, MIDI)
    expect(gardees()).toMatchObject({ jour_des_reponses: '2026-12-08', reponses: JSON.stringify(reponses) })
    await nettoyerLesComptes(m.env, plus(MIDI, JOUR))
    expect(gardees()).toEqual({ jour_des_reponses: null, reponses: null, faits: expect.stringContaining('"score":8') })
  })

  it('efface les Codes expirés, les compteurs des jours passés et les Connexions oubliées depuis un an', async () => {
    const m = monde()
    await m.seConnecter('ancien@exemple.fr')
    await m.demander('joueur@exemple.fr')
    const lendemain = plus(MIDI, JOUR)
    await nettoyerLesComptes(m.env, lendemain)
    const { sqlite } = m.base
    expect(sqlite.prepare('SELECT * FROM codes_de_connexion').all()).toEqual([])
    expect(sqlite.prepare('SELECT * FROM envois_de_codes').all()).toEqual([])
    expect(sqlite.prepare('SELECT * FROM connexions').all()).toHaveLength(1)
    await nettoyerLesComptes(m.env, plus(MIDI, 366 * JOUR))
    expect(sqlite.prepare('SELECT * FROM connexions').all()).toEqual([])
    // Le Compte, lui, reste : il n'est effacé qu'après 2 ans sans visite, et un avis (traiterLesComptesInactifs).
    expect(sqlite.prepare('SELECT * FROM comptes').all()).toHaveLength(1)
  })
})

/** Toutes les lignes de la base qui citent un Compte ou une adresse : ce qu'une suppression doit vider. */
function lignesDu(base: ReturnType<typeof baseDeTest>, numero: number, adresses: string[]) {
  const { sqlite } = base
  const parAdresse = (table: string, colonne: string) =>
    adresses.flatMap((a) => sqlite.prepare(`SELECT * FROM ${table} WHERE ${colonne} = ?`).all(a))
  return [
    ...sqlite.prepare('SELECT * FROM comptes WHERE numero = ?').all(numero),
    ...sqlite.prepare('SELECT * FROM connexions WHERE compte = ?').all(numero),
    ...sqlite.prepare('SELECT * FROM progressions WHERE compte = ?').all(numero),
    ...sqlite.prepare('SELECT * FROM codes_de_connexion WHERE pour_le_compte = ?').all(numero),
    ...parAdresse('comptes', 'adresse'),
    ...parAdresse('codes_de_connexion', 'adresse'),
    ...parAdresse('envois_de_codes', 'cle'),
  ]
}

const numeroDe = (m: ReturnType<typeof monde>, adresse: string) =>
  (m.base.sqlite.prepare('SELECT numero FROM comptes WHERE adresse = ?').get(adresse) as { numero: number } | undefined)?.numero

describe('supprimer son Compte', () => {
  it('efface tout, tout de suite : le Compte, sa Progression, les Connexions de tous ses appareils, ses Codes et compteurs', async () => {
    const m = monde()
    const telephone = await m.seConnecter('joueur@exemple.fr')
    const ordinateur = await m.seConnecter('joueur@exemple.fr')
    await m.appeler('/progression', { corps: { progression: { carnet: ['pates'] }, repere: null }, cookie: telephone })
    // Un Code de connexion en cours, et un changement d'adresse commencé (un Code attend à la nouvelle adresse).
    await m.demander('joueur@exemple.fr')
    await m.appeler('/adresse/code', { corps: { adresse: 'nouvelle@exemple.fr', jeton: BON_JETON }, cookie: telephone })
    const voisin = await m.seConnecter('voisin@exemple.fr')
    const numero = numeroDe(m, 'joueur@exemple.fr')!
    expect(lignesDu(m.base, numero, ['joueur@exemple.fr', 'nouvelle@exemple.fr']).length).toBeGreaterThan(5)

    const reponse = await m.appeler('/suppression', { corps: {}, cookie: telephone })
    expect(reponse.status).toBe(200)
    expect(await reponse.json()).toEqual({ supprime: true })
    expect(reponse.headers.get('Set-Cookie')).toContain('Max-Age=0')
    // Plus rien du Compte, ni le Code en attente à la nouvelle adresse. Seul reste le compteur de celle-ci : elle
    // n'a pas été confirmée, il n'est donc pas à lui (le test suivant).
    expect(lignesDu(m.base, numero, ['joueur@exemple.fr'])).toEqual([])
    expect(lignesDu(m.base, numero, ['nouvelle@exemple.fr'])).toEqual([{ jour: '2026-12-08', cle: 'nouvelle@exemple.fr', envois: 1 }])
    // L'autre appareil n'est plus connecté ; le voisin, si.
    expect((await lire(await m.appeler('', { cookie: ordinateur }))).connecte).toBe(false)
    expect((await lire(await m.appeler('', { cookie: voisin }))).connecte).toBe(true)
    // Le compteur de tout le jeu reste : il ne dit rien de personne, et protège le plafond du jour.
    expect(m.compteur('*')).toBeGreaterThan(0)
  })

  it("efface aussi le compteur de sa boîte quand son adresse porte un « + »", async () => {
    const m = monde()
    const jeton = await m.seConnecter('lea+jeux@exemple.fr')
    expect(m.compteur('lea@exemple.fr')).toBe(1)
    await m.appeler('/suppression', { corps: {}, cookie: jeton })
    // Aucune ligne ne cite plus sa boîte : seul reste le compteur de tout le jeu.
    expect(m.base.sqlite.prepare('SELECT cle FROM envois_de_codes').all()).toEqual([{ cle: '*' }])
  })

  it("n'efface que ses propres compteurs : celui d'une adresse qui n'est pas la sienne reste jusqu'au ménage du matin", async () => {
    const m = monde()
    const jeton = await m.seConnecter('joueur@exemple.fr')
    for (let i = 1; i < COMPTE.codesParJourEtParAdresse; i++) await m.demander('autre@exemple.fr')
    // Un changement d'adresse demandé, mais pas confirmé par le Code : l'autre adresse n'est pas celle du Compte.
    await m.appeler('/adresse/code', { corps: { adresse: 'autre@exemple.fr', jeton: BON_JETON }, cookie: jeton })
    expect(m.compteur('autre@exemple.fr')).toBe(COMPTE.codesParJourEtParAdresse)

    expect((await m.appeler('/suppression', { corps: {}, cookie: jeton })).status).toBe(200)
    expect(m.compteur('joueur@exemple.fr')).toBe(0)
    expect(m.compteur('autre@exemple.fr')).toBe(COMPTE.codesParJourEtParAdresse)
    // Sa limite du jour tient toujours : la réponse habituelle, mais aucun mail.
    const avant = m.emails.length
    expect(await (await m.demander('autre@exemple.fr')).json()).toEqual({ envoye: true })
    expect(m.emails).toHaveLength(avant)
    // Le lendemain matin, le ménage l'efface comme tous les autres.
    await nettoyerLesComptes(m.env, plus(MIDI, JOUR))
    expect(m.base.sqlite.prepare('SELECT * FROM envois_de_codes').all()).toEqual([])
  })

  it('recréer un Compte avec la même adresse repart de zéro, Joker offert compris (décidé avec Fabien)', async () => {
    const m = monde()
    const jeton = await m.seConnecter('joueur@exemple.fr')
    await m.appeler('/progression', { corps: { progression: { carnet: ['pates'] }, repere: null }, cookie: jeton })
    await m.appeler('/suppression', { corps: {}, cookie: jeton })
    const nouveau = await m.seConnecter('joueur@exemple.fr')
    const corps = await lire(await m.appeler('/progression', { corps: { progression: {}, repere: null }, cookie: nouveau }))
    expect(corps.joker).toBe('gagne')
    expect((corps.progression as { carnet: string[] }).carnet).toEqual([])
  })

  it('sans Connexion : refusé, rien n\'est effacé', async () => {
    const m = monde()
    await m.seConnecter('joueur@exemple.fr')
    expect((await m.appeler('/suppression', { corps: {} })).status).toBe(401)
    expect(m.base.sqlite.prepare('SELECT * FROM comptes').all()).toHaveLength(1)
  })

  it('base en panne : 503, et le Compte est intact (tout ou rien)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const m = monde()
    const jeton = await m.seConnecter('joueur@exemple.fr')
    await m.appeler('/progression', { corps: { progression: {}, repere: null }, cookie: jeton })
    // La dernière requête du lot échoue : D1 annule les précédentes.
    const batch = m.base.batch
    m.base.batch = (requetes) => batch([...requetes, m.base.prepare('SELECT * FROM table_qui_n_existe_pas')])
    expect((await m.appeler('/suppression', { corps: {}, cookie: jeton })).status).toBe(503)
    expect(m.base.sqlite.prepare('SELECT * FROM progressions').all()).toHaveLength(1)
    expect(m.base.sqlite.prepare('SELECT * FROM connexions').all()).toHaveLength(1)
    vi.restoreAllMocks()
  })
})

describe("changer d'adresse", () => {
  /** Connecté à `ancienne`, demande un Code pour `nouvelle`, et rend ce qu'il faut pour le saisir. */
  async function commencer(m: ReturnType<typeof monde>, ancienne = 'ancienne@exemple.fr', nouvelle = 'nouvelle@exemple.fr') {
    const jeton = await m.seConnecter(ancienne)
    const demande = await m.appeler('/adresse/code', { corps: { adresse: nouvelle, jeton: BON_JETON }, cookie: jeton })
    return { jeton, demande, code: m.emails.at(-1)!.code }
  }

  it("envoie un Code à la nouvelle adresse, puis la relie au Compte et prévient l'ancienne", async () => {
    const m = monde()
    const { jeton, demande, code } = await commencer(m)
    expect(await demande.json()).toEqual({ envoye: true })
    expect(m.emails.at(-1)).toMatchObject({ adresse: 'nouvelle@exemple.fr', objet: mailDuChangement(code).objet })
    const numero = numeroDe(m, 'ancienne@exemple.fr')

    const reponse = await m.appeler('/adresse', { corps: { adresse: 'Nouvelle@Exemple.fr', code }, cookie: jeton })
    expect(reponse.status).toBe(200)
    expect(await reponse.json()).toEqual({ adresse: 'nouvelle@exemple.fr' })
    // Le même Compte (sa Progression, ses Connexions) porte la nouvelle adresse.
    expect(numeroDe(m, 'nouvelle@exemple.fr')).toBe(numero)
    expect(numeroDe(m, 'ancienne@exemple.fr')).toBeUndefined()
    expect((await lire(await m.appeler('', { cookie: jeton }))).adresse).toBe('nouvelle@exemple.fr')
    // L'avis à l'ancienne adresse, avec la nouvelle à demi cachée.
    const avis = m.emails.at(-1)!
    expect(avis).toMatchObject({ adresse: 'ancienne@exemple.fr', objet: OBJET_DE_L_AVIS_DE_CHANGEMENT, code: '' })
    expect(avis.corps.text).toContain('n•••@exemple.fr')
    expect(avis.corps.text).not.toContain('nouvelle@')
    expect(avis.corps.html).not.toContain('nouvelle@')
    // Les Codes partent désormais à la nouvelle adresse, et l'ancienne ne retrouve plus ce Compte.
    expect(numeroDe(m, 'nouvelle@exemple.fr')).toBe(numero)
  })

  it("dit au jeu pourquoi il refuse : un motif stable, et l'ancienne phrase pour les versions du jeu encore en cache", async () => {
    const m = monde()
    const { jeton, code } = await commencer(m)
    const corps = { adresse: 'nouvelle@exemple.fr', code: code === '000000' ? '111111' : '000000' }
    const refuse = await m.appeler('/adresse', { corps, cookie: jeton })
    expect(refuse.status).toBe(401)
    expect(await refuse.json()).toEqual({ erreur: 'code refusé', motif: 'code-refuse' })
    const deconnecte = await m.appeler('/adresse', { corps })
    expect(deconnecte.status).toBe(401)
    expect(await deconnecte.json()).toEqual({ erreur: 'non connecté', motif: 'non-connecte' })
  })

  it("vers une adresse qui a déjà un Compte : la demande répond comme d'habitude, le refus ne vient qu'après le Code juste", async () => {
    const m = monde()
    await m.seConnecter('prise@exemple.fr')
    const { jeton, demande, code } = await commencer(m, 'ancienne@exemple.fr', 'prise@exemple.fr')
    // Rien, dans la demande, ne dit à un curieux que l'adresse a un Compte.
    expect(demande.status).toBe(200)
    expect(await demande.json()).toEqual({ envoye: true })
    // Un faux Code : le refus habituel, pas « adresse prise ».
    expect((await m.appeler('/adresse', { corps: { adresse: 'prise@exemple.fr', code: code === '000000' ? '111111' : '000000' }, cookie: jeton })).status).toBe(401)
    const reponse = await m.appeler('/adresse', { corps: { adresse: 'prise@exemple.fr', code }, cookie: jeton })
    expect(reponse.status).toBe(409)
    expect(await reponse.json()).toEqual({ erreur: 'adresse prise' })
    // Rien n'a changé, et aucun avis n'est parti.
    expect(numeroDe(m, 'ancienne@exemple.fr')).toBeDefined()
    expect(m.emails.filter((e) => e.objet === OBJET_DE_L_AVIS_DE_CHANGEMENT)).toEqual([])
  })

  it('le Code de changement ne sert pas à se connecter, et un Code de connexion ne sert pas à changer', async () => {
    const m = monde()
    const { jeton, code } = await commencer(m)
    // Avec le Code du changement, on ne crée pas de Compte à la nouvelle adresse.
    expect((await m.essayer('nouvelle@exemple.fr', code)).status).toBe(401)
    expect(numeroDe(m, 'nouvelle@exemple.fr')).toBeUndefined()
    // Un Code de connexion demandé pour la nouvelle adresse remplace celui du changement, et ne le vaut pas.
    await m.demander('nouvelle@exemple.fr')
    expect((await m.appeler('/adresse', { corps: { adresse: 'nouvelle@exemple.fr', code: m.emails.at(-1)!.code }, cookie: jeton })).status).toBe(401)
  })

  it("seul le Compte qui l'a demandé peut se servir du Code", async () => {
    const m = monde()
    const { code } = await commencer(m)
    const voisin = await m.seConnecter('voisin@exemple.fr')
    expect((await m.appeler('/adresse', { corps: { adresse: 'nouvelle@exemple.fr', code }, cookie: voisin })).status).toBe(401)
  })

  it('les mêmes protections que la Connexion : connecté, Turnstile, 5 Codes par jour, plafond, 5 essais, 10 minutes', async () => {
    const m = monde()
    const jeton = await m.seConnecter('ancienne@exemple.fr')
    const demander = (adresse: string, options: { jeton?: string; cookie?: string | null } = {}) =>
      m.appeler('/adresse/code', { corps: { adresse, jeton: options.jeton ?? BON_JETON }, cookie: options.cookie === undefined ? jeton : options.cookie })
    expect((await demander('nouvelle@exemple.fr', { cookie: null })).status).toBe(401)
    expect((await demander('nouvelle@exemple.fr', { jeton: 'robot' })).status).toBe(403)
    expect((await demander('Ancienne@exemple.fr')).status).toBe(400)
    const avant = m.emails.length
    for (let i = 0; i < 6; i++) expect((await demander('nouvelle@exemple.fr')).status).toBe(200)
    expect(m.emails.length - avant).toBe(COMPTE.codesParJourEtParAdresse)
    // 5 essais, pas un de plus.
    const { code } = m.emails.at(-1)!
    for (let i = 0; i < COMPTE.essaisParCode; i++) await m.appeler('/adresse', { corps: { adresse: 'nouvelle@exemple.fr', code: '000000' === code ? '111111' : '000000' }, cookie: jeton })
    expect((await m.appeler('/adresse', { corps: { adresse: 'nouvelle@exemple.fr', code }, cookie: jeton })).status).toBe(401)
    // 10 minutes.
    await demander('autre@exemple.fr')
    const tard = await m.appeler('/adresse', { corps: { adresse: 'autre@exemple.fr', code: m.emails.at(-1)!.code }, cookie: jeton, maintenant: plus(MIDI, 11 * MINUTE) })
    expect(tard.status).toBe(401)
    // Le plafond de tout le jeu s'applique aussi.
    m.base.sqlite.prepare("UPDATE envois_de_codes SET envois = ? WHERE cle = '*'").run(COMPTE.envoisParJour)
    expect((await demander('encore@exemple.fr')).status).toBe(429)
  })
})

describe('les Comptes inactifs', () => {
  /** Un Compte dont la dernière visite remonte à `jours` jours avant MIDI. */
  async function compteVieux(m: ReturnType<typeof monde>, adresse: string, jours: number) {
    const jeton = await m.seConnecter(adresse, plus(MIDI, -jours * JOUR))
    await m.appeler('/progression', { corps: { progression: {}, repere: null }, cookie: jeton, maintenant: plus(MIDI, -jours * JOUR) })
    return jeton
  }
  const avisDe = (m: ReturnType<typeof monde>) => m.emails.filter((e) => e.objet === OBJET_DE_L_AVIS_D_INACTIVITE)
  const comptes = (m: ReturnType<typeof monde>) => m.base.sqlite.prepare('SELECT adresse, avis_d_inactivite FROM comptes ORDER BY adresse').all()

  it("un mois avant les 2 ans : un avis, une seule fois, même si la tâche passe deux fois ; rien n'est supprimé", async () => {
    const m = monde()
    await compteVieux(m, 'endormi@exemple.fr', 701)
    await compteVieux(m, 'recent@exemple.fr', 600)
    expect(await traiterLesComptesInactifs(m.env, MIDI, m.transport)).toEqual({ avis: 1, supprimes: 0 })
    expect(await traiterLesComptesInactifs(m.env, MIDI, m.transport)).toEqual({ avis: 0, supprimes: 0 })
    expect(await traiterLesComptesInactifs(m.env, plus(MIDI, 5 * JOUR), m.transport)).toEqual({ avis: 0, supprimes: 0 })
    expect(avisDe(m)).toHaveLength(1)
    expect(avisDe(m)[0].adresse).toBe('endormi@exemple.fr')
    // La date annoncée : 2 ans après la dernière visite (701 jours avant le 8/12/2026, plus 730 jours).
    expect(avisDe(m)[0].corps.text).toContain('07/01/2027')
    expect(comptes(m)).toEqual([
      { adresse: 'endormi@exemple.fr', avis_d_inactivite: '2026-12-08' },
      { adresse: 'recent@exemple.fr', avis_d_inactivite: null },
    ])
  })

  it('deux tâches en même temps : un seul avis part', async () => {
    const m = monde()
    await compteVieux(m, 'endormi@exemple.fr', 701)
    const bilans = await Promise.all([traiterLesComptesInactifs(m.env, MIDI, m.transport), traiterLesComptesInactifs(m.env, MIDI, m.transport)])
    expect(bilans.map((b) => b.avis).sort()).toEqual([0, 1])
    expect(avisDe(m)).toHaveLength(1)
  })

  it("après 2 ans sans visite et l'avis parti depuis un mois : tout est supprimé", async () => {
    const m = monde()
    await compteVieux(m, 'endormi@exemple.fr', 701)
    const numero = numeroDe(m, 'endormi@exemple.fr')!
    await traiterLesComptesInactifs(m.env, MIDI, m.transport)
    // 29 jours après l'avis (730 jours sans visite) : pas encore, l'avis promet un mois.
    expect(await traiterLesComptesInactifs(m.env, plus(MIDI, 29 * JOUR), m.transport)).toEqual({ avis: 0, supprimes: 0 })
    expect(await traiterLesComptesInactifs(m.env, plus(MIDI, 30 * JOUR), m.transport)).toEqual({ avis: 0, supprimes: 1 })
    expect(lignesDu(m.base, numero, ['endormi@exemple.fr'])).toEqual([])
  })

  it("jamais de suppression si l'avis n'est pas parti : Scaleway en panne, on réessaie le lendemain", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const m = monde()
    await compteVieux(m, 'endormi@exemple.fr', 800)
    m.mettreScalewayEnPanne(true)
    expect(await traiterLesComptesInactifs(m.env, MIDI, m.transport)).toEqual({ avis: 0, supprimes: 0 })
    expect(comptes(m)).toEqual([{ adresse: 'endormi@exemple.fr', avis_d_inactivite: null }])
    m.mettreScalewayEnPanne(false)
    expect(await traiterLesComptesInactifs(m.env, plus(MIDI, JOUR), m.transport)).toEqual({ avis: 1, supprimes: 0 })
    // Même 800 jours sans visite : un mois de délai après l'avis.
    expect(await traiterLesComptesInactifs(m.env, plus(MIDI, 30 * JOUR), m.transport)).toEqual({ avis: 0, supprimes: 0 })
    expect(await traiterLesComptesInactifs(m.env, plus(MIDI, 31 * JOUR), m.transport)).toEqual({ avis: 0, supprimes: 1 })
    vi.restoreAllMocks()
  })

  it("un envoi interrompu (le Worker s'arrête) ne vaut pas avis : il est repris le lendemain, jamais supprimé sans", async () => {
    const m = monde()
    await compteVieux(m, 'endormi@exemple.fr', 800)
    m.base.sqlite.prepare("UPDATE comptes SET avis_d_inactivite = 'envoi-2026-11-01'").run()
    expect(await traiterLesComptesInactifs(m.env, MIDI, m.transport)).toEqual({ avis: 1, supprimes: 0 })
  })

  it("une visite efface l'avis : le joueur garde son Compte, et un nouvel avis partira s'il s'endort de nouveau", async () => {
    const m = monde()
    const jeton = await compteVieux(m, 'endormi@exemple.fr', 701)
    await traiterLesComptesInactifs(m.env, MIDI, m.transport)
    // Le joueur avait un an de Connexion : sa dernière visite date de 701 jours, son jeton n'est plus valable…
    expect((await lire(await m.appeler('', { cookie: jeton, maintenant: plus(MIDI, 2 * JOUR) }))).connecte).toBe(false)
    // … il se reconnecte avec un Code.
    await m.seConnecter('endormi@exemple.fr', plus(MIDI, 2 * JOUR))
    expect(comptes(m)).toEqual([{ adresse: 'endormi@exemple.fr', avis_d_inactivite: null }])
    expect(await traiterLesComptesInactifs(m.env, plus(MIDI, 40 * JOUR), m.transport)).toEqual({ avis: 0, supprimes: 0 })
  })

  it("sur un aperçu, n'écrit qu'aux adresses d'essai (et ne supprime donc que celles-là)", async () => {
    const m = monde({ COMPTE_ENVOIS: 'essai', COMPTE_ADRESSES_ESSAI: 'essai@exemple.fr,endormi@exemple.fr' })
    await compteVieux(m, 'endormi@exemple.fr', 800)
    // Un Compte hors de la liste d'essai (créé par la production, par exemple) : ni avis, ni suppression.
    m.base.sqlite.prepare("INSERT INTO comptes (adresse, cree_le, derniere_connexion) VALUES ('inconnu@exemple.fr', '2024-01-01', '2024-01-01')").run()
    expect(await traiterLesComptesInactifs(m.env, MIDI, m.transport)).toEqual({ avis: 1, supprimes: 0 })
    expect(avisDe(m).map((e) => e.adresse)).toEqual(['endormi@exemple.fr'])
    expect(await traiterLesComptesInactifs(m.env, plus(MIDI, 31 * JOUR), m.transport)).toEqual({ avis: 0, supprimes: 1 })
    expect(comptes(m)).toEqual([{ adresse: 'inconnu@exemple.fr', avis_d_inactivite: null }])
  })

  it("l'essai de l'aperçu : « avis » envoie l'avis, puis « suppression » supprime le Compte ; ailleurs, l'adresse n'existe pas", async () => {
    const m = monde({ COMPTE_ENVOIS: 'essai', COMPTE_ADRESSES_ESSAI: 'essai@exemple.fr' })
    const jeton = await m.seConnecter('essai@exemple.fr')
    const etat = await lire(await m.appeler('', { cookie: jeton }))
    expect(etat.essai).toBe(true)
    const essayer = (etape: string) => m.appeler('/essai/inactivite', { corps: { etape }, cookie: jeton })
    // « suppression » sans avis parti : l'avis part, rien n'est supprimé.
    expect(await lire(await essayer('suppression'))).toEqual({ avis: 1, supprimes: 0 })
    expect(await lire(await essayer('avis'))).toEqual({ avis: 1, supprimes: 0 })
    expect(await lire(await essayer('suppression'))).toEqual({ avis: 0, supprimes: 1 })
    expect(m.base.sqlite.prepare('SELECT * FROM comptes').all()).toEqual([])

    const production = monde()
    const autre = await production.seConnecter('joueur@exemple.fr')
    expect((await lire(await production.appeler('', { cookie: autre }))).essai).toBeUndefined()
    expect((await production.appeler('/essai/inactivite', { corps: { etape: 'avis' }, cookie: autre })).status).toBe(404)
  })
})
