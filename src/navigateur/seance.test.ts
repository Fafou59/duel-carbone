import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MessageDuServeur } from '../domaine/seance-messages.ts'
import { ADRESSE_DES_SEANCES, DELAI_DU_PONG_MS, PING_MS, serveurDesSeances, type EtatDeConnexion, type Outils } from './seance.ts'

const reponse = (corps: unknown, statut = 200) => Promise.resolve(new Response(JSON.stringify(corps), { status: statut }))

/** Une fausse WebSocket : le test l'ouvre, lui fait recevoir des messages et la ferme. */
class FausseWebSocket {
  readyState = 0
  envoyes: string[] = []
  onopen: (() => void) | null = null
  onmessage: ((e: { data: unknown }) => void) | null = null
  onclose: ((e: { code: number }) => void) | null = null
  readonly adresse: string
  constructor(adresse: string) {
    this.adresse = adresse
  }
  send(texte: string) {
    this.envoyes.push(texte)
  }
  close() {
    this.readyState = 3
  }
  ouvrir() {
    this.readyState = 1
    this.onopen?.()
  }
  recevoir(message: unknown) {
    this.onmessage?.({ data: typeof message === 'string' ? message : JSON.stringify(message) })
  }
  couper(code: number) {
    this.readyState = 3
    this.onclose?.({ code })
  }
}

/** Des outils de test : les WebSockets ouvertes, et les attentes à déclencher à la main. */
function outilsDeTest() {
  const sockets: FausseWebSocket[] = []
  const attentes: { fonction: () => void; ms: number }[] = []
  const outils: Partial<Outils> = {
    ouvrir: (adresse) => {
      const ws = new FausseWebSocket(adresse)
      sockets.push(ws)
      return ws as unknown as WebSocket
    },
    adresseDuSite: () => 'https://duelcarbone.fr',
    attendre: (fonction, ms) => {
      const attente = { fonction, ms }
      attentes.push(attente)
      return () => attentes.splice(attentes.indexOf(attente), 1)
    },
    repeter: () => () => {},
  }
  return { outils, sockets, attentes }
}

const BONJOUR = { type: 'bonjour', role: 'animateur', jeton: 'abcdefghijklmnopqrstuvwxyz' } as const

describe('les Séances, vues du navigateur', () => {
  it("créent une Séance et rendent son code et le jeton de l'Animateur", async () => {
    const faireFetch = vi.fn((_adresse: string, _init?: RequestInit) => reponse({ code: 'K7RM4P', jetonAnimateur: 'secret' }, 201))
    const serveur = serveurDesSeances({ faireFetch: faireFetch as unknown as typeof fetch })
    expect(await serveur.creer({ duels: ['a>b'] })).toEqual({ code: 'K7RM4P', jetonAnimateur: 'secret' })
    const [adresse, init] = faireFetch.mock.calls[0]
    expect(adresse).toBe(ADRESSE_DES_SEANCES)
    expect(init).toMatchObject({ method: 'POST', headers: { 'Content-Type': 'application/json' } })
    expect(JSON.parse(init?.body as string)).toEqual({ duels: ['a>b'] })
  })

  it('rendent null, sans erreur, quand le serveur refuse ou ne répond pas', async () => {
    const refus = serveurDesSeances({ faireFetch: () => reponse({ erreur: 'Séances indisponibles' }, 503) })
    expect(await refus.creer({ duels: [] })).toBeNull()
    expect(await refus.lire('K7RM4P')).toBeNull()
    const horsLigne = serveurDesSeances({ faireFetch: () => Promise.reject(new TypeError('Failed to fetch')) })
    expect(await horsLigne.creer({ duels: [] })).toBeNull()
    const abime = serveurDesSeances({ faireFetch: () => reponse({ code: 'pas un code', jetonAnimateur: 'x' }, 201) })
    expect(await abime.creer({ duels: [] })).toBeNull()
  })

  it('disent si une Séance existe', async () => {
    const serveur = serveurDesSeances({ faireFetch: () => reponse({ code: 'K7RM4P', avecClassement: false, ouverte: true }) })
    expect(await serveur.lire('K7RM4P')).toEqual({ code: 'K7RM4P', avecClassement: false, ouverte: true })
    expect(await serveurDesSeances({ faireFetch: () => reponse({ erreur: 'Séance inconnue' }, 404) }).lire('K7RM4P')).toBe('inconnue')
    expect(await serveur.lire('K7RM40')).toBe('inconnue')
  })
})

describe('la connexion à une Séance', () => {
  function brancher() {
    const { outils, sockets, attentes } = outilsDeTest()
    const messages: MessageDuServeur[] = []
    const etats: EtatDeConnexion[] = []
    const connexion = serveurDesSeances(outils).connecter({
      code: 'K7RM4P',
      bonjour: BONJOUR,
      surMessage: (m) => messages.push(m),
      surEtat: (e) => etats.push(e),
    })
    return { connexion, sockets, attentes, messages, etats }
  }

  it("se présente avec son jeton à l'ouverture, et transmet les messages du serveur", () => {
    const { sockets, messages, etats } = brancher()
    expect(sockets[0].adresse).toBe('wss://duelcarbone.fr/api/seance/K7RM4P/connexion')
    sockets[0].ouvrir()
    expect(sockets[0].envoyes).toEqual([JSON.stringify(BONJOUR)])
    sockets[0].recevoir({ type: 'refus', raison: 'message' })
    sockets[0].recevoir('pong')
    sockets[0].recevoir('{illisible')
    expect(messages).toEqual([{ type: 'refus', raison: 'message' }])
    expect(etats).toEqual(['connexion', 'connecte'])
  })

  it("se rétablit d'elle-même après une coupure, et se représente", () => {
    const { sockets, attentes, etats } = brancher()
    sockets[0].ouvrir()
    sockets[0].couper(1006)
    expect(etats.at(-1)).toBe('reconnexion')
    expect(attentes.map((a) => a.ms)).toEqual([500])
    attentes.shift()?.fonction()
    // Le second essai échoue aussi : on attend un peu plus longtemps.
    sockets[1].couper(1006)
    expect(attentes.map((a) => a.ms)).toEqual([1000])
    attentes.shift()?.fonction()
    sockets[2].ouvrir()
    expect(sockets[2].envoyes).toEqual([JSON.stringify(BONJOUR)])
    expect(etats.at(-1)).toBe('connecte')
  })

  it("s'arrête pour de bon quand le serveur ferme la Séance, refuse le jeton ou retire le Participant", () => {
    for (const fin of [
      (ws: FausseWebSocket) => ws.couper(1000),
      (ws: FausseWebSocket) => ws.couper(4003),
      (ws: FausseWebSocket) => ws.recevoir({ type: 'refus', raison: 'jeton' }),
      (ws: FausseWebSocket) => ws.recevoir({ type: 'retire' }),
    ]) {
      const { sockets, attentes, etats } = brancher()
      sockets[0].ouvrir()
      fin(sockets[0])
      sockets[0].couper(1000)
      expect(etats.at(-1)).toBe('arretee')
      expect(attentes).toEqual([])
    }
  })

  it("n'envoie une commande que si la connexion est ouverte", () => {
    const { connexion, sockets } = brancher()
    const avancer = { type: 'avancer', depuis: { phase: 'attente' }, conseil: null } as const
    expect(connexion.envoyer(avancer)).toBe(false)
    sockets[0].ouvrir()
    expect(connexion.envoyer(avancer)).toBe(true)
    expect(sockets[0].envoyes.at(-1)).toBe(JSON.stringify(avancer))
  })

  it("se ferme sans chercher à revenir quand on quitte l'écran", () => {
    const { connexion, sockets, attentes, etats } = brancher()
    sockets[0].ouvrir()
    connexion.fermer()
    sockets[0].couper(1000)
    expect(etats.at(-1)).toBe('arretee')
    expect(attentes).toEqual([])
  })
})

describe('une liaison morte sans le dire (issue 224)', () => {
  // De vraies minuteries, avancées par le test : c'est leur enchaînement que l'on vérifie.
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  const PREMIERE_ATTENTE_MS = 500
  const AVANCER = { type: 'avancer', depuis: { phase: 'duel', index: 0 }, conseil: null } as const
  const VUE = { type: 'etat', vue: {} }

  function brancher() {
    const { outils, sockets } = outilsDeTest()
    const messages: MessageDuServeur[] = []
    const etats: EtatDeConnexion[] = []
    const connexion = serveurDesSeances({ ouvrir: outils.ouvrir, adresseDuSite: outils.adresseDuSite }).connecter({
      code: 'K7RM4P',
      bonjour: BONJOUR,
      surMessage: (m) => messages.push(m),
      surEtat: (e) => etats.push(e),
    })
    /** La connexion n° i s'ouvre, et le serveur répond au « bonjour » par l'état de la Séance. */
    const ouvrir = (i: number) => {
      sockets[i].ouvrir()
      sockets[i].recevoir(VUE)
    }
    return { connexion, sockets, messages, etats, ouvrir }
  }

  it('se coupe et se rouvre quand un « ping » reste sans « pong »', () => {
    const { sockets, etats, ouvrir } = brancher()
    ouvrir(0)
    vi.advanceTimersByTime(PING_MS)
    expect(sockets[0].envoyes.at(-1)).toBe('ping')
    vi.advanceTimersByTime(DELAI_DU_PONG_MS - 1)
    expect(etats.at(-1)).toBe('connecte')
    vi.advanceTimersByTime(1)
    // On n'attend pas que le navigateur confirme la fermeture : sur une liaison morte, il peut y mettre longtemps.
    expect(sockets[0].readyState).toBe(3)
    expect(etats.at(-1)).toBe('reconnexion')
    vi.advanceTimersByTime(PREMIERE_ATTENTE_MS)
    ouvrir(1)
    expect(sockets[1].envoyes).toEqual([JSON.stringify(BONJOUR)])
    expect(etats.at(-1)).toBe('connecte')
  })

  it('reste ouverte tant que les « pong » arrivent', () => {
    const { sockets, etats, ouvrir } = brancher()
    ouvrir(0)
    for (let i = 0; i < 10; i++) {
      vi.advanceTimersByTime(PING_MS)
      sockets[0].recevoir('pong')
    }
    expect(sockets).toHaveLength(1)
    expect(etats).toEqual(['connexion', 'connecte'])
  })

  it('se rouvre aussi quand une commande reste sans réponse, sans attendre le prochain « ping »', () => {
    const { connexion, sockets, etats, ouvrir } = brancher()
    ouvrir(0)
    connexion.envoyer(AVANCER)
    vi.advanceTimersByTime(DELAI_DU_PONG_MS)
    expect(etats.at(-1)).toBe('reconnexion')
    vi.advanceTimersByTime(PREMIERE_ATTENTE_MS)
    ouvrir(1)
    // Une commande à laquelle le serveur répond ne coupe rien.
    connexion.envoyer(AVANCER)
    sockets[1].recevoir(VUE)
    vi.advanceTimersByTime(DELAI_DU_PONG_MS)
    expect(sockets).toHaveLength(2)
    expect(etats.at(-1)).toBe('connecte')
  })

  it("n'écoute plus l'ancienne liaison, dont la fermeture tardive ne gêne pas la nouvelle", () => {
    const { sockets, etats, messages, ouvrir } = brancher()
    ouvrir(0)
    vi.advanceTimersByTime(PING_MS + DELAI_DU_PONG_MS + PREMIERE_ATTENTE_MS)
    ouvrir(1)
    sockets[0].recevoir({ type: 'retire' })
    sockets[0].couper(1006)
    expect(messages).toEqual([VUE, VUE])
    expect(etats.at(-1)).toBe('connecte')
    // La nouvelle liaison continue d'envoyer ses « ping ».
    vi.advanceTimersByTime(PING_MS)
    expect(sockets[1].envoyes.at(-1)).toBe('ping')
    expect(sockets).toHaveLength(2)
  })

  it("espace ses essais quand la liaison s'ouvre mais que rien n'en revient jamais", () => {
    const { sockets } = brancher()
    const ouvertures: number[] = []
    // Dix minutes d'un réseau qui accepte la connexion, puis avale tout.
    for (let secondes = 0; secondes < 600; secondes++) {
      const derniere = sockets[sockets.length - 1]
      if (derniere.readyState === 0) {
        derniere.ouvrir()
        ouvertures.push(secondes)
      }
      vi.advanceTimersByTime(1000)
    }
    const ecarts = ouvertures.slice(1).map((s, i) => s - ouvertures[i])
    expect(ecarts.at(-1)).toBeGreaterThanOrEqual(25)
  })

  it("ne se rouvre qu'une fois au réveil d'un téléphone resté longtemps en veille", () => {
    const { sockets, etats, ouvrir } = brancher()
    ouvrir(0)
    vi.advanceTimersByTime(PING_MS)
    // La veille : le téléphone fige tout, puis les minuteries échues partent d'un coup, avant le « pong » en retard.
    vi.advanceTimersByTime(DELAI_DU_PONG_MS)
    sockets[0].recevoir('pong')
    vi.advanceTimersByTime(PREMIERE_ATTENTE_MS)
    ouvrir(1)
    for (let i = 0; i < 10; i++) {
      vi.advanceTimersByTime(PING_MS)
      sockets[1].recevoir('pong')
    }
    expect(sockets).toHaveLength(2)
    expect(etats.filter((e) => e === 'reconnexion').length).toBeLessThanOrEqual(2)
  })

  it("n'attend plus rien une fois l'écran quitté", () => {
    const { connexion, sockets, etats, ouvrir } = brancher()
    ouvrir(0)
    connexion.envoyer(AVANCER)
    connexion.fermer()
    vi.advanceTimersByTime(PING_MS * 10)
    expect(sockets).toHaveLength(1)
    expect(etats.at(-1)).toBe('arretee')
    expect(vi.getTimerCount()).toBe(0)
  })
})
