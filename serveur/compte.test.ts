// @vitest-environment node
// (Le serveur ne tourne pas dans un navigateur : pas besoin de jsdom, et node:sqlite n'existe que dans Node.)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COMPTE, OBJET_DE_L_EMAIL } from '../src/domaine/compte.ts'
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
  type EnvironnementDuCompte,
} from './compte.ts'

// Le 8 décembre 2026 à midi, heure de Paris (l'hiver : UTC+1).
const MIDI = new Date('2026-12-08T11:00:00Z')
const plus = (instant: Date, ms: number) => new Date(instant.getTime() + ms)
const MINUTE = 60_000
const JOUR = 24 * 60 * MINUTE

const BON_JETON = 'jeton-turnstile-valide'

/**
 * Un petit monde de test : une base SQLite en mémoire avec les vraies migrations, de faux Turnstile et Scaleway (qui
 * notent ce qu'on leur demande), un faux binding d'alertes, et un faux ctx.waitUntil qui garde les tâches de fond.
 */
function monde(reglages: Partial<EnvironnementDuCompte> = {}) {
  const base = baseDeTest()
  /** Les e-mails confiés à Scaleway : destinataire, et Code lu dans le texte. */
  const emails: { adresse: string; code: string; corps: Record<string, unknown> }[] = []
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
    const destinataire = (corps.to as { email: string }[])[0].email
    const code = /(\d{3}) (\d{3})/.exec(corps.text as string)!
    emails.push({ adresse: destinataire, code: code[1] + code[2], corps })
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
  it("éteint (la production pour l'instant) : toutes les adresses du Compte répondent 404", async () => {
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

  it("envoie par Scaleway un e-mail en texte seul, sans HTML, avec la phrase contre l'escroquerie", async () => {
    const m = monde()
    const reponse = await m.demander('  Joueur@Exemple.FR ')
    expect(reponse.status).toBe(200)
    expect(await reponse.json()).toEqual({ envoye: true })
    expect(m.emails).toHaveLength(1)
    const { adresse, code, corps } = m.emails[0]
    expect(adresse).toBe('joueur@exemple.fr') // normalisée
    expect(corps.from).toEqual(EXPEDITEUR)
    expect(corps.subject).toBe(OBJET_DE_L_EMAIL)
    expect(corps).not.toHaveProperty('html')
    expect(corps.text).toContain('Ne donne ce code à personne. Duel Carbone ne te le demandera jamais.')
    expect(corps.text).not.toMatch(/https?:/)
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
    // Le Compte, lui, reste (son effacement après 2 ans sans Connexion viendra au lot 4).
    expect(sqlite.prepare('SELECT * FROM comptes').all()).toHaveLength(1)
  })
})
