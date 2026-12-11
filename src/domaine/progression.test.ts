import { describe, expect, it } from 'vitest'
import { GESTES_CALCULES } from '../donnees/index.ts'
import { REGLES } from './regles.ts'
import {
  carnetDeDepart,
  faitsDeSerie,
  fusionnerProgressions,
  gestesDesDuels,
  lireProgression,
  offrirLeJoker,
  meilleureSerie,
  PROGRESSION_VIDE,
  type PartieDuJourTerminee,
  type Progression,
} from './progression.ts'
import { decalerJour } from './jour.ts'
import { meilleureSerieDes, serieDu, terminerLeJour, type FaitsDeSerie } from './serie.ts'

/** Une Partie du jour terminée, non comptée au Rang du jour sauf mention contraire. */
const partie = (jour: string, score: number | null, compteAuRang = false): PartieDuJourTerminee => ({ jour, score, compteAuRang })

/**
 * Trois appareils d'un même joueur, qui ont joué chacun de leur côté pendant qu'ils ne se parlaient pas (le scénario de
 * la leçon sur la synchronisation, étendu à un troisième appareil).
 */
const TELEPHONE: Progression = {
  partiesDuJour: [partie('2026-12-01', 7, true), partie('2026-12-02', 8, true)],
  joursProteges: ['2026-11-30'],
  jokers: 1,
  meilleureSerieDAvant: 12,
  recordEntrainement: 6,
  recordSurvie: 14,
  carnet: ['avion-paris-nice', 'steak-boeuf'],
}
const ORDINATEUR: Progression = {
  partiesDuJour: [partie('2026-12-02', 5), partie('2026-12-03', 9)],
  joursProteges: ['2026-12-01'],
  jokers: 2,
  meilleureSerieDAvant: 4,
  recordEntrainement: 9,
  recordSurvie: null,
  carnet: ['steak-boeuf', 'tgv-100km'],
}
const TABLETTE: Progression = {
  partiesDuJour: [partie('2026-11-29', null)],
  joursProteges: [],
  jokers: 0,
  meilleureSerieDAvant: 20,
  recordEntrainement: null,
  recordSurvie: 22,
  carnet: ['avion-paris-nice', 'pates'],
}
/** Deux jeux de réponses complets pour 10 mêmes Duels, et deux appareils qui ont fini la Partie du 3 décembre. */
const DUELS = Array.from({ length: 10 }, (_, i) => `a${i}>b${i}`)
const REPONSES_A = { duels: DUELS, choix: DUELS.map((_, i) => `a${i}`) }
const REPONSES_B = { duels: DUELS, choix: DUELS.map((_, i) => `b${i}`) }
const MONTRE: Progression = { ...PROGRESSION_VIDE, partiesDuJour: [{ ...partie('2026-12-03', 9), reponses: REPONSES_A }] }
const CONSOLE: Progression = { ...PROGRESSION_VIDE, partiesDuJour: [{ ...partie('2026-12-03', 9), reponses: REPONSES_B }] }
const APPAREILS = [TELEPHONE, ORDINATEUR, TABLETTE, MONTRE, CONSOLE, PROGRESSION_VIDE]

describe("La fusion de deux Progressions : ce qu'elle garde", () => {
  const fusion = fusionnerProgressions(TELEPHONE, ORDINATEUR)

  it("réunit les deux Carnets : un Geste découvert sur un seul appareil n'est jamais perdu", () => {
    expect(fusion.carnet).toEqual(['avion-paris-nice', 'steak-boeuf', 'tgv-100km'])
  })

  it('réunit les Parties du jour terminées des deux appareils', () => {
    expect(fusion.partiesDuJour.map((p) => p.jour)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03'])
  })

  it('pour un même jour joué sur les deux appareils, garde la Partie comptée au Rang du jour', () => {
    // Le 2 décembre : 8/10 sur le téléphone, compté au Rang du jour ; 5/10 sur l'ordinateur, pas compté.
    expect(fusion.partiesDuJour[1]).toEqual(partie('2026-12-02', 8, true))
    // Même avec un moins bon score : le score affiché reste celui des Effectifs du Rang du jour.
    const comptee = { ...PROGRESSION_VIDE, partiesDuJour: [partie('2026-12-02', 5, true)] }
    const meilleure = { ...PROGRESSION_VIDE, partiesDuJour: [partie('2026-12-02', 9)] }
    expect(fusionnerProgressions(comptee, meilleure).partiesDuJour).toEqual([partie('2026-12-02', 5, true)])
  })

  it("pour un même jour sans Rang du jour d'un côté comme de l'autre, garde le meilleur score, puis un score connu", () => {
    const a = { ...PROGRESSION_VIDE, partiesDuJour: [partie('2026-12-02', 5)] }
    const b = { ...PROGRESSION_VIDE, partiesDuJour: [partie('2026-12-02', 8)] }
    const perdu = { ...PROGRESSION_VIDE, partiesDuJour: [partie('2026-12-02', null)] }
    expect(fusionnerProgressions(a, b).partiesDuJour).toEqual([partie('2026-12-02', 8)])
    expect(fusionnerProgressions(perdu, a).partiesDuJour).toEqual([partie('2026-12-02', 5)])
  })

  it("réunit les jours protégés, mais un jour joué sur un appareil l'emporte sur le même jour protégé sur l'autre", () => {
    // Le 1er décembre est joué sur le téléphone et protégé sur l'ordinateur : il reste un jour joué.
    expect(fusion.joursProteges).toEqual(['2026-11-30'])
  })

  it('garde le plus grand nombre de Jokers', () => {
    expect(fusion.jokers).toBe(2)
  })

  it("garde le meilleur record d'Entraînement, et la meilleure Série d'avant la plus longue", () => {
    expect(fusion.recordEntrainement).toBe(9)
    expect(fusion.meilleureSerieDAvant).toBe(12)
    expect(fusionnerProgressions(TELEPHONE, TABLETTE).recordEntrainement).toBe(6)
  })

  it('garde le meilleur record de Survie (le meilleur des deux appareils)', () => {
    expect(fusion.recordSurvie).toBe(14)
    expect(fusionnerProgressions(TELEPHONE, TABLETTE).recordSurvie).toBe(22)
    expect(fusionnerProgressions(ORDINATEUR, PROGRESSION_VIDE).recordSurvie).toBeNull()
  })

  it("recalcule la vraie Série à partir des jours réunis : deux Séries qui se touchent n'en font qu'une", () => {
    // Téléphone : 30/11 protégé, 1er et 2 joués. Ordinateur : 2 et 3 joués. Ensemble : 3 jours joués d'affilée.
    expect(serieDu(faitsDeSerie(fusion), '2026-12-03').actuelle).toBe(3)
    expect(serieDu(faitsDeSerie(TELEPHONE), '2026-12-03').actuelle).toBe(2)
  })
})

describe('La fusion de deux Progressions : ses propriétés (on peut la répéter sans risque)', () => {
  it('fusionner deux fois revient à fusionner une fois : un envoi répété ne compte rien en double', () => {
    for (const a of APPAREILS)
      for (const b of APPAREILS) {
        const une = fusionnerProgressions(a, b)
        expect(fusionnerProgressions(une, b)).toEqual(une)
        expect(fusionnerProgressions(une, a)).toEqual(une)
      }
  })

  it('fusionner une Progression avec elle-même ne la change pas', () => {
    for (const a of APPAREILS) expect(fusionnerProgressions(a, a)).toEqual(a)
  })

  it("l'ordre ne compte pas : le téléphone puis l'ordinateur, ou l'inverse, donnent la même Progression", () => {
    for (const a of APPAREILS) for (const b of APPAREILS) expect(fusionnerProgressions(a, b)).toEqual(fusionnerProgressions(b, a))
  })

  it("le regroupement ne compte pas : trois appareils se réunissent dans n'importe quel ordre", () => {
    const [a, b, c] = [TELEPHONE, ORDINATEUR, TABLETTE]
    const dabord = (x: Progression, y: Progression, z: Progression) => fusionnerProgressions(fusionnerProgressions(x, y), z)
    expect(dabord(a, b, c)).toEqual(fusionnerProgressions(a, fusionnerProgressions(b, c)))
    expect(dabord(a, b, c)).toEqual(dabord(c, a, b))
    expect(dabord(a, b, c)).toEqual(dabord(b, c, a))
  })

  it('le regroupement ne compte pas non plus avec des réponses, des scores égaux et des jours différents', () => {
    for (const a of APPAREILS)
      for (const b of APPAREILS)
        for (const c of APPAREILS)
          expect(fusionnerProgressions(fusionnerProgressions(a, b), c)).toEqual(fusionnerProgressions(a, fusionnerProgressions(b, c)))
  })

  it('fusionner avec une Progression vide (un appareil neuf) ne change rien', () => {
    for (const a of APPAREILS) {
      expect(fusionnerProgressions(a, PROGRESSION_VIDE)).toEqual(a)
      expect(fusionnerProgressions(PROGRESSION_VIDE, a)).toEqual(a)
    }
  })

  it("ne perd rien : tout Geste et tout jour joué d'un appareil se retrouvent dans la fusion", () => {
    const fusion = [TELEPHONE, ORDINATEUR, TABLETTE].reduce(fusionnerProgressions)
    for (const a of [TELEPHONE, ORDINATEUR, TABLETTE]) {
      expect(fusion.carnet).toEqual(expect.arrayContaining([...a.carnet]))
      expect(fusion.partiesDuJour.map((p) => p.jour)).toEqual(expect.arrayContaining(a.partiesDuJour.map((p) => p.jour)))
    }
  })
})

describe('Les réponses de la dernière Partie du jour', () => {
  it('suivent leur Partie : la grille est celle du score retenu', () => {
    const comptee = { ...PROGRESSION_VIDE, partiesDuJour: [{ ...partie('2026-12-03', 4, true), reponses: REPONSES_B }] }
    expect(fusionnerProgressions(MONTRE, comptee).partiesDuJour).toEqual(comptee.partiesDuJour)
    // À égalité, des réponses connues valent mieux que rien (l'ordinateur a aussi fait 9 ce jour-là).
    expect(fusionnerProgressions(ORDINATEUR, MONTRE).partiesDuJour.at(-1)).toEqual(MONTRE.partiesDuJour[0])
  })

  it("disparaissent dès qu'une Partie plus récente est terminée : seul le score reste", () => {
    const lendemain = { ...PROGRESSION_VIDE, partiesDuJour: [partie('2026-12-04', 2)] }
    expect(fusionnerProgressions(MONTRE, lendemain).partiesDuJour).toEqual([partie('2026-12-03', 9), partie('2026-12-04', 2)])
  })

  it('ne se relisent que complètes et cohérentes ; sinon la Partie reste, sans elles', () => {
    const relue = (reponses: unknown) => lireProgression({ partiesDuJour: [{ ...partie('2026-12-03', 9), reponses }] }).partiesDuJour[0]
    expect(relue(REPONSES_A)).toEqual(MONTRE.partiesDuJour[0])
    const abimees = [null, 'rien', {}, { duels: DUELS }, { duels: DUELS, choix: ['a0'] }, { duels: DUELS, choix: DUELS.map(() => 'intrus') }, { duels: DUELS.map(() => 'a'), choix: DUELS.map(() => 'a') }]
    for (const reponses of abimees) expect(relue(reponses)).toEqual(partie('2026-12-03', 9))
  })

  it('acceptent tous les Gestes du catalogue (leurs identifiants passent la relecture)', () => {
    for (const { id } of GESTES_CALCULES) {
      const reponses = { duels: DUELS.map(() => `${id}>pates`), choix: DUELS.map(() => id) }
      expect(lireProgression({ partiesDuJour: [{ ...partie('2026-12-03', 9), reponses }] }).partiesDuJour[0].reponses, id).toEqual(reponses)
    }
  })
})

describe('Le Joker offert à la création du Compte', () => {
  it("s'ajoute à ceux du joueur, sans dépasser le maximum", () => {
    expect(offrirLeJoker(TELEPHONE)).toEqual({ progression: { ...TELEPHONE, jokers: 2 }, joker: 'gagne' })
    const plein = { ...TELEPHONE, jokers: REGLES.serie.jokersMaximum }
    expect(offrirLeJoker(plein)).toEqual({ progression: plein, joker: 'maximum' })
  })
})

describe('La meilleure Série, recalculée à partir des jours', () => {
  const RIEN: FaitsDeSerie = { joursJoues: [], joursProteges: [], jokers: 0 }
  const jouer = (faits: FaitsDeSerie, ...jours: string[]) => jours.reduce((f, jour) => terminerLeJour(f, jour).faits, faits)

  it('est la plus longue suite de jours joués, même si elle est finie', () => {
    const faits = jouer(RIEN, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-06', '2026-12-07')
    expect(meilleureSerieDes(faits)).toBe(3)
  })

  it('saute les jours protégés par un Joker, sans les compter', () => {
    expect(meilleureSerieDes({ joursJoues: ['2026-12-01', '2026-12-02', '2026-12-04'], joursProteges: ['2026-12-03'], jokers: 0 })).toBe(3)
  })

  it('donne la même chose que la Série au jour le jour (sans Joker en attente), sur une longue histoire', () => {
    // 60 jours d'un joueur irrégulier : il joue deux jours sur trois, puis manque parfois deux jours d'affilée.
    let faits = { ...RIEN, jokers: 1 }
    let meilleureVue = 0
    for (let i = 0; i < 60; i++) {
      const jour = decalerJour('2026-12-01', i)
      if (i % 3 === 2 || i % 11 === 0) continue
      faits = jouer(faits, jour)
      meilleureVue = Math.max(meilleureVue, serieDu(faits, jour).actuelle)
    }
    expect(meilleureSerieDes(faits)).toBe(meilleureVue)
  })

  it("garde la meilleure Série d'avant (un nombre) si elle était plus longue que celle des jours connus", () => {
    expect(meilleureSerie({ ...PROGRESSION_VIDE, meilleureSerieDAvant: 20, partiesDuJour: [partie('2026-12-01', 7)] })).toBe(20)
    expect(meilleureSerie({ ...PROGRESSION_VIDE, meilleureSerieDAvant: 0, partiesDuJour: [partie('2026-12-01', 7)] })).toBe(1)
  })
})

describe('Le Carnet de départ (une seule fois, à partir de ce que la mémoire savait déjà)', () => {
  const CALENDRIER: Record<string, string[]> = {
    '2026-12-01': ['steak-boeuf>pates', 'tgv-100km>avion-paris-nice'],
    '2026-12-02': ['lait>oeufs', 'porc>poulet'],
    '2026-12-03': ['jean>tshirt-coton', 'box>tablette'],
  }
  const duelsDuCalendrier = (jour: string) => CALENDRIER[jour] ?? null

  it("reprend les Gestes de chaque Partie du jour terminée, d'après le calendrier", () => {
    const carnet = carnetDeDepart({
      partiesDuJour: [partie('2026-12-01', 7), partie('2026-12-02', null)],
      partieRetenue: null,
      duelsDuCalendrier,
    })
    expect(carnet).toEqual(['avion-paris-nice', 'lait', 'oeufs', 'pates', 'porc', 'poulet', 'steak-boeuf', 'tgv-100km'])
  })

  it('préfère les Duels retenus par la mémoire à ceux du calendrier (le calendrier a pu changer depuis)', () => {
    const carnet = carnetDeDepart({
      partiesDuJour: [partie('2026-12-02', 8)],
      partieRetenue: { jour: '2026-12-02', duels: ['riz>quinoa'], reponses: ['riz'] },
      duelsDuCalendrier,
    })
    expect(carnet).toEqual(['quinoa', 'riz'])
  })

  it('ne reprend, de la Partie du jour en cours, que les Duels déjà révélés', () => {
    const carnet = carnetDeDepart({
      partiesDuJour: [],
      partieRetenue: { jour: '2026-12-03', reponses: ['jean'] },
      duelsDuCalendrier,
    })
    expect(carnet).toEqual(['jean', 'tshirt-coton'])
  })

  it('ignore un jour que le calendrier ne connaît pas', () => {
    expect(carnetDeDepart({ partiesDuJour: [partie('2025-01-01', 3)], partieRetenue: null, duelsDuCalendrier })).toEqual([])
  })

  it('lit les deux Gestes de chaque Duel écrit « a>b », sans doublon', () => {
    expect(gestesDesDuels(['a>b', 'b>c', 'mauvais'])).toEqual(['a', 'b', 'c', 'mauvais'])
  })
})

describe('Une Progression relue (stockage du navigateur, ou plus tard le serveur) : on ne lui fait jamais confiance', () => {
  it("rend la Progression vide pour n'importe quoi d'autre qu'un objet", () => {
    for (const brut of [null, undefined, 'texte', 12, [], true]) expect(lireProgression(brut)).toEqual(PROGRESSION_VIDE)
  })

  it('relit telle quelle une Progression bien formée', () => {
    for (const a of APPAREILS) expect(lireProgression(JSON.parse(JSON.stringify(a)))).toEqual(a)
  })

  it("écarte ce qui n'a pas la bonne forme, et ramène les nombres à ce qui est possible", () => {
    const relue = lireProgression({
      partiesDuJour: [{ jour: '2026-12-01', score: 'huit' }, { jour: 'hier', score: 3 }, 'rien', { jour: '2026-12-02', score: 40 }],
      joursProteges: ['2026-12-01', 'demain', 4],
      jokers: 12,
      meilleureSerieDAvant: -3,
      recordEntrainement: 7.6,
      recordSurvie: 'beaucoup',
      carnet: ['steak-boeuf', 'Steak Bœuf', '', 42, 'steak-boeuf', '<script>'],
    })
    expect(relue).toEqual({
      // Le jour au score illisible reste un jour joué ; le jour joué l'emporte sur le même jour protégé.
      partiesDuJour: [partie('2026-12-01', null), partie('2026-12-02', REGLES.nombreDeDuels)],
      joursProteges: [],
      jokers: REGLES.serie.jokersMaximum,
      meilleureSerieDAvant: 0,
      recordEntrainement: 7,
      recordSurvie: null,
      carnet: ['steak-boeuf'],
    })
  })

  it("accepte l'identifiant de chaque Geste du catalogue", () => {
    const tous = GESTES_CALCULES.map((g) => g.id)
    expect(lireProgression({ carnet: tous }).carnet).toHaveLength(new Set(tous).size)
  })
})
