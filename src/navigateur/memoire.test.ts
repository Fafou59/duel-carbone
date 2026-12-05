import { describe, expect, it } from 'vitest'
import { REGLES } from '../domaine/regles.ts'
import { CONSEILS_RECENTS } from '../domaine/conseils.ts'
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
  it('n’a aucun meilleur score au départ', () => {
    expect(creerMemoire(stockage()).meilleurScore()).toBeNull()
  })

  it('retient le meilleur score, et seulement s’il est battu', () => {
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
  it('fonctionne sans stockage (navigation privée stricte) : rien n’est retenu, rien ne plante', () => {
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

  it('n’enregistre aucune donnée personnelle : seulement le score et des identifiants de paires', () => {
    const s = stockage()
    const memoire = creerMemoire(s)
    memoire.enregistrerScore(5)
    memoire.enregistrerPartie(['a|b'])
    memoire.enregistrerReponseDuJour('2026-11-20', 'steak-boeuf')
    expect(JSON.parse(s.donnees.get(CLE_MEMOIRE)!)).toEqual({
      version: 3,
      meilleurScore: 5,
      partiesRecentes: [['a|b']],
      duJour: { jour: '2026-11-20', reponses: ['steak-boeuf'], score: null },
      joursJoues: [],
      joursProteges: [],
      jokers: 0,
      jokerExplique: false,
      meilleureSerie: 0,
      conseilsRecents: [],
    })
  })

  it('garde le record et les paires récentes d’un joueur de l’ancienne version (format 1)', () => {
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
    memoire.enregistrerReponseDuJour(JOUR, 'steak-boeuf')
    memoire.enregistrerReponseDuJour(JOUR, 'tgv-100km')
    expect(memoire.partieDuJour(JOUR)).toEqual({ reponses: ['steak-boeuf', 'tgv-100km'], score: null })
  })

  it('oublie une Partie du jour d’hier restée inachevée : elle est perdue à minuit', () => {
    const memoire = creerMemoire(stockage())
    memoire.enregistrerReponseDuJour('2026-11-19', 'steak-boeuf')
    expect(memoire.partieDuJour(JOUR)).toBeNull()
    memoire.enregistrerReponseDuJour(JOUR, 'tgv-100km')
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
    memoire.enregistrerReponseDuJour(JOUR, 'steak-boeuf')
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

  it('retient que le serveur a compté le score du jour (Rang du jour), pour ne comparer le joueur qu’aux autres', () => {
    const contenu = stockage()
    const memoire = creerMemoire(contenu)
    memoire.commencerPartieDuJour(JOUR, ['steak-boeuf>avocat'])
    memoire.terminerPartieDuJour(JOUR, 8)
    expect(memoire.partieDuJour(JOUR)?.compte).toBeUndefined()
    memoire.noterScoreCompte(JOUR)
    expect(memoire.partieDuJour(JOUR)).toEqual({ duels: ['steak-boeuf>avocat'], reponses: [], score: 8, compte: true })
    // Toujours là après un rechargement, et seulement pour ce jour-là.
    expect(creerMemoire(contenu).partieDuJour(JOUR)?.compte).toBe(true)
    memoire.noterScoreCompte('2026-11-21')
    expect(memoire.partieDuJour('2026-11-21')).toBeNull()
  })

  it('reste jouable sans stockage : rien n’est retenu, rien ne plante', () => {
    const memoire = creerMemoire(null)
    memoire.commencerPartieDuJour(JOUR, ['steak-boeuf>avocat'])
    memoire.enregistrerReponseDuJour(JOUR, 'steak-boeuf')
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

  it('gagne un Joker au 7e jour, expliqué la première fois seulement', () => {
    const memoire = creerMemoire(stockage())
    const fins = jouerTout(memoire, decembre(14))
    expect(fins[6]).toEqual({ joker: 'gagne', expliquer: true })
    expect(fins[13]).toEqual({ joker: 'gagne', expliquer: false })
    expect(fins.filter((f) => f.joker !== null)).toHaveLength(2)
    expect(memoire.serie('2026-12-14')).toMatchObject({ actuelle: 14, jokers: 2 })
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
    expect(JSON.parse(s.donnees.get(CLE_MEMOIRE)!).jokers).toBe(1)
    memoire.terminerPartieDuJour('2026-12-09', 6)
    expect(memoire.serie('2026-12-09')).toEqual({ actuelle: 8, meilleure: 8, jokers: 0, joursProteges: [] })
    expect(JSON.parse(s.donnees.get(CLE_MEMOIRE)!)).toMatchObject({ jokers: 0, joursProteges: ['2026-12-08'] })
  })

  it('garde le compte d’un jour à l’autre et d’un onglet à l’autre (tout est relu dans le stockage)', () => {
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

  it('reste jouable si le stockage tombe en panne ou refuse d’écrire', () => {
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
    expect(enregistre).toMatchObject({ version: 3, jokers: 2, meilleureSerie: 20, meilleurScore: 7 })
    expect(enregistre.joursJoues).toHaveLength(15)
    expect(enregistre.joursJoues.at(0)).toBe('2026-11-25')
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

  it('ne compte pas deux fois un Conseil revu sur le même écran (le Duel du jour qu’on revoit)', () => {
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

  it('garde le Conseil du jour noté juste avant le score (l’écran de fin s’affiche en même temps)', () => {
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
