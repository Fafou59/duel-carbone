/**
 * Ce que le jeu envoie à GoatCounter, joué « pour de vrai » : la page de test se fait passer
 * pour l'adresse publique du jeu, et un faux GoatCounter note chaque événement reçu.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { GESTES_CALCULES } from '../donnees/index.ts'
import { moinsEmetteur, plusEmetteur } from '../domaine/duel.ts'
import { cleDePaire, genererPartie } from '../domaine/generateur.ts'
import { hasardReproductible } from '../domaine/hasard.ts'
import { decalerJour } from '../domaine/jour.ts'
import App from '../App.tsx'
import { EcranPartie } from '../ecrans/EcranPartie.tsx'
import { CLE_MEMOIRE, creerMemoire, type Stockage } from './memoire.ts'
import { retenirProvenance } from './mesure.ts'
import { partager, partagerLeLien } from './partager.ts'
import { contenant } from '../test/texte.ts'

// Le navigateur simulé par Vitest (jsdom), qui permet de changer l'adresse de la page.
declare const jsdom: { reconfigure(options: { url: string }): void }

const DUELS = genererPartie({ gestes: GESTES_CALCULES, hasard: hasardReproductible(3) })
const minutes = (n: number) => n * 60_000

/** Joue un Duel comme un joueur : clique sur une carte, puis sur le bouton de suite. */
const jouerDuel = (index: number) => {
  fireEvent.click(screen.getByRole('button', { name: contenant(plusEmetteur(DUELS[index]).titre) }))
  fireEvent.click(screen.getByRole('button', { name: index === 9 ? 'Voir mon score' : 'Duel suivant →' }))
}
const jouerDuels = (de: number, a: number) => {
  for (let i = de; i < a; i++) jouerDuel(i)
}

/** Un faux localStorage, pour partir d'une série déjà commencée. */
function stockage(): Stockage {
  const donnees = new Map<string, string>()
  return { getItem: (cle) => donnees.get(cle) ?? null, setItem: (cle, valeur) => void donnees.set(cle, valeur) }
}

const count = vi.fn()
/** Les événements reçus par GoatCounter, dans l'ordre. */
const recus = () => count.mock.calls.map(([vars]) => vars.path)

beforeAll(() => jsdom.reconfigure({ url: 'https://duelcarbone.fr/' }))
afterAll(() => jsdom.reconfigure({ url: 'http://localhost:3000/' }))
beforeEach(() => {
  count.mockClear()
  window.goatcounter = { count }
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(0)
})
afterEach(() => {
  retenirProvenance('https://duelcarbone.fr/')
  delete window.goatcounter
  vi.useRealTimers()
})

describe("La mesure d'audience d'une Partie", () => {
  it("compte une Partie libre lancée dès l'affichage du premier Duel", () => {
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    expect(recus()).toEqual(['partie_lancee/libre'])
  })

  it("compte la Partie terminée dès la dixième réponse, puis sa durée en tranche à l'écran de fin (issue 223)", () => {
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    jouerDuels(0, 9)
    fireEvent.click(screen.getByRole('button', { name: contenant(plusEmetteur(DUELS[9]).titre) }))
    expect(recus()).toEqual(['partie_lancee/libre', 'partie_terminee/libre'])
    vi.setSystemTime(minutes(3))
    fireEvent.click(screen.getByRole('button', { name: 'Voir mon score' }))
    expect(recus()).toEqual(['partie_lancee/libre', 'partie_terminee/libre', 'duree_partie/libre/3m00-3m30'])
  })

  it("envoie aussi la provenance de l'arrivée avec chaque Partie terminée (issue 215)", () => {
    retenirProvenance('https://duelcarbone.fr/?ref=qr-code-pc')
    render(<EcranPartie duels={DUELS} onRejouer={() => {}} />)
    jouerDuels(0, 10)
    expect(recus()).toEqual([
      'partie_lancee/libre',
      'partie_terminee/libre',
      'ref/qr-code-pc/partie_terminee/libre',
      'duree_partie/libre/0m00-0m30',
    ])
  })

  it("envoie la provenance avec une Partie du jour reprise, qui n'envoie que sa fin", () => {
    retenirProvenance('https://duelcarbone.fr/?ref=notification')
    const dejaDonnees = DUELS.slice(0, 4).map((duel) => moinsEmetteur(duel).id)
    render(<EcranPartie mode="jour" serie={5} duels={DUELS} reponsesInitiales={dejaDonnees} onRejouer={() => {}} />)
    jouerDuels(4, 10)
    expect(recus()).toEqual(['partie_terminee/jour', 'ref/notification/partie_terminee/jour'])
  })

  it('distingue la Partie du jour de la Partie libre', () => {
    render(<EcranPartie mode="jour" duels={DUELS} onRejouer={() => {}} />)
    vi.setSystemTime(minutes(12))
    jouerDuels(0, 10)
    expect(recus()).toEqual(['partie_lancee/jour', 'serie/1', 'partie_terminee/jour', 'duree_partie/jour/10m00-et-plus'])
  })

  it('compte la série en cours au lancement du Duel du jour', () => {
    render(<EcranPartie mode="jour" serie={5} duels={DUELS} onRejouer={() => {}} />)
    jouerDuels(0, 10)
    expect(recus()).toEqual(['partie_lancee/jour', 'serie/5', 'partie_terminee/jour', 'duree_partie/jour/0m00-0m30'])
  })

  it('compte les jours que des Jokers viennent de protéger, une seule fois, avec le lancement', () => {
    render(<EcranPartie mode="jour" serie={9} jokersUtilises={2} duels={DUELS} onRejouer={() => {}} />)
    jouerDuels(0, 10)
    expect(recus()).toEqual([
      'partie_lancee/jour',
      'serie/9',
      'joker/utilise/2',
      'partie_terminee/jour',
      'duree_partie/jour/0m00-0m30',
    ])
  })

  it('ne compte pas de série pour une Partie libre', () => {
    render(<EcranPartie mode="libre" serie={5} duels={DUELS} onRejouer={() => {}} />)
    expect(recus()).toEqual(['partie_lancee/libre'])
  })

  it("ne relance pas une Partie du jour reprise, et n'envoie pas sa durée (incomplète)", () => {
    const dejaDonnees = DUELS.slice(0, 4).map((duel) => moinsEmetteur(duel).id)
    render(<EcranPartie mode="jour" serie={5} duels={DUELS} reponsesInitiales={dejaDonnees} onRejouer={() => {}} />)
    jouerDuels(4, 10)
    expect(recus()).toEqual(['partie_terminee/jour'])
  })

  it("ne recompte pas le lancement d'une Partie rouverte avant sa première réponse (issue 223)", () => {
    render(<EcranPartie mode="jour" serie={5} duels={DUELS} reprise onRejouer={() => {}} />)
    expect(recus()).toEqual([])
  })

  it("n'envoie rien quand on revoit une Partie du jour déjà terminée", () => {
    const toutes = DUELS.map((duel) => plusEmetteur(duel).id)
    render(<EcranPartie mode="jour" serie={5} duels={DUELS} reponsesInitiales={toutes} onRejouer={() => {}} />)
    expect(screen.getByRole('heading', { name: /Partie terminée|Duel du jour/ })).toBeInTheDocument()
    expect(recus()).toEqual([])
  })

  it("compte « Rejouer » depuis l'écran de fin, puis relance la Partie", () => {
    const onRejouer = vi.fn()
    render(<EcranPartie duels={DUELS} onRejouer={onRejouer} />)
    jouerDuels(0, 10)
    count.mockClear()
    fireEvent.click(screen.getByRole('button', { name: 'Rejouer' }))
    expect(recus()).toEqual(['rejouer/libre'])
    expect(onRejouer).toHaveBeenCalledOnce()
  })
})

describe("La mesure d'audience depuis l'accueil", () => {
  // L'accueil attend le calendrier (chargé à part) : on garde la vraie horloge pour l'attendre.
  beforeEach(() => vi.useRealTimers())

  it("compte une Partie libre lancée depuis l'accueil", () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    expect(recus()).toEqual(['partie_lancee/libre'])
  })

  it("compte une Partie libre jouée depuis l'accueil jusqu'à l'écran de fin, avec sa durée (issue 196)", async () => {
    // Comme en production : le calendrier est arrivé (la fin propose le Duel du jour), et le serveur rend les Taux
    // d'erreur au lancement, puis à la fin, quand les réponses de la Partie libre lui sont envoyées (PR 125).
    const comptes = (cles: string[]) => Object.fromEntries(cles.map((cle) => [cle, { reponses: 100, fausses: 30 }]))
    const serveur = {
      envoyer: vi.fn(async () => null),
      lire: vi.fn(async () => null),
      lireTaux: vi.fn(async (cles: string[]) => comptes(cles)),
      envoyerReponses: vi.fn(async (duels: string[]) =>
        comptes(duels.map((code) => cleDePaire(...(code.split('>') as [string, string])))),
      ),
    }
    render(<App aujourdhui="2026-11-20" serveur={serveur} />)
    await waitFor(() => expect(screen.getByRole('button', { name: /Duel du jour n° 7/ })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: "S'entraîner" }))
    await waitFor(() => expect(serveur.lireTaux).toHaveBeenCalled())
    for (let i = 0; i < 10; i++) {
      // Un Duel thématique s'ouvre sur son annonce : on la ferme, comme un joueur.
      const auDuel = screen.queryByRole('button', { name: 'Au Duel !' })
      if (auDuel) fireEvent.click(auDuel)
      fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
      fireEvent.click(screen.getByRole('button', { name: i === 9 ? 'Voir mon score' : 'Duel suivant →' }))
    }
    expect(await screen.findByRole('button', { name: 'Rejouer' })).toBeInTheDocument()
    await waitFor(() => expect(serveur.envoyerReponses).toHaveBeenCalledOnce())
    expect(recus()).toEqual(['partie_lancee/libre', 'partie_terminee/libre', 'duree_partie/libre/0m00-0m30'])
  })

  /** Lance le Duel du jour depuis l'accueil, une fois le calendrier arrivé. */
  const lancerLeDuelDuJour = async () => {
    const bouton = await screen.findByRole('button', { name: /Duel du jour n° 7/ })
    await waitFor(() => expect(bouton).toBeEnabled())
    fireEvent.click(bouton)
  }

  it("compte une Partie du jour lancée depuis l'accueil, et le premier jour de la série", async () => {
    render(<App aujourdhui="2026-11-20" />)
    await lancerLeDuelDuJour()
    expect(recus()).toEqual(['partie_lancee/jour', 'serie/1'])
  })

  it("compte la série en y ajoutant le Duel du jour qu'on lance", async () => {
    const memoire = creerMemoire(stockage())
    memoire.terminerPartieDuJour('2026-11-18', 6)
    memoire.terminerPartieDuJour('2026-11-19', 7)
    render(<App memoire={memoire} aujourdhui="2026-11-20" />)
    await lancerLeDuelDuJour()
    expect(recus()).toEqual(['partie_lancee/jour', 'serie/3'])
  })

  it('repart de 1 après un jour manqué', async () => {
    const memoire = creerMemoire(stockage())
    memoire.terminerPartieDuJour('2026-11-17', 6)
    memoire.terminerPartieDuJour('2026-11-18', 7)
    render(<App memoire={memoire} aujourdhui="2026-11-20" />)
    await lancerLeDuelDuJour()
    expect(recus()).toEqual(['partie_lancee/jour', 'serie/1'])
  })

  it("compte le Joker qui a protégé la veille : la série continue, et le retour n'est pas un « joué hier »", async () => {
    const memoire = creerMemoire(stockage())
    // 7 jours joués (un Joker gagné au 7e), le 19 manqué : le 20, le Joker protège le 19.
    for (const jour of ['2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15', '2026-11-16', '2026-11-17', '2026-11-18'])
      memoire.terminerPartieDuJour(jour, 6)
    render(<App memoire={memoire} aujourdhui="2026-11-20" />)
    await lancerLeDuelDuJour()
    expect(recus()).toEqual(['partie_lancee/jour', 'serie/8', 'joker/utilise/1'])
  })

  it("mesure la même série qu'avant la Progression en faits (lot 1 de l'issue 163), avec une mémoire de la version 3", async () => {
    // Le 20/11 : 7 jours joués jusqu'au 18, le 19 manqué, un Joker en réserve. Avant la version 4 : serie/8 et un Joker.
    const ancienne: Stockage = stockage()
    ancienne.setItem(
      CLE_MEMOIRE,
      JSON.stringify({
        version: 3,
        meilleurScore: null,
        partiesRecentes: [],
        duJour: null,
        joursJoues: ['2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15', '2026-11-16', '2026-11-17', '2026-11-18'],
        joursProteges: [],
        jokers: 1,
        jokerExplique: true,
        meilleureSerie: 7,
        conseilsRecents: [],
      }),
    )
    render(<App memoire={creerMemoire(ancienne)} aujourdhui="2026-11-20" />)
    await lancerLeDuelDuJour()
    expect(recus()).toEqual(['partie_lancee/jour', 'serie/8', 'joker/utilise/1'])
  })

  it('ne recompte pas la série quand on reprend un Duel du jour interrompu', async () => {
    const memoire = creerMemoire(stockage())
    memoire.terminerPartieDuJour('2026-11-19', 7)
    memoire.enregistrerReponseDuJour('2026-11-20', 'inconnu', 0)
    render(<App memoire={memoire} aujourdhui="2026-11-20" />)
    await lancerLeDuelDuJour()
    expect(recus()).toEqual([])
  })
})

describe("La mesure d'audience des Jokers gagnés", () => {
  // L'accueil attend le calendrier (chargé à part) : on garde la vraie horloge pour l'attendre.
  beforeEach(() => vi.useRealTimers())

  /** Joue le Duel du jour du 20/11 jusqu'à sa dixième réponse, après `jours` jours de série. */
  const jouerApres = async (jours: number) => {
    const memoire = creerMemoire(stockage())
    for (let i = jours; i >= 1; i--) memoire.terminerPartieDuJour(decalerJour('2026-11-20', -i), 6)
    render(<App memoire={memoire} aujourdhui="2026-11-20" />)
    const bouton = await screen.findByRole('button', { name: /Duel du jour n° 7/ })
    await waitFor(() => expect(bouton).toBeEnabled())
    fireEvent.click(bouton)
    for (let i = 0; i < 10; i++) {
      if (i > 0) fireEvent.click(screen.getByRole('button', { name: 'Duel suivant →' }))
      const auDuel = screen.queryByRole('button', { name: 'Au duel !' })
      if (auDuel) fireEvent.click(auDuel)
      fireEvent.click(within(screen.getByRole('region', { name: 'Lequel émet le plus ?' })).getAllByRole('button')[0])
    }
  }
  const jokersGagnes = () => recus().filter((evenement) => evenement === 'joker/gagne')

  it("compte un Joker gagné dès la dixième réponse, une seule fois, écran de fin compris (issue 223)", async () => {
    await jouerApres(6)
    expect(jokersGagnes()).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Voir mon score' }))
    expect(screen.getByText('Tu gagnes un joker !')).toBeInTheDocument()
    expect(jokersGagnes()).toHaveLength(1)
  })

  it('ne compte rien au palier quand le joueur a déjà le maximum de Jokers', async () => {
    await jouerApres(27)
    fireEvent.click(screen.getByRole('button', { name: 'Voir mon score' }))
    expect(screen.getByText(/Tu as déjà 3 jokers/)).toBeInTheDocument()
    expect(jokersGagnes()).toEqual([])
  })
})

describe("La mesure d'audience du partage", () => {
  const TEXTE = "J'ai fait 8/10 à Duel Carbone"

  it('compte un partage par le menu du téléphone', async () => {
    await partager(TEXTE, { tactile: true, share: async () => {} })
    expect(recus()).toEqual(['partage'])
  })

  it('compte un score copié', async () => {
    await partager(TEXTE, { tactile: false, writeText: async () => {} })
    expect(recus()).toEqual(['partage'])
  })

  it("ne compte pas le lien d'une Séance : l'événement est réservé au partage du jeu", async () => {
    const lien = 'https://duelcarbone.fr/rejoindre/K7RM4P'
    expect(await partagerLeLien(lien, { tactile: true, share: async () => {} })).toBe('partage')
    expect(await partagerLeLien(lien, { tactile: false, writeText: async () => {} })).toBe('copie')
    expect(recus()).toEqual([])
  })

  it('ne compte ni un partage annulé, ni un échec', async () => {
    const annulation = Object.assign(new Error('AbortError'), { name: 'AbortError' })
    await partager(TEXTE, { tactile: true, share: async () => Promise.reject(annulation) })
    await partager(TEXTE, { tactile: false })
    expect(recus()).toEqual([])
  })
})
