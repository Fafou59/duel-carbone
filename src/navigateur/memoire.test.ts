import { describe, expect, it } from 'vitest'
import { REGLES } from '../domaine/regles.ts'
import { CONSEILS_RECENTS } from '../domaine/conseils.ts'
import { PROGRESSION_VIDE, type Progression } from '../domaine/progression.ts'
import { CLE_MEMOIRE, creerMemoire, PARTIES_MEMORISEES, type Stockage } from './memoire.ts'

/** Un faux stockage, en mémoire vive : on peut l'inspecter, le pré-remplir ou le faire tomber en panne. */
function stockage(initial: Record<string, string> = {}): Stockage & { donnees: Map<string, string> } {
  const donnees = new Map(Object.entries(initial))
  return {
    donnees,
    getItem: (cle) => donnees.get(cle) ?? null,
    setItem: (cle, valeur) => void donnees.set(cle, valeur),
  }
}

const enPanne: Stockage = {
  getItem: () => {
    throw new Error('SecurityError')
  },
  setItem: () => {
    throw new Error('QuotaExceededError')
  },
}

const partie = (n: number) => Array.from({ length: 10 }, (_, i) => `p${n}-${i}`)

describe('Mémoire locale : meilleur score', () => {
  it("n'a aucun meilleur score au départ", () => {
    expect(creerMemoire(stockage()).meilleurScore()).toBeNull()
  })

  it("retient le meilleur score, et seulement s'il est battu", () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    memoire.enregistrerScore(6)
    memoire.enregistrerScore(4)
    expect(memoire.meilleurScore()).toBe(6)
    memoire.enregistrerScore(9)
    expect(memoire.meilleurScore()).toBe(9)
  })

  it('persiste : une nouvelle lecture du même stockage retrouve le score (comme après un rechargement)', () => {
    const s = stockage()
    creerMemoire(s).enregistrerScore(7)
    expect(creerMemoire(s).meilleurScore()).toBe(7)
  })
})

describe('Mémoire locale : paires récentes', () => {
  it('ne connaît aucune paire au départ', () => {
    expect(creerMemoire(stockage()).pairesRecentes().size).toBe(0)
  })

  it('retient les paires des dernières Parties, pas au-delà', () => {
    const memoire = creerMemoire(stockage())
    for (let n = 1; n <= PARTIES_MEMORISEES + 1; n++) memoire.enregistrerPartie(partie(n))
    const recentes = memoire.pairesRecentes()
    expect(recentes.size).toBe(PARTIES_MEMORISEES * 10)
    expect(recentes.has('p1-0')).toBe(false)
    expect(recentes.has(`p${PARTIES_MEMORISEES + 1}-9`)).toBe(true)
  })

  it('rend aussi les paires Partie par Partie, de la plus ancienne à la plus récente', () => {
    const memoire = creerMemoire(stockage())
    for (let n = 1; n <= PARTIES_MEMORISEES + 1; n++) memoire.enregistrerPartie(partie(n))
    expect(memoire.partiesRecentes()).toEqual(Array.from({ length: PARTIES_MEMORISEES }, (_, i) => partie(i + 2)))
  })

  it('garde assez de Parties pour la garantie des Duels thématiques', () => {
    expect(PARTIES_MEMORISEES).toBeGreaterThanOrEqual(REGLES.partiesMaxSansDuelThematique)
  })
})

describe('Mémoire locale : robustesse', () => {
  it("fonctionne sans stockage (navigation privée stricte) : rien n'est retenu, rien ne plante", () => {
    const memoire = creerMemoire(null)
    memoire.enregistrerScore(8)
    memoire.enregistrerPartie(partie(1))
    expect(memoire.meilleurScore()).toBeNull()
    expect(memoire.pairesRecentes().size).toBe(0)
  })

  it('ne plante pas si le stockage tombe en panne', () => {
    const memoire = creerMemoire(enPanne)
    expect(() => memoire.enregistrerScore(8)).not.toThrow()
    expect(() => memoire.enregistrerPartie(partie(1))).not.toThrow()
    expect(memoire.meilleurScore()).toBeNull()
  })

  it.each([
    ['du texte illisible', '{oups'],
    ['un format inattendu', JSON.stringify({ meilleurScore: 'dix', partiesRecentes: 'non' })],
    ['un tableau', '[]'],
  ])('repart de zéro si le stockage contient %s', (_, contenu) => {
    const memoire = creerMemoire(stockage({ [CLE_MEMOIRE]: contenu }))
    expect(memoire.meilleurScore()).toBeNull()
    expect(memoire.pairesRecentes().size).toBe(0)
  })

  it("n'enregistre aucune donnée personnelle : seulement le score et des identifiants de paires", () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    memoire.enregistrerScore(5)
    memoire.enregistrerPartie(['a|b'])
    memoire.enregistrerReponseDuJour('2026-11-20', 'steak-boeuf', 0)
    memoire.decouvrirGestes(['steak-boeuf', 'avocat'])
    memoire.commencerSurvie('a>b')
    memoire.terminerSurvie(0)
    memoire.commencerSurvie('steak-boeuf>avocat')
    memoire.enregistrerReponseDeSurvie('steak-boeuf')
    memoire.ajouterDuelDeSurvie('c>d', { 'moyen-difficile': ['c|d'] })
    expect(JSON.parse(s.donnees.get(CLE_MEMOIRE)!)).toEqual({
      version: 4,
      progression: {
        partiesDuJour: [],
        joursProteges: [],
        jokers: 0,
        meilleureSerieDAvant: 0,
        recordEntrainement: 5,
        recordSurvie: 0,
        carnet: ['avocat', 'steak-boeuf'],
      },
      // Sans Compte : rien. Avec, un texte tiré au hasard par le serveur, jamais l'adresse e-mail.
      repereDuCompte: null,
      duJour: { jour: '2026-11-20', reponses: ['steak-boeuf'] },
      partiesRecentes: [['a|b']],
      conseilsRecents: [],
      jokerExplique: false,
      carnetDeDepartFait: true,
      survie: { duels: ['steak-boeuf>avocat', 'c>d'], reponses: ['steak-boeuf'] },
      tourDesBoss: { 'moyen-difficile': ['c|d'] },
      aLEcran: null,
    })
  })

  it("garde le record et les paires récentes d'un joueur de l'ancienne version (format 1)", () => {
    const ancien = JSON.stringify({ version: 1, meilleurScore: 7, partiesRecentes: [['a|b']] })
    const memoire = creerMemoire(stockage({ [CLE_MEMOIRE]: ancien }))
    expect(memoire.meilleurScore()).toBe(7)
    expect([...memoire.pairesRecentes()]).toEqual(['a|b'])
    expect(memoire.partieDuJour('2026-11-20')).toBeNull()
  })
})

describe('Mémoire locale : la Partie du jour', () => {
  const JOUR = '2026-11-20'

  it('retient les réponses de la Partie du jour au fil du jeu, pour pouvoir la reprendre', () => {
    const memoire = creerMemoire(stockage())
    expect(memoire.partieDuJour(JOUR)).toBeNull()
    memoire.enregistrerReponseDuJour(JOUR, 'steak-boeuf', 0)
    memoire.enregistrerReponseDuJour(JOUR, 'tgv-100km', 1)
    expect(memoire.partieDuJour(JOUR)).toEqual({ reponses: ['steak-boeuf', 'tgv-100km'], score: null })
  })

  it("oublie une Partie du jour d'hier restée inachevée : elle est perdue à minuit", () => {
    const memoire = creerMemoire(stockage())
    memoire.enregistrerReponseDuJour('2026-11-19', 'steak-boeuf', 0)
    expect(memoire.partieDuJour(JOUR)).toBeNull()
    memoire.enregistrerReponseDuJour(JOUR, 'tgv-100km', 0)
    expect(memoire.partieDuJour(JOUR)?.reponses).toEqual(['tgv-100km'])
  })

  it('retient le score de la Partie du jour terminée, sans toucher au record de la Partie libre', () => {
    const memoire = creerMemoire(stockage())
    memoire.terminerPartieDuJour(JOUR, 8)
    expect(memoire.partieDuJour(JOUR)?.score).toBe(8)
    expect(memoire.meilleurScore()).toBeNull()
  })

  it('compte la série : un jour de plus chaque jour terminé, retour à zéro après un jour manqué', () => {
    const memoire = creerMemoire(stockage())
    memoire.terminerPartieDuJour('2026-11-18', 6)
    memoire.terminerPartieDuJour('2026-11-19', 7)
    memoire.terminerPartieDuJour('2026-11-20', 9)
    expect(memoire.serie('2026-11-20')).toMatchObject({ actuelle: 3, meilleure: 3 })
    // Le lendemain, avant de jouer : la série tient toujours.
    expect(memoire.serie('2026-11-21').actuelle).toBe(3)
    // Un jour manqué : elle retombe à zéro, la meilleure série reste.
    expect(memoire.serie('2026-11-22')).toMatchObject({ actuelle: 0, meilleure: 3 })
    memoire.terminerPartieDuJour('2026-11-22', 5)
    expect(memoire.serie('2026-11-22')).toMatchObject({ actuelle: 1, meilleure: 3 })
  })

  it('ne compte pas deux fois le même jour', () => {
    const memoire = creerMemoire(stockage())
    memoire.terminerPartieDuJour(JOUR, 6)
    memoire.terminerPartieDuJour(JOUR, 6)
    expect(memoire.serie(JOUR).actuelle).toBe(1)
  })

  it('retient les Duels du jour réellement joués, même si une nouvelle version du jeu change le calendrier', () => {
    const memoire = creerMemoire(stockage())
    const DUELS = ['steak-boeuf>avocat', 'tgv-100km>voiture-10km']
    memoire.commencerPartieDuJour(JOUR, DUELS)
    memoire.enregistrerReponseDuJour(JOUR, 'steak-boeuf', 0)
    expect(memoire.partieDuJour(JOUR)).toEqual({ duels: DUELS, reponses: ['steak-boeuf'], score: null })
    memoire.terminerPartieDuJour(JOUR, 8)
    expect(memoire.partieDuJour(JOUR)?.duels).toEqual(DUELS)
  })

  it('ne remplace pas les Duels déjà retenus quand la Partie du jour reprend', () => {
    const memoire = creerMemoire(stockage())
    memoire.commencerPartieDuJour(JOUR, ['steak-boeuf>avocat'])
    memoire.commencerPartieDuJour(JOUR, ['pates>riz'])
    expect(memoire.partieDuJour(JOUR)?.duels).toEqual(['steak-boeuf>avocat'])
  })

  it("retient que le serveur a compté le score du jour (Rang du jour), pour ne comparer le joueur qu'aux autres", () => {
    const contenu = stockage()
    const memoire = creerMemoire(contenu)
    memoire.commencerPartieDuJour(JOUR, ['steak-boeuf>avocat'])
    memoire.terminerPartieDuJour(JOUR, 8)
    expect(memoire.partieDuJour(JOUR)?.compteAuRang).toBeUndefined()
    memoire.noterScoreCompte(JOUR)
    expect(memoire.partieDuJour(JOUR)).toEqual({ duels: ['steak-boeuf>avocat'], reponses: [], score: 8, compteAuRang: true })
    // Toujours là après un rechargement, et seulement pour ce jour-là.
    expect(creerMemoire(contenu).partieDuJour(JOUR)?.compteAuRang).toBe(true)
    memoire.noterScoreCompte('2026-11-21')
    expect(memoire.partieDuJour('2026-11-21')).toBeNull()
  })

  it("reste jouable sans stockage : rien n'est retenu, rien ne plante", () => {
    const memoire = creerMemoire(null)
    memoire.commencerPartieDuJour(JOUR, ['steak-boeuf>avocat'])
    memoire.enregistrerReponseDuJour(JOUR, 'steak-boeuf', 0)
    memoire.terminerPartieDuJour(JOUR, 8)
    expect(memoire.partieDuJour(JOUR)).toBeNull()
    expect(memoire.serie(JOUR)).toEqual({ actuelle: 0, meilleure: 0, jokers: 0, joursProteges: [] })
  })
})

describe('Mémoire locale : les Jokers de la Série', () => {
  /** Les n jours qui suivent le 1er décembre 2026, celui-ci compris. */
  const decembre = (n: number) => Array.from({ length: n }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`)
  const jouerTout = (memoire: ReturnType<typeof creerMemoire>, jours: string[]) =>
    jours.map((jour) => memoire.terminerPartieDuJour(jour, 7))

  it("gagne un Joker au 7e jour, à expliquer tant que l'écran de fin ne l'a pas fait (issue 223)", () => {
    const memoire = creerMemoire(stockage())
    const fins = jouerTout(memoire, decembre(14))
    expect(fins[6]).toEqual({ joker: 'gagne', expliquer: true })
    expect(fins[13]).toEqual({ joker: 'gagne', expliquer: true })
    expect(fins.filter((f) => f.joker !== null)).toHaveLength(2)
    expect(memoire.serie('2026-12-14')).toMatchObject({ actuelle: 14, jokers: 2 })
    memoire.noterJokerExplique()
    expect(jouerTout(memoire, decembre(21).slice(14)).at(-1)).toEqual({ joker: 'gagne', expliquer: false })
  })

  it('au maximum, un palier ne donne rien', () => {
    const memoire = creerMemoire(stockage())
    const fins = jouerTout(memoire, decembre(28))
    expect(fins[27]).toEqual({ joker: 'maximum', expliquer: false })
    expect(memoire.serie('2026-12-28').jokers).toBe(REGLES.serie.jokersMaximum)
  })

  it('montre le jour protégé avant de jouer, puis le dépense pour de bon à la fin du Duel du jour', () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    jouerTout(memoire, decembre(7))
    // Le 8 est manqué ; le 9, avant de jouer : le Joker protège la veille.
    expect(memoire.serie('2026-12-09')).toEqual({ actuelle: 7, meilleure: 7, jokers: 0, joursProteges: ['2026-12-08'] })
    expect(JSON.parse(s.donnees.get(CLE_MEMOIRE)!).progression.jokers).toBe(1)
    memoire.terminerPartieDuJour('2026-12-09', 6)
    expect(memoire.serie('2026-12-09')).toEqual({ actuelle: 8, meilleure: 8, jokers: 0, joursProteges: [] })
    expect(JSON.parse(s.donnees.get(CLE_MEMOIRE)!).progression).toMatchObject({ jokers: 0, joursProteges: ['2026-12-08'] })
  })

  it("garde le compte d'un jour à l'autre et d'un onglet à l'autre (tout est relu dans le stockage)", () => {
    const s = stockage()
    jouerTout(creerMemoire(s), decembre(7))
    expect(creerMemoire(s).serie('2026-12-08')).toMatchObject({ actuelle: 7, jokers: 1 })
  })

  it('ramène à des valeurs possibles des Jokers modifiés à la main', () => {
    const brut = (jokers: unknown) =>
      JSON.stringify({ version: 3, joursJoues: ['2026-12-01', 'pas un jour', '2026-12-01'], jokers })
    const lire = (jokers: unknown) => creerMemoire(stockage({ [CLE_MEMOIRE]: brut(jokers) })).serie('2026-12-01')
    expect(lire(12).jokers).toBe(REGLES.serie.jokersMaximum)
    expect(lire(-4).jokers).toBe(0)
    expect(lire('deux').jokers).toBe(0)
    expect(lire(1.7).jokers).toBe(1)
    expect(lire(1).actuelle).toBe(1)
  })

  it("reste jouable si le stockage tombe en panne ou refuse d'écrire", () => {
    const memoire = creerMemoire(enPanne)
    // Rien ne s'accumule (chaque jour repart d'une mémoire vide) : pas de palier, mais rien ne plante.
    expect(jouerTout(memoire, decembre(7))[6]).toEqual({ joker: null, expliquer: false })
    expect(memoire.serie('2026-12-07')).toEqual({ actuelle: 0, meilleure: 0, jokers: 0, joursProteges: [] })
  })
})

describe('Mémoire locale : le passage aux Jokers (mise en production), une seule fois', () => {
  const AUJOURDHUI = '2026-12-10'
  const ancienne = (serie: unknown, autres: Record<string, unknown> = {}) =>
    JSON.stringify({ version: 2, meilleurScore: 7, partiesRecentes: [], duJour: null, serie, meilleureSerie: 20, ...autres })

  it('retrouve les jours de la série en cours, et donne un Joker par tranche de 7 jours', () => {
    const s = stockage({ [CLE_MEMOIRE]: ancienne({ longueur: 15, dernierJour: '2026-12-09' }) })
    const memoire = creerMemoire(s, () => AUJOURDHUI)
    expect(memoire.serie(AUJOURDHUI)).toEqual({ actuelle: 15, meilleure: 20, jokers: 2, joursProteges: [] })
    const enregistre = JSON.parse(s.donnees.get(CLE_MEMOIRE)!)
    expect(enregistre).toMatchObject({ version: 4, progression: { jokers: 2, meilleureSerieDAvant: 20, recordEntrainement: 7 } })
    expect(enregistre.progression.partiesDuJour).toHaveLength(15)
    expect(enregistre.progression.partiesDuJour.at(0)).toEqual({ jour: '2026-11-25', score: null, compteAuRang: false })
    expect(enregistre).not.toHaveProperty('serie')
  })

  it('3 Jokers au plus', () => {
    const s = stockage({ [CLE_MEMOIRE]: ancienne({ longueur: 25, dernierJour: AUJOURDHUI }) })
    expect(creerMemoire(s, () => AUJOURDHUI).serie(AUJOURDHUI).jokers).toBe(3)
  })

  it('pas de Joker pour une série déjà cassée : elle le reste', () => {
    const s = stockage({ [CLE_MEMOIRE]: ancienne({ longueur: 14, dernierJour: '2026-12-08' }) })
    expect(creerMemoire(s, () => AUJOURDHUI).serie(AUJOURDHUI)).toMatchObject({ actuelle: 0, jokers: 0 })
  })

  it('une seule fois : relue un autre jour, la mémoire convertie ne redonne rien', () => {
    const s = stockage({ [CLE_MEMOIRE]: ancienne({ longueur: 7, dernierJour: '2026-12-09' }) })
    creerMemoire(s, () => AUJOURDHUI).terminerPartieDuJour(AUJOURDHUI, 8)
    // Le Joker de la mise en production a protégé… rien : il n'y avait pas de jour manqué. Il est toujours là.
    expect(creerMemoire(s, () => '2026-12-11').serie('2026-12-11')).toMatchObject({ actuelle: 8, jokers: 1 })
    // Relue à nouveau, plus tard : toujours un seul Joker, rien n'est redonné.
    expect(creerMemoire(s, () => '2026-12-20').serie('2026-12-11').jokers).toBe(1)
  })

  it('la conversion est écrite dès la première lecture, même sans jouer', () => {
    const s = stockage({ [CLE_MEMOIRE]: ancienne({ longueur: 7, dernierJour: '2026-12-09' }) })
    creerMemoire(s, () => AUJOURDHUI).meilleurScore()
    // Le lendemain, le joueur n'a pas joué le 10 : le Joker reçu le 10 protège ce jour-là.
    expect(creerMemoire(s, () => '2026-12-11').serie('2026-12-11')).toEqual({
      actuelle: 7,
      meilleure: 20,
      jokers: 0,
      joursProteges: ['2026-12-10'],
    })
  })

  it('ramène une longueur absurde (modifiée à la main) à ce qui est possible depuis le premier Duel du jour', () => {
    const s = stockage({ [CLE_MEMOIRE]: ancienne({ longueur: 1e9, dernierJour: '2026-11-15' }) })
    expect(creerMemoire(s, () => '2026-11-15').serie('2026-11-15').actuelle).toBe(2)
  })

  it('ignore une ancienne série mal formée', () => {
    const s = stockage({ [CLE_MEMOIRE]: ancienne({ longueur: 'douze', dernierJour: '2026-12-09' }) })
    expect(creerMemoire(s, () => AUJOURDHUI).serie(AUJOURDHUI)).toMatchObject({ actuelle: 0, jokers: 0 })
    expect(creerMemoire(s, () => AUJOURDHUI).meilleurScore()).toBe(7)
  })
})

describe('Mémoire locale : les Conseils vus', () => {
  const JOUR = '2026-11-20'

  it('retient les Conseils des dernières Parties, pour ne pas les remontrer trop tôt', () => {
    const contenu = stockage()
    const memoire = creerMemoire(contenu)
    expect(memoire.conseilsRecents()).toEqual([])
    for (let i = 1; i <= CONSEILS_RECENTS + 2; i++) memoire.noterConseil(`conseil-${i}`)
    // Les 2 plus anciens sont oubliés, les CONSEILS_RECENTS derniers retenus dans l'ordre.
    expect(memoire.conseilsRecents()).toEqual(
      Array.from({ length: CONSEILS_RECENTS }, (_, i) => `conseil-${i + 3}`),
    )
    expect(creerMemoire(contenu).conseilsRecents()).toHaveLength(CONSEILS_RECENTS)
  })

  it("ne compte pas deux fois un Conseil revu sur le même écran (le Duel du jour qu'on revoit)", () => {
    const memoire = creerMemoire(stockage())
    memoire.noterConseil('repas-vegetarien')
    memoire.noterConseil('repas-vegetarien')
    expect(memoire.conseilsRecents()).toEqual(['repas-vegetarien'])
  })

  it('retient le Conseil du Duel du jour, pour remontrer le même quand on revoit son résultat', () => {
    const memoire = creerMemoire(stockage())
    memoire.commencerPartieDuJour(JOUR, ['steak-boeuf>avocat'])
    memoire.terminerPartieDuJour(JOUR, 8)
    memoire.noterConseil('repas-vegetarien', JOUR)
    expect(memoire.partieDuJour(JOUR)?.conseil).toBe('repas-vegetarien')
    // Un autre jour n'est pas touché.
    memoire.noterConseil('teletravail', '2026-11-21')
    expect(memoire.partieDuJour(JOUR)?.conseil).toBe('repas-vegetarien')
  })

  it("garde le Conseil du jour noté juste avant le score (l'écran de fin s'affiche en même temps)", () => {
    const memoire = creerMemoire(stockage())
    memoire.commencerPartieDuJour(JOUR, ['steak-boeuf>avocat'])
    memoire.noterConseil('repas-vegetarien', JOUR)
    memoire.terminerPartieDuJour(JOUR, 8)
    expect(memoire.partieDuJour(JOUR)).toMatchObject({ score: 8, conseil: 'repas-vegetarien' })
  })

  it('ignore des Conseils récents mal formés (modification à la main)', () => {
    const brut = JSON.stringify({ version: 2, conseilsRecents: 'repas-vegetarien' })
    expect(creerMemoire(stockage({ [CLE_MEMOIRE]: brut })).conseilsRecents()).toEqual([])
  })

  it('reste jouable sans stockage', () => {
    const memoire = creerMemoire(enPanne)
    memoire.noterConseil('repas-vegetarien')
    expect(memoire.conseilsRecents()).toEqual([])
  })
})

describe('Mémoire locale : le passage à la Progression en faits (version 4), sans rien perdre', () => {
  const AUJOURDHUI = '2026-12-05'
  /**
   * Une mémoire de la version 3 comme en garde un joueur fidèle le 5 décembre : 13 Duels du jour terminés d'affilée
   * (le 22/11 protégé par un Joker), celui d'aujourd'hui compris (8/10, compté au Rang du jour, avec son Conseil),
   * un Joker en réserve déjà expliqué, une meilleure Série de 20 (plus ancienne), un record d'Entraînement de 9.
   */
  const VERSION_3 = {
    version: 3,
    meilleurScore: 9,
    partiesRecentes: [['a|b', 'c|d']],
    duJour: { jour: AUJOURDHUI, duels: ['steak-boeuf>pates'], reponses: ['steak-boeuf'], score: 8, compte: true, conseil: 'velo' },
    joursJoues: [
      '2026-11-20', '2026-11-21', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27',
      '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', AUJOURDHUI,
    ],
    joursProteges: ['2026-11-22'],
    jokers: 1,
    jokerExplique: true,
    meilleureSerie: 20,
    conseilsRecents: ['velo', 'douche'],
  }
  const depuis = (contenu: unknown) => stockage({ [CLE_MEMOIRE]: JSON.stringify(contenu) })

  it("garde la même Série, la même meilleure Série et les mêmes Jokers qu'avant", () => {
    const memoire = creerMemoire(depuis(VERSION_3), () => AUJOURDHUI)
    expect(memoire.serie(AUJOURDHUI)).toEqual({ actuelle: 15, meilleure: 20, jokers: 1, joursProteges: [] })
    expect(memoire.serie('2026-12-06')).toEqual({ actuelle: 15, meilleure: 20, jokers: 1, joursProteges: [] })
    // Le 7, le 6 manqué : le Joker le protège, comme avant.
    expect(memoire.serie('2026-12-07')).toEqual({ actuelle: 15, meilleure: 20, jokers: 0, joursProteges: ['2026-12-06'] })
  })

  it("retrouve la Partie du jour, son score, son Rang du jour et son Conseil, le record et ce qui reste sur l'appareil", () => {
    const memoire = creerMemoire(depuis(VERSION_3), () => AUJOURDHUI)
    expect(memoire.partieDuJour(AUJOURDHUI)).toEqual({
      duels: ['steak-boeuf>pates'],
      reponses: ['steak-boeuf'],
      score: 8,
      compteAuRang: true,
      conseil: 'velo',
    })
    expect(memoire.meilleurScore()).toBe(9)
    expect(memoire.partiesRecentes()).toEqual([['a|b', 'c|d']])
    expect(memoire.conseilsRecents()).toEqual(['velo', 'douche'])
  })

  it('fait de chaque jour joué une Partie du jour terminée ; seul le score du dernier jour était connu', () => {
    const { partiesDuJour, joursProteges, meilleureSerieDAvant } = creerMemoire(depuis(VERSION_3), () => AUJOURDHUI).progression()
    expect(partiesDuJour.map((p) => p.jour)).toEqual(VERSION_3.joursJoues)
    expect(partiesDuJour.slice(0, -1).every((p) => p.score === null && !p.compteAuRang)).toBe(true)
    expect(partiesDuJour.at(-1)).toEqual({ jour: AUJOURDHUI, score: 8, compteAuRang: true })
    expect(joursProteges).toEqual(['2026-11-22'])
    // La meilleure Série plus ancienne que les jours connus reste un nombre.
    expect(meilleureSerieDAvant).toBe(20)
  })

  it('écrit la nouvelle version dès la première lecture, une seule fois, et la relit telle quelle', () => {
    const s = depuis(VERSION_3)
    creerMemoire(s, () => AUJOURDHUI).meilleurScore()
    const ecrite = s.donnees.get(CLE_MEMOIRE)!
    expect(JSON.parse(ecrite)).toMatchObject({ version: 4, jokerExplique: true, carnetDeDepartFait: false })
    expect(JSON.parse(ecrite)).not.toHaveProperty('joursJoues')
    creerMemoire(s, () => '2026-12-20').serie(AUJOURDHUI)
    expect(s.donnees.get(CLE_MEMOIRE)).toBe(ecrite)
  })

  it('ne rejoue pas un Duel du jour terminé avant la conversion, et ne recompte pas la Série', () => {
    const memoire = creerMemoire(depuis(VERSION_3), () => AUJOURDHUI)
    memoire.enregistrerReponseDuJour(AUJOURDHUI, 'pates', 0)
    expect(memoire.terminerPartieDuJour(AUJOURDHUI, 3)).toEqual({ joker: null, expliquer: false })
    expect(memoire.partieDuJour(AUJOURDHUI)).toMatchObject({ reponses: ['steak-boeuf'], score: 8 })
    expect(memoire.serie(AUJOURDHUI).actuelle).toBe(15)
  })

  it('convertit aussi une mémoire de la version 2 (Série en « longueur + dernier jour ») : ses jours se retrouvent', () => {
    const version2 = { version: 2, meilleurScore: 6, partiesRecentes: [], duJour: null, serie: { longueur: 4, dernierJour: '2026-12-04' }, meilleureSerie: 9 }
    const memoire = creerMemoire(depuis(version2), () => AUJOURDHUI)
    expect(memoire.progression().partiesDuJour.map((p) => p.jour)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'])
    expect(memoire.serie(AUJOURDHUI)).toEqual({ actuelle: 4, meilleure: 9, jokers: 0, joursProteges: [] })
    expect(memoire.meilleurScore()).toBe(6)
  })

  it('convertit une mémoire de la version 1 (le record seul)', () => {
    const memoire = creerMemoire(depuis({ version: 1, meilleurScore: 7, partiesRecentes: [['a|b']] }), () => AUJOURDHUI)
    expect(memoire.progression()).toMatchObject({ recordEntrainement: 7, partiesDuJour: [], carnet: [] })
  })

  it("part de zéro sans mémoire, avec une mémoire illisible ou d'une forme inconnue, sans jamais planter", () => {
    const vide = { actuelle: 0, meilleure: 0, jokers: 0, joursProteges: [] }
    for (const brut of [undefined, '{pas du json', 'null', '"texte"', '[1,2]', '{"version":4,"progression":"rien"}']) {
      const memoire = creerMemoire(stockage(brut === undefined ? {} : { [CLE_MEMOIRE]: brut }), () => AUJOURDHUI)
      expect(memoire.serie(AUJOURDHUI)).toEqual(vide)
      expect(memoire.carnet()).toEqual([])
      expect(memoire.meilleurScore()).toBeNull()
    }
  })

  it("avec une mémoire pleine (écriture refusée), relit l'ancienne version à chaque fois, sans rien perdre", () => {
    const plein: Stockage = {
      getItem: () => JSON.stringify(VERSION_3),
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    }
    const memoire = creerMemoire(plein, () => AUJOURDHUI)
    memoire.decouvrirGestes(['jean'])
    expect(memoire.serie(AUJOURDHUI)).toMatchObject({ actuelle: 15, meilleure: 20 })
    expect(memoire.partieDuJour(AUJOURDHUI)?.score).toBe(8)
  })
})

describe('Mémoire locale : le Carnet des Gestes découverts', () => {
  it("retient les Gestes découverts, sans doublon, d'un affichage à l'autre", () => {
    const s = stockage()
    creerMemoire(s).decouvrirGestes(['steak-boeuf', 'pates'])
    creerMemoire(s).decouvrirGestes(['pates', 'tgv-100km'])
    expect(creerMemoire(s).carnet()).toEqual(['pates', 'steak-boeuf', 'tgv-100km'])
  })

  it("n'écrit rien quand le Duel ne fait rien découvrir de nouveau", () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    memoire.decouvrirGestes(['steak-boeuf', 'pates'])
    const avant = s.donnees.get(CLE_MEMOIRE)
    let ecritures = 0
    const compte: Stockage = { getItem: s.getItem, setItem: (c, v) => ((ecritures += 1), s.setItem(c, v)) }
    creerMemoire(compte).decouvrirGestes(['pates'])
    expect(ecritures).toBe(0)
    expect(s.donnees.get(CLE_MEMOIRE)).toBe(avant)
  })

  it("garde l'identifiant d'un Geste retiré du catalogue (s'il revient, il est déjà découvert)", () => {
    const s = stockage()
    creerMemoire(s).decouvrirGestes(['geste-retire-du-catalogue'])
    expect(creerMemoire(s).carnet()).toEqual(['geste-retire-du-catalogue'])
  })

  describe("le Carnet de départ, repris une seule fois d'une ancienne mémoire", () => {
    const CALENDRIER: Record<string, string[]> = {
      '2026-12-03': ['lait>oeufs'],
      '2026-12-04': ['porc>poulet'],
      '2026-12-05': ['jean>tshirt-coton', 'box>tablette'],
    }
    const calendrier = (jour: string) => CALENDRIER[jour] ?? null
    const ancienne = (duJour: unknown) =>
      stockage({
        [CLE_MEMOIRE]: JSON.stringify({
          version: 3,
          joursJoues: ['2026-12-03', '2026-12-04'],
          joursProteges: [],
          jokers: 0,
          // Les Parties libres : leurs paires ne sont jamais reprises (on ne sait pas lesquelles ont été révélées).
          partiesRecentes: [['avion-paris-nice|steak-boeuf']],
          duJour,
        }),
      })

    it('reprend les Parties du jour terminées (calendrier) et les Duels déjà révélés de celle en cours', () => {
      const memoire = creerMemoire(ancienne({ jour: '2026-12-05', reponses: ['jean'], score: null }), () => '2026-12-05')
      memoire.amorcerLeCarnet(calendrier)
      expect(memoire.carnet()).toEqual(['jean', 'lait', 'oeufs', 'porc', 'poulet', 'tshirt-coton'])
    })

    it("préfère les Duels retenus par la mémoire pour le jour qu'elle a gardé", () => {
      const duJour = { jour: '2026-12-04', duels: ['riz>quinoa'], reponses: ['riz'], score: 7 }
      const memoire = creerMemoire(ancienne(duJour), () => '2026-12-05')
      memoire.amorcerLeCarnet(calendrier)
      expect(memoire.carnet()).toEqual(['lait', 'oeufs', 'quinoa', 'riz'])
    })

    it('une seule fois : ensuite, seules les révélations remplissent le Carnet', () => {
      const s = ancienne(null)
      creerMemoire(s, () => '2026-12-05').amorcerLeCarnet(calendrier)
      const memoire = creerMemoire(s, () => '2026-12-05')
      memoire.amorcerLeCarnet(() => ['velo>voiture'])
      expect(memoire.carnet()).toEqual(['lait', 'oeufs', 'porc', 'poulet'])
    })

    it('rien à reprendre pour une mémoire neuve', () => {
      const memoire = creerMemoire(stockage())
      memoire.terminerPartieDuJour('2026-12-05', 6)
      memoire.amorcerLeCarnet(calendrier)
      expect(memoire.carnet()).toEqual([])
    })
  })
})

describe('Mémoire locale : la Survie', () => {
  it("n'a ni Survie en cours, ni record, ni tour des Boss au départ", () => {
    const memoire = creerMemoire(stockage())
    expect(memoire.survieEnCours()).toBeNull()
    expect(memoire.recordSurvie()).toBeNull()
    expect(memoire.tourDesBoss()).toEqual({})
  })

  it("garde chaque Duel dès qu'il est tiré, et chaque réponse dès qu'elle est donnée", () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    memoire.commencerSurvie('a>b')
    memoire.enregistrerReponseDeSurvie('a')
    memoire.ajouterDuelDeSurvie('c>d', {})
    // Relu par une autre mémoire : c'est ce que retrouve un onglet rouvert.
    expect(creerMemoire(s).survieEnCours()).toEqual({ duels: ['a>b', 'c>d'], reponses: ['a'] })
  })

  it("ne retient pas une réponse à un Duel qui n'est pas encore tiré", () => {
    const memoire = creerMemoire(stockage())
    memoire.commencerSurvie('a>b')
    memoire.enregistrerReponseDeSurvie('a')
    memoire.enregistrerReponseDeSurvie('b')
    expect(memoire.survieEnCours()?.reponses).toEqual(['a'])
  })

  it("garde le tour des Boss avec le Duel tiré, d'une Survie à l'autre", () => {
    const memoire = creerMemoire(stockage())
    memoire.commencerSurvie('a>b')
    memoire.ajouterDuelDeSurvie('c>d', { 'moyen-difficile': ['c|d'] })
    memoire.terminerSurvie(1)
    memoire.commencerSurvie('e>f')
    expect(memoire.tourDesBoss()).toEqual({ 'moyen-difficile': ['c|d'] })
  })

  it("efface la Survie finie, et ne fait avancer le record que s'il est battu", () => {
    const memoire = creerMemoire(stockage())
    memoire.commencerSurvie('a>b')
    memoire.terminerSurvie(12)
    expect(memoire.survieEnCours()).toBeNull()
    expect(memoire.recordSurvie()).toBe(12)
    memoire.terminerSurvie(4)
    expect(memoire.recordSurvie()).toBe(12)
    memoire.terminerSurvie(17)
    expect(memoire.recordSurvie()).toBe(17)
    // Le record est un fait de la Progression (le Compte le gardera) ; le reste ne quitte pas l'appareil.
    expect(memoire.progression().recordSurvie).toBe(17)
  })

  it("remplace une Survie restée en cours par une nouvelle, et sait l'oublier", () => {
    const memoire = creerMemoire(stockage())
    memoire.commencerSurvie('a>b')
    memoire.commencerSurvie('c>d')
    expect(memoire.survieEnCours()).toEqual({ duels: ['c>d'], reponses: [] })
    memoire.oublierSurvie()
    expect(memoire.survieEnCours()).toBeNull()
  })

  it("relit sans rien perdre une mémoire version 4 d'avant la Survie", () => {
    const avant = creerMemoire(stockage())
    avant.enregistrerScore(7)
    const s = stockage()
    const contenu = JSON.parse(JSON.stringify({ version: 4, progression: avant.progression(), duJour: null, partiesRecentes: [], conseilsRecents: [], jokerExplique: false, carnetDeDepartFait: true }))
    delete contenu.progression.recordSurvie
    s.donnees.set(CLE_MEMOIRE, JSON.stringify(contenu))
    const memoire = creerMemoire(s)
    expect(memoire.meilleurScore()).toBe(7)
    expect(memoire.recordSurvie()).toBeNull()
    expect(memoire.survieEnCours()).toBeNull()
  })

  it('écarte une Survie ou un tour des Boss abîmés', () => {
    const s = stockage()
    s.donnees.set(
      CLE_MEMOIRE,
      JSON.stringify({
        version: 4,
        survie: { duels: ['a>b'], reponses: ['a', 'b'] },
        tourDesBoss: { 'moyen-difficile': ['x|y'], 'difficile-ultime': 'rien' },
      }),
    )
    const memoire = creerMemoire(s)
    expect(memoire.survieEnCours()).toBeNull()
    expect(memoire.tourDesBoss()).toEqual({ 'moyen-difficile': ['x|y'] })
  })

  it('fonctionne sans stockage : la Survie se joue quand même, sans mémoire', () => {
    const memoire = creerMemoire(enPanne)
    memoire.commencerSurvie('a>b')
    memoire.terminerSurvie(3)
    expect(memoire.recordSurvie()).toBeNull()
  })
})

describe("Mémoire locale : la Partie à l'écran, pour la rouvrir (issue 223)", () => {
  it('ne connaît aucune Partie au départ, puis retient celle à l\'écran, et l\'oublie quand le joueur la quitte', () => {
    const s = stockage()
    expect(creerMemoire(s).partieALEcran()).toBeNull()
    creerMemoire(s).noterPartieALEcran({ mode: 'survie' })
    expect(creerMemoire(s).partieALEcran()).toEqual({ mode: 'survie' })
    creerMemoire(s).noterPartieALEcran(null)
    expect(creerMemoire(s).partieALEcran()).toBeNull()
  })

  it("garde les Duels d'un Entraînement et ses réponses au fil du jeu, une par Duel au plus", () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    memoire.noterPartieALEcran({ mode: 'libre', duels: ['a>b', 'c>d'], reponses: [] })
    memoire.enregistrerReponseLibre('a')
    expect(creerMemoire(s).partieALEcran()).toEqual({ mode: 'libre', duels: ['a>b', 'c>d'], reponses: ['a'] })
    memoire.enregistrerReponseLibre('d')
    memoire.enregistrerReponseLibre('d')
    expect(creerMemoire(s).partieALEcran()).toEqual({ mode: 'libre', duels: ['a>b', 'c>d'], reponses: ['a', 'd'] })
  })

  it("ne retient pas une réponse d'Entraînement si ce n'est pas lui qui est à l'écran", () => {
    const memoire = creerMemoire(stockage())
    memoire.noterPartieALEcran({ mode: 'jour' })
    memoire.enregistrerReponseLibre('a')
    expect(memoire.partieALEcran()).toEqual({ mode: 'jour' })
  })

  it.each([
    ['un mode inconnu', { mode: 'autre' }],
    ['un Entraînement sans Duels', { mode: 'libre', reponses: [] }],
    ['plus de réponses que de Duels', { mode: 'libre', duels: ['a>b'], reponses: ['a', 'b'] }],
    ['un simple texte', 'jour'],
  ])('ignore une mémoire abîmée : %s', (_, aLEcran) => {
    const s = stockage()
    creerMemoire(s).enregistrerScore(5)
    s.setItem(CLE_MEMOIRE, JSON.stringify({ ...JSON.parse(s.donnees.get(CLE_MEMOIRE)!), aLEcran }))
    expect(creerMemoire(s).partieALEcran()).toBeNull()
    expect(creerMemoire(s).meilleurScore()).toBe(5)
  })
})

describe("Mémoire locale : la Progression du Compte (lot 3 de l'issue 163)", () => {
  const JOUR = '2026-12-08'
  const HIER = '2026-12-07'
  const DUELS = Array.from({ length: 10 }, (_, i) => `a${i}>b${i}`)
  const CHOIX = DUELS.map((_, i) => `a${i}`)
  const REPERE = 'f'.repeat(32)
  /** La Progression d'un Compte, avec ce qu'on veut préciser. */
  const duCompte = (progression: Partial<Progression>) => ({ repere: REPERE, progression: { ...PROGRESSION_VIDE, ...progression } })
  const terminee = { jour: JOUR, score: 8, compteAuRang: true }

  it('joint les réponses à la Partie du jour terminée, jamais à celle en cours', () => {
    const memoire = creerMemoire(stockage())
    memoire.commencerPartieDuJour(JOUR, DUELS)
    CHOIX.forEach((id, position) => memoire.enregistrerReponseDuJour(JOUR, id, position))
    expect(memoire.progression().partiesDuJour).toEqual([])
    memoire.terminerPartieDuJour(JOUR, 8)
    expect(memoire.progression().partiesDuJour).toEqual([{ jour: JOUR, score: 8, compteAuRang: false, reponses: { duels: DUELS, choix: CHOIX } }])
  })

  it('range les réponses reçues à un seul endroit, et retient le repère du Compte après un rechargement', () => {
    const s = stockage()
    creerMemoire(s).reunirAvecLeCompte(duCompte({ partiesDuJour: [{ ...terminee, reponses: { duels: DUELS, choix: CHOIX } }] }))
    const memoire = creerMemoire(s)
    expect(memoire.repereDuCompte()).toBe(REPERE)
    expect(memoire.partieDuJour(JOUR)).toEqual({ duels: DUELS, reponses: CHOIX, score: 8, compteAuRang: true })
    expect(JSON.parse(s.donnees.get(CLE_MEMOIRE)!).progression.partiesDuJour).toEqual([terminee])
  })

  it("sans les réponses, une Partie terminée ailleurs ne laisse pas celles d'une Partie commencée ici", () => {
    const memoire = creerMemoire(stockage())
    memoire.commencerPartieDuJour(JOUR, DUELS)
    memoire.enregistrerReponseDuJour(JOUR, 'a0', 0)
    memoire.reunirAvecLeCompte(duCompte({ partiesDuJour: [terminee] }))
    expect(memoire.partieDuJour(JOUR)).toEqual({ reponses: [], score: 8, compteAuRang: true })
  })

  it("une Partie d'hier terminée ailleurs ne touche pas à celle d'aujourd'hui, en cours ici", () => {
    const memoire = creerMemoire(stockage())
    memoire.commencerPartieDuJour(JOUR, DUELS)
    memoire.enregistrerReponseDuJour(JOUR, 'a0', 0)
    memoire.reunirAvecLeCompte(duCompte({ partiesDuJour: [{ ...terminee, jour: HIER }] }))
    expect(memoire.partieDuJour(JOUR)).toEqual({ duels: DUELS, reponses: ['a0'], score: null })
    expect(memoire.serie(JOUR).actuelle).toBe(1)
  })

  it('garde le Conseil déjà montré quand la même Partie revient du Compte', () => {
    const memoire = creerMemoire(stockage())
    memoire.commencerPartieDuJour(JOUR, DUELS)
    CHOIX.forEach((id, position) => memoire.enregistrerReponseDuJour(JOUR, id, position))
    memoire.terminerPartieDuJour(JOUR, 8)
    memoire.noterConseil('velo', JOUR)
    memoire.reunirAvecLeCompte({ repere: REPERE, progression: memoire.progression() })
    expect(memoire.partieDuJour(JOUR)).toMatchObject({ conseil: 'velo', reponses: CHOIX })
  })

  it("oublie la Progression, mais garde ce qui est propre à l'appareil", () => {
    const memoire = creerMemoire(stockage())
    memoire.reunirAvecLeCompte(duCompte({ partiesDuJour: [{ ...terminee, jour: HIER }], jokers: 2, recordEntrainement: 9, carnet: ['pates'] }))
    memoire.commencerPartieDuJour(JOUR, DUELS)
    memoire.enregistrerReponseDuJour(JOUR, 'a0', 0)
    memoire.commencerSurvie('a>b')
    memoire.enregistrerPartie(['a|b'])
    memoire.noterConseil('velo')
    memoire.oublierLaProgression()
    expect(memoire.progression()).toEqual(PROGRESSION_VIDE)
    expect(memoire.repereDuCompte()).toBeNull()
    expect(memoire.partieDuJour(JOUR)).toEqual({ duels: DUELS, reponses: ['a0'], score: null })
    expect(memoire.survieEnCours()).toEqual({ duels: ['a>b'], reponses: [] })
    expect(memoire.partiesRecentes()).toEqual([['a|b']])
    expect(memoire.conseilsRecents()).toEqual(['velo'])
  })

  it('continue sans mémoire si le stockage est en panne', () => {
    const memoire = creerMemoire(enPanne)
    memoire.reunirAvecLeCompte(duCompte({ jokers: 1 }))
    memoire.oublierLaProgression()
    expect(memoire.progression()).toEqual(PROGRESSION_VIDE)
  })
})

describe('Mémoire locale : un format plus récent que celui du jeu (issue 227)', () => {
  const JOUR = '2026-12-24'
  // Ce qu'aurait écrit une version à venir : une partie de ce format-ci, et des choses qu'il ne connaît pas.
  const FUTURE = JSON.stringify({
    version: 5,
    progression: {
      ...PROGRESSION_VIDE,
      partiesDuJour: [{ jour: JOUR, score: 8, compteAuRang: true, medaille: 'or' }],
      recordEntrainement: 7,
      carnet: ['jean'],
      collection: ['inconnue'],
    },
    repereDuCompte: 'f'.repeat(32),
    duJour: { jour: JOUR, reponses: [] },
    reglages: { nouveaute: true },
  })

  it('lit ce qui est reconnaissable', () => {
    const memoire = creerMemoire(stockage({ [CLE_MEMOIRE]: FUTURE }), () => JOUR)
    expect(memoire.enLectureSeule()).toBe(true)
    expect(memoire.meilleurScore()).toBe(7)
    expect(memoire.carnet()).toEqual(['jean'])
    expect(memoire.partieDuJour(JOUR)?.score).toBe(8)
    expect(memoire.serie(JOUR).actuelle).toBe(1)
  })

  it("ne la réécrit jamais, ni à la lecture ni en jouant : elle reste telle quelle pour la version qui la connaît", () => {
    const s = stockage({ [CLE_MEMOIRE]: FUTURE })
    const memoire = creerMemoire(s, () => '2026-12-25')
    memoire.meilleurScore()
    memoire.enregistrerScore(10)
    memoire.enregistrerPartie(['a|b'])
    memoire.commencerPartieDuJour('2026-12-25', ['a>b'])
    memoire.enregistrerReponseDuJour('2026-12-25', 'a', 0)
    memoire.terminerPartieDuJour('2026-12-25', 1)
    memoire.decouvrirGestes(['avocat'])
    memoire.amorcerLeCarnet(() => ['a>b'])
    memoire.commencerSurvie('a>b')
    memoire.noterPartieALEcran({ mode: 'jour' })
    memoire.oublierLaProgression()
    memoire.oublierLeRepere()
    expect(s.donnees.get(CLE_MEMOIRE)).toBe(FUTURE)
  })

  it("s'arrête d'écrire si un autre onglet, déjà mis à jour, vient de passer la mémoire au nouveau format", () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    memoire.enregistrerScore(5)
    expect(memoire.enLectureSeule()).toBe(false)
    s.setItem(CLE_MEMOIRE, FUTURE)
    memoire.enregistrerScore(9)
    expect(s.donnees.get(CLE_MEMOIRE)).toBe(FUTURE)
  })

  it.each([['du texte illisible', '{oups'], ['une version qui n\'est pas un nombre', '{"version":"5"}']])(
    'garde son traitement actuel pour %s : le jeu repart de zéro et peut écrire',
    (_, brut) => {
      const memoire = creerMemoire(stockage({ [CLE_MEMOIRE]: brut }))
      expect(memoire.enLectureSeule()).toBe(false)
      memoire.enregistrerScore(6)
      expect(memoire.meilleurScore()).toBe(6)
    },
  )
})

describe('Mémoire locale : le même Duel du jour dans deux onglets (issue 227)', () => {
  const JOUR = '2026-12-24'
  const DUELS = Array.from({ length: 10 }, (_, i) => `a${i}>b${i}`)

  it('garde une réponse par Duel : la première donnée, quel que soit l\'onglet', () => {
    const s = stockage()
    const [un, deux] = [creerMemoire(s), creerMemoire(s)]
    un.commencerPartieDuJour(JOUR, DUELS)
    deux.commencerPartieDuJour(JOUR, DUELS)
    for (let i = 0; i < 4; i++) un.enregistrerReponseDuJour(JOUR, `a${i}`, i)
    for (let i = 0; i < 10; i++) deux.enregistrerReponseDuJour(JOUR, `b${i}`, i)
    expect(un.partieDuJour(JOUR)?.reponses).toEqual(['a0', 'a1', 'a2', 'a3', 'b4', 'b5', 'b6', 'b7', 'b8', 'b9'])
  })

  it('ne range pas une réponse à la place d\'une autre si celles d\'avant manquent (mémoire effacée en cours de Partie)', () => {
    const memoire = creerMemoire(stockage())
    memoire.enregistrerReponseDuJour(JOUR, 'a3', 3)
    expect(memoire.partieDuJour(JOUR)?.reponses ?? []).toEqual([])
  })

  it("reprend une Partie déjà mélangée par deux onglets : les réponses qui ne vont pas avec leur Duel laissent la place", () => {
    // Avant ce correctif, le second onglet ajoutait ses réponses à la suite de celles du premier.
    const melangee = { version: 4, progression: PROGRESSION_VIDE, duJour: { jour: JOUR, duels: DUELS, reponses: ['a0', 'a1', 'b0', 'b1'] } }
    const memoire = creerMemoire(stockage({ [CLE_MEMOIRE]: JSON.stringify(melangee) }))
    expect(memoire.partieDuJour(JOUR)?.reponses).toHaveLength(4)
    // Le jeu la reprend au Duel 3, le premier sans réponse cohérente.
    memoire.enregistrerReponseDuJour(JOUR, 'a2', 2)
    expect(memoire.partieDuJour(JOUR)?.reponses).toEqual(['a0', 'a1', 'a2'])
  })
})
