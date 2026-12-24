// @vitest-environment node
// (Le serveur ne tourne pas dans un navigateur : pas besoin de jsdom, et node:sqlite n'existe que dans Node.)
import { beforeEach, describe, expect, it } from 'vitest'
import calendrierJson from '../src/donnees/calendrier.json'
import { GESTES_CALCULES } from '../src/donnees/index.ts'
import { partieDuJour, type Calendrier } from '../src/domaine/calendrier.ts'
import { cleDePaire, moinsEmetteur, plusEmetteur, type Duel } from '../src/domaine/duel.ts'
import { genererPartie } from '../src/domaine/generateur.ts'
import { hasardReproductible } from '../src/domaine/hasard.ts'
import { cleDuDuel } from '../src/domaine/taux-d-erreur.ts'
import { DUELS_THEMATIQUES } from '../src/donnees/duels-thematiques.ts'
import { numeroDuJour } from '../src/domaine/jour.ts'
import { traiterRequete } from './api.ts'
import { compterUneSalle, lireComptes, type BaseD1 } from './base.ts'
import { baseDeTest } from './base-de-test.ts'

// Le 22 novembre 2026 à 15 h, heure de Paris : le Duel du jour n° 9.
const JOUR = '2026-11-22'
const MAINTENANT = new Date('2026-11-22T14:00:00Z')
const NUMERO = numeroDuJour(JOUR)
const DUELS = partieDuJour(calendrierJson as Calendrier, JOUR, GESTES_CALCULES, [])

/** Les 10 choix d'un joueur qui a trouvé les `bonnes` premières réponses, puis s'est trompé. */
const choixPour = (bonnes: number) =>
  DUELS.map((duel: Duel, i) => {
    const bon = plusEmetteur(duel).id
    return i < bonnes ? bon : bon === duel.a.id ? duel.b.id : duel.a.id
  })

const URL_API = 'https://duelcarbone.fr/api/rang-du-jour'
const envoyer = (corps: unknown, base: BaseD1, entetes: Record<string, string> = { 'Content-Type': 'application/json' }) =>
  traiterRequete(
    new Request(URL_API, { method: 'POST', headers: entetes, body: typeof corps === 'string' ? corps : JSON.stringify(corps) }),
    { BASE: base },
    MAINTENANT,
  )
const lire = (base: BaseD1, maintenant = MAINTENANT) => traiterRequete(new Request(URL_API), { BASE: base }, maintenant)
const URL_TAUX = 'https://duelcarbone.fr/api/taux-d-erreur'
const lireTaux = (cles: string[], base: BaseD1) =>
  traiterRequete(new Request(`${URL_TAUX}?${new URLSearchParams({ paires: cles.join(',') })}`), { BASE: base }, MAINTENANT)

describe('le serveur du Rang du jour', () => {
  let base: ReturnType<typeof baseDeTest>
  beforeEach(() => {
    base = baseDeTest()
  })

  it('compte un joueur dans la case de son score, recalculé à partir de ses choix', async () => {
    const reponse = await envoyer({ numero: NUMERO, choix: choixPour(7) }, base)
    expect(reponse.status).toBe(200)
    const effectifs = [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]
    expect(await reponse.json()).toMatchObject({ numero: NUMERO, effectifs })
  })

  it('renvoie les 11 effectifs du jour, même vides', async () => {
    await envoyer({ numero: NUMERO, choix: choixPour(7) }, base)
    await envoyer({ numero: NUMERO, choix: choixPour(7) }, base)
    await envoyer({ numero: NUMERO, choix: choixPour(10) }, base)
    const reponse = await lire(base)
    expect(reponse.status).toBe(200)
    expect(reponse.headers.get('Cache-Control')).toBe('no-store')
    expect(await reponse.json()).toEqual({ numero: NUMERO, effectifs: [0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 1] })
  })

  it("ne garde rien d'autre que des totaux : par jour et par score, puis par paire de Gestes", async () => {
    await envoyer({ numero: NUMERO, choix: choixPour(4), pseudo: 'Camille' }, base, {
      'Content-Type': 'application/json',
      'CF-Connecting-IP': '203.0.113.7',
    })
    expect(base.sqlite.prepare('SELECT * FROM effectifs').all()).toEqual([{ jour: JOUR, score: 4, joueurs: 1 }])
    // Ni jour, ni heure, ni identifiant dans les comptes des paires : seulement la paire et deux nombres.
    const lignes = base.sqlite.prepare('SELECT * FROM reponses ORDER BY paire').all()
    expect(lignes).toHaveLength(10)
    for (const ligne of lignes) expect(Object.keys(ligne as object).sort()).toEqual(['fausses', 'paire', 'reponses'])
  })

  it("ne compte que le Duel du jour d'aujourd'hui, heure de Paris", async () => {
    // Hier, ou demain : refusé.
    expect((await envoyer({ numero: NUMERO - 1, choix: choixPour(5) }, base)).status).toBe(409)
    expect((await envoyer({ numero: NUMERO + 1, choix: choixPour(5) }, base)).status).toBe(409)
    expect(base.sqlite.prepare('SELECT * FROM effectifs').all()).toEqual([])
  })

  describe("un Duel du jour fini après minuit (issue 223)", () => {
    const envoyerLe = (instant: string, numero = NUMERO) =>
      traiterRequete(
        new Request(URL_API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ numero, choix: choixPour(5) }),
        }),
        { BASE: base },
        new Date(instant),
      )

    it("jusqu'à 1 h, heure de Paris : compte dans le Rang de la veille, pas dans celui du nouveau jour", async () => {
      // 0 h 30 à Paris, le 23 : le Duel n° 9 est celui d'hier.
      const reponse = await envoyerLe('2026-11-22T23:30:00Z')
      expect(reponse.status).toBe(200)
      expect(await reponse.json()).toMatchObject({ numero: NUMERO, effectifs: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0] })
      expect(base.sqlite.prepare('SELECT * FROM effectifs').all()).toEqual([{ jour: JOUR, score: 5, joueurs: 1 }])
      const nouveauJour = await (await lire(base, new Date('2026-11-22T23:31:00Z'))).json()
      expect(nouveauJour).toEqual({ numero: NUMERO + 1, effectifs: Array(11).fill(0) })
    })

    it("à partir de 1 h, ou pour l'avant-veille : refusé", async () => {
      expect((await envoyerLe('2026-11-23T00:00:00Z')).status).toBe(409)
      expect((await envoyerLe('2026-11-22T23:30:00Z', NUMERO - 1)).status).toBe(409)
      expect(base.sqlite.prepare('SELECT * FROM effectifs').all()).toEqual([])
    })
  })

  it('refuse des choix qui ne correspondent pas aux Duels du jour', async () => {
    const choix = choixPour(10)
    choix[3] = 'steak-de-boeuf-qui-n-existe-pas'
    expect((await envoyer({ numero: NUMERO, choix }, base)).status).toBe(422)
    expect((await envoyer({ numero: NUMERO, choix: choix.slice(0, 9) }, base)).status).toBe(400)
    expect(base.sqlite.prepare('SELECT * FROM effectifs').all()).toEqual([])
  })

  it.each([
    ["du texte qui n'est pas du JSON", 'bonjour'],
    ["un numéro qui n'est pas un nombre", { numero: '9', choix: choixPour(5) }],
    ['des choix qui ne sont pas du texte', { numero: 9, choix: Array(10).fill(1) }],
    ['un envoi trop long', { numero: 9, choix: choixPour(5), bourrage: 'x'.repeat(5000) }],
  ])('refuse %s', async (_, corps) => {
    expect((await envoyer(corps, base)).status).toBe(400)
  })

  it("n'accepte que du JSON (un autre site ne peut pas envoyer de score à la place d'un joueur)", async () => {
    const reponse = await envoyer(JSON.stringify({ numero: NUMERO, choix: choixPour(5) }), base, { 'Content-Type': 'text/plain' })
    expect(reponse.status).toBe(415)
  })

  it('compte les réponses de chaque paire, sans ordre, et renvoie les comptes à jour', async () => {
    const cles = DUELS.map(cleDuDuel)
    // Deux joueurs : le premier trouve les 7 premières réponses, le second les 3 premières.
    await envoyer({ numero: NUMERO, choix: choixPour(7) }, base)
    const reponse = await envoyer({ numero: NUMERO, choix: choixPour(3) }, base)
    const { paires } = (await reponse.json()) as { paires: Record<string, { reponses: number; fausses: number }> }
    expect(Object.keys(paires).sort()).toEqual([...cles].sort())
    expect(paires[cles[0]]).toEqual({ reponses: 2, fausses: 0 })
    expect(paires[cles[5]]).toEqual({ reponses: 2, fausses: 1 })
    expect(paires[cles[9]]).toEqual({ reponses: 2, fausses: 2 })
    // La clé est la même quel que soit l'ordre des deux Gestes à l'écran.
    expect(cles[0]).toBe(cleDePaire(DUELS[0].b.id, DUELS[0].a.id))
  })

  it("ajoute d'un coup les réponses d'une salle (une Séance) aux comptes de la paire", async () => {
    const cle = cleDuDuel(DUELS[0])
    await envoyer({ numero: NUMERO, choix: choixPour(7) }, base)
    await compterUneSalle(base, { cle, reponses: 24, fausses: 13 })
    await compterUneSalle(base, { cle: 'paire|nouvelle', reponses: 3, fausses: 0 })
    expect(await lireComptes(base, [cle, 'paire|nouvelle'])).toEqual({
      [cle]: { reponses: 25, fausses: 13 },
      'paire|nouvelle': { reponses: 3, fausses: 0 },
    })
  })

  it('lit les comptes des paires demandées, sans rien compter', async () => {
    await envoyer({ numero: NUMERO, choix: choixPour(7) }, base)
    const [premiere, deuxieme] = DUELS.map(cleDuDuel)
    const reponse = await lireTaux([premiere, deuxieme, 'paire|jamais-jouee'], base)
    expect(reponse.status).toBe(200)
    expect(reponse.headers.get('Cache-Control')).toBe('no-store')
    expect(await reponse.json()).toEqual({
      paires: { [premiere]: { reponses: 1, fausses: 0 }, [deuxieme]: { reponses: 1, fausses: 0 } },
    })
    // Lire n'a rien ajouté.
    const relu = (await (await lireTaux([premiere], base)).json()) as { paires: Record<string, unknown> }
    expect(relu.paires[premiere]).toEqual({ reponses: 1, fausses: 0 })
  })

  it.each([
    ['aucune paire', []],
    ['plus de 10 paires', Array.from({ length: 11 }, (_, i) => `a${i}|b${i}`)],
    ['une paire mal formée', ["avion|steak'; DROP TABLE reponses; --"]],
  ])("refuse une lecture du Taux d'erreur avec %s", async (_, cles) => {
    expect((await lireTaux(cles, base)).status).toBe(400)
  })

  describe("la fin d'une Partie libre (issue 122, étape 2)", () => {
    // Une vraie Partie libre, tirée comme dans le jeu, avec un Duel thématique.
    const LIBRE = genererPartie({
      gestes: GESTES_CALCULES,
      thematiques: DUELS_THEMATIQUES,
      probabiliteThematique: 1,
      hasard: hasardReproductible(7),
    })
    const codes = LIBRE.map((d) => `${d.a.id}>${d.b.id}`)
    /** Les 10 choix d'un joueur qui trouve les `bonnes` premières réponses, puis se trompe. */
    const choixLibres = (bonnes: number) =>
      LIBRE.map((d, i) => (i < bonnes ? plusEmetteur(d).id : moinsEmetteur(d).id))
    const envoyerLibre = (corps: unknown, entetes: Record<string, string> = { 'Content-Type': 'application/json' }) =>
      traiterRequete(
        new Request(URL_TAUX, { method: 'POST', headers: entetes, body: typeof corps === 'string' ? corps : JSON.stringify(corps) }),
        { BASE: base },
        MAINTENANT,
      )
    const geste = (filtre: (g: (typeof GESTES_CALCULES)[number]) => boolean) => {
      const trouve = GESTES_CALCULES.find(filtre)
      if (!trouve) throw new Error('aucun Geste pour ce test')
      return trouve
    }

    it('compte les 10 réponses, sans toucher au Rang du jour, et renvoie les comptes à jour', async () => {
      const reponse = await envoyerLibre({ duels: codes, choix: choixLibres(6) })
      expect(reponse.status).toBe(200)
      const { paires } = (await reponse.json()) as { paires: Record<string, { reponses: number; fausses: number }> }
      expect(Object.keys(paires)).toHaveLength(10)
      expect(paires[cleDuDuel(LIBRE[0])]).toEqual({ reponses: 1, fausses: 0 })
      expect(paires[cleDuDuel(LIBRE[9])]).toEqual({ reponses: 1, fausses: 1 })
      expect(base.sqlite.prepare('SELECT * FROM effectifs').all()).toEqual([])
      // Rejouer compte à nouveau : on compte des réponses, pas des joueurs.
      await envoyerLibre({ duels: codes, choix: choixLibres(6) })
      expect(base.sqlite.prepare('SELECT reponses FROM reponses WHERE paire = ?').get(cleDuDuel(LIBRE[0]))).toEqual({ reponses: 2 })
    })

    it('accepte le Duel thématique de la Partie, même avec un Geste réservé', async () => {
      expect(LIBRE.some((d) => d.thematique)).toBe(true)
      expect((await envoyerLibre({ duels: codes, choix: choixLibres(10) })).status).toBe(200)
    })

    it.each([
      ['un Geste inconnu', (c: string[]) => c.with(2, 'geste-inconnu>avion-paris-new-york')],
      ['la même paire deux fois', (c: string[]) => c.with(3, c[4])],
      ["la même paire deux fois, dans l'autre sens", (c: string[]) => c.with(3, c[4].split('>').reverse().join('>'))],
      ['un Duel mal écrit', (c: string[]) => c.with(5, 'avion>steak>bus')],
    ])('refuse %s', async (_, modifier) => {
      expect((await envoyerLibre({ duels: modifier(codes), choix: choixLibres(5) })).status).toBe(422)
      expect(base.sqlite.prepare('SELECT * FROM reponses').all()).toEqual([])
    })

    it('refuse une paire que le jeu ne peut pas proposer', async () => {
      const reserve = geste((g) => Boolean(g.seulementEnDuelThematique))
      const repas = geste((g) => g.nature === 'repas')
      const aliment = geste((g) => g.nature === 'aliment')
      const injouables = [
        `${reserve.id}>${LIBRE[0].a.id === reserve.id ? LIBRE[0].b.id : LIBRE[0].a.id}`, // un Geste réservé, hors de son Duel thématique
        `${repas.id}>${aliment.id}`, // une Combinaison interdite
        `${LIBRE[0].a.id}>${LIBRE[0].a.id}`, // un Geste face à lui-même (Rapport 1, sous le plancher)
      ]
      for (const injouable of injouables) {
        const duels = codes.with(0, injouable)
        const choix = choixLibres(5).with(0, injouable.split('>')[0])
        expect((await envoyerLibre({ duels, choix })).status, injouable).toBe(422)
      }
    })

    it("accepte un envoi plus court, comme la fin d'une Survie (issue 169), mais pas plus de 10 Duels", async () => {
      const reponse = await envoyerLibre({ duels: codes.slice(0, 3), choix: choixLibres(2).slice(0, 3) })
      expect(reponse.status).toBe(200)
      const { paires } = (await reponse.json()) as { paires: Record<string, { reponses: number; fausses: number }> }
      expect(Object.keys(paires)).toHaveLength(3)
      expect(paires[cleDuDuel(LIBRE[2])]).toEqual({ reponses: 1, fausses: 1 })
      expect((await envoyerLibre({ duels: [], choix: [] })).status).toBe(422)
      expect((await envoyerLibre({ duels: [...codes, codes[0]], choix: [...choixLibres(5), choixLibres(5)[0]] })).status).toBe(422)
    })

    it("refuse un choix qui n'est aucun des deux Gestes, et autre chose que du JSON", async () => {
      expect((await envoyerLibre({ duels: codes, choix: choixLibres(5).with(1, 'geste-inconnu') })).status).toBe(422)
      expect((await envoyerLibre({ duels: codes, choix: choixLibres(5).slice(0, 9) })).status).toBe(422)
      const texte = JSON.stringify({ duels: codes, choix: choixLibres(5) })
      expect((await envoyerLibre(texte, { 'Content-Type': 'text/plain' })).status).toBe(415)
    })
  })

  it('répond 404 aux autres adresses et 405 aux autres méthodes', async () => {
    expect((await traiterRequete(new Request('https://duelcarbone.fr/api/autre'), { BASE: base }, MAINTENANT)).status).toBe(404)
    const supprimer = new Request(URL_API, { method: 'DELETE' })
    expect((await traiterRequete(supprimer, { BASE: base }, MAINTENANT)).status).toBe(405)
  })

  it("répond 503 si la base ne répond pas (quota du jour épuisé, panne) : le jeu n'affiche alors rien", async () => {
    const enPanne: BaseD1 = {
      prepare: () => {
        throw new Error('D1_ERROR: quota journalier atteint')
      },
      batch: async () => {
        throw new Error('D1_ERROR')
      },
    }
    const erreurs: unknown[] = []
    const original = console.error
    console.error = (...args: unknown[]) => erreurs.push(args)
    try {
      expect((await lire(enPanne)).status).toBe(503)
      expect((await envoyer({ numero: NUMERO, choix: choixPour(5) }, enPanne)).status).toBe(503)
    } finally {
      console.error = original
    }
    expect(erreurs).toHaveLength(2)
  })

  it('fonctionne aussi sans base déclarée (un aperçu mal réglé) : 503, sans planter', async () => {
    expect((await traiterRequete(new Request(URL_API), {}, MAINTENANT)).status).toBe(503)
  })
})
