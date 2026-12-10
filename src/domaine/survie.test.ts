import { describe, expect, it } from 'vitest'
import { GESTES_CALCULES } from '../donnees/index.ts'
import { DUELS_THEMATIQUES } from '../donnees/duels-thematiques.ts'
import { cleDePaire, rapport } from './duel.ts'
import type { DuelTire } from './generateur.ts'
import type { GesteCalcule } from './geste.ts'
import { hasardReproductible } from './hasard.ts'
import type { DuelDePartie } from './partie.ts'
import { REGLES } from './regles.ts'
import {
  avancerSurvie,
  codeDuDuel,
  demarrerSurvie,
  duelsDeSurvieDepuisCodes,
  envoiDeSurvie,
  lignesDeSurvie,
  difficulteDu,
  estBoss,
  palierAtteint,
  palierDu,
  reprendreSurvie,
  scoreDeSurvie,
  tirerDuelDeSurvie,
  trancheDu,
  type DuelDeSurvie,
  type TourDesBoss,
} from './survie.ts'
import type { DuelThematique } from './thematiques.ts'

const geste = (id: string, empreinte: number, champs: Partial<GesteCalcule> = {}): GesteCalcule => ({
  id,
  titre: id,
  sousTitre: '',
  justification: '',
  nature: 'objet',
  quantite: 1,
  empreinte,
  etapes: [],
  equivalent: { slug: id, nom: id, unite: 'unité', valeur: empreinte, url: '' },
  ...champs,
})

/** g0 à g69, chacun 1,1 fois plus émetteur que le précédent : chaque tranche de la courbe y a des paires. */
const RICHE = Array.from({ length: 70 }, (_, k) => geste(`g${k}`, 1.1 ** k))

const thematique = (a: string, b: string): DuelThematique => ({ a, b, titre: `${a} contre ${b}`, accroche: '…', texte: '{a} contre {b}' })
/** Des Duels thématiques de toutes les Difficultés, d'après leur Rapport (1,1 puissance l'écart des numéros). */
const FACILE = thematique('g0', 'g30') // ×17 : tranche 3
const MOYEN_1 = thematique('g0', 'g20') // ×6,7 : tranche 4
const MOYEN_2 = thematique('g0', 'g12') // ×3,1 : tranche 6
const DIFFICILE_1 = thematique('g0', 'g8') // ×2,1 : tranche 7
const DIFFICILE_2 = thematique('g1', 'g6') // ×1,6 : tranche 9
const ULTIME = thematique('g3', 'g6') // ×1,33 : tranche 10
const THEMATIQUES = [FACILE, MOYEN_1, MOYEN_2, DIFFICILE_1, DIFFICILE_2, ULTIME]
const cleDe = (t: { a: string | GesteCalcule; b: string | GesteCalcule }) =>
  typeof t.a === 'string' ? cleDePaire(t.a, t.b as string) : cleDePaire(t.a.id, (t.b as GesteCalcule).id)

/** Tire les n premiers Duels d'une Survie (comme si le joueur ne se trompait jamais). */
function tirerSurvie(n: number, options: Partial<Parameters<typeof tirerDuelDeSurvie>[0]> & { graine: number }) {
  const hasard = hasardReproductible(options.graine)
  const duels: DuelTire[] = []
  let tourDesBoss: TourDesBoss = options.tourDesBoss ?? {}
  for (let index = 0; index < n; index++) {
    const tire = tirerDuelDeSurvie({ gestes: RICHE, ...options, index, precedents: duels, tourDesBoss, hasard })
    duels.push(tire.duel)
    tourDesBoss = tire.tourDesBoss
  }
  return { duels, tourDesBoss }
}

const graines = Array.from({ length: 20 }, (_, i) => i)

describe('La Survie : Paliers, Boss et courbe', () => {
  it('compte 5 Duels puis un Boss par Palier', () => {
    expect([0, 1, 2, 3, 4, 5].map(estBoss)).toEqual([false, false, false, false, false, true])
    expect([0, 5, 6, 11, 12, 29, 30].map(palierDu)).toEqual([1, 1, 2, 2, 3, 5, 6])
  })

  it('suit la courbe en dents de scie du PRD, Boss compris', () => {
    const tranches = Array.from({ length: 30 }, (_, i) => trancheDu(i))
    expect(tranches).toEqual([1, 1, 2, 2, 3, 4, 2, 3, 3, 4, 4, 5, 4, 5, 5, 6, 6, 7, 6, 7, 7, 8, 8, 9, 7, 8, 8, 9, 9, 10])
  })

  it('répète le Palier 5 au-delà, avec un numéro de Palier qui continue de monter', () => {
    for (const repetition of [1, 2, 10]) {
      const debut = (4 + repetition) * 6
      expect(Array.from({ length: 6 }, (_, i) => trancheDu(debut + i))).toEqual([7, 8, 8, 9, 9, 10])
      expect(palierDu(debut)).toBe(5 + repetition)
    }
  })

  it('donne à chaque Duel la Difficulté de sa tranche', () => {
    expect([0, 3, 5, 17, 29].map(difficulteDu)).toEqual(['facile', 'facile', 'moyen', 'difficile', 'ultime'])
  })
})

describe('La Survie : le tirage des Duels', () => {
  it('tire chaque Duel dans la tranche de sa place, Boss au hasard compris', () => {
    for (const graine of graines) {
      const { duels } = tirerSurvie(36, { graine, probabiliteBossThematique: 0 })
      duels.forEach((duel, i) => {
        const { min, max } = REGLES.tranchesParDuel[trancheDu(i) - 1]
        expect(rapport(duel)).toBeGreaterThanOrEqual(min)
        expect(rapport(duel)).toBeLessThan(max)
        expect(duel.difficulte).toBe(difficulteDu(i))
        expect(duel.niveau).toBe('regle')
      })
    }
  })

  it('ne tire jamais deux fois la même paire dans une Survie', () => {
    for (const graine of graines) {
      const cles = tirerSurvie(60, { graine }).duels.map(cleDe)
      expect(new Set(cles).size).toBe(cles.length)
    }
  })

  it("prend la paire la plus proche quand la tranche n'en a plus", () => {
    // Une seule paire au Duel 1 (tranche ×80 à ×500) : g0/g50 (×117). Le Duel 2, de la même tranche, s'en écarte.
    const gestes = [geste('g0', 1), geste('g50', 117), geste('g1', 1.8)]
    const hasard = hasardReproductible(3)
    const premier = tirerDuelDeSurvie({ index: 0, precedents: [], gestes, hasard }).duel
    const second = tirerDuelDeSurvie({ index: 1, precedents: [premier], gestes, hasard }).duel
    expect(cleDe(premier)).toBe(cleDePaire('g0', 'g50'))
    expect(second.niveau).toBe('tranche-voisine')
    expect(cleDe(second)).not.toBe(cleDePaire('g0', 'g50'))
  })

  it("ne tire jamais au hasard la paire d'un Duel thématique, ni un Geste réservé", () => {
    const reserve = geste('reserve', 1.1 ** 10, { seulementEnDuelThematique: true })
    const cles = new Set(THEMATIQUES.map(cleDe))
    for (const graine of graines) {
      const { duels } = tirerSurvie(36, { graine, gestes: [...RICHE, reserve], thematiques: THEMATIQUES, probabiliteBossThematique: 0 })
      for (const duel of duels) {
        expect(cles.has(cleDe(duel))).toBe(false)
        expect([duel.a.id, duel.b.id]).not.toContain('reserve')
      }
    }
  })

  it("tient compte des Coefficients d'équilibrage", () => {
    // g0 n'a d'adversaires au Duel 1 que g46 à g65 ; avec un coefficient énorme, il est presque toujours tiré.
    const avec = (coefficients: Record<string, number>) =>
      graines.filter((graine) => {
        const { duel } = tirerDuelDeSurvie({ index: 0, precedents: [], gestes: RICHE, coefficients, hasard: hasardReproductible(graine) })
        return [duel.a.id, duel.b.id].includes('g0')
      }).length
    expect(avec({ g0: 1_000_000 })).toBe(graines.length)
    expect(avec({})).toBeLessThan(graines.length / 2)
  })

  it('place le Geste qui émet le plus tantôt à gauche, tantôt à droite', () => {
    const aGauche = graines.map((graine) => tirerSurvie(1, { graine }).duels[0]).filter((d) => d.a.empreinte > d.b.empreinte)
    expect(aGauche.length).toBeGreaterThan(0)
    expect(aGauche.length).toBeLessThan(graines.length)
  })
})

describe('La Survie : le Boss thématique', () => {
  const boss = (index: number, tourDesBoss: TourDesBoss = {}, graine = 1, precedents: DuelDePartie[] = []) =>
    tirerDuelDeSurvie({ index, precedents, gestes: RICHE, thematiques: THEMATIQUES, tourDesBoss, probabiliteBossThematique: 1, hasard: hasardReproductible(graine) })

  it('est moyen ou difficile aux Paliers 1 et 2, difficile ou ultime ensuite, jamais facile', () => {
    for (const graine of graines) {
      expect([MOYEN_1, MOYEN_2, DIFFICILE_1, DIFFICILE_2].map(cleDe)).toContain(cleDe(boss(5, {}, graine).duel))
      expect([MOYEN_1, MOYEN_2, DIFFICILE_1, DIFFICILE_2].map(cleDe)).toContain(cleDe(boss(11, {}, graine).duel))
      for (const index of [17, 23, 29, 35]) {
        expect([DIFFICILE_1, DIFFICILE_2, ULTIME].map(cleDe)).toContain(cleDe(boss(index, {}, graine).duel))
      }
    }
  })

  it('garde sa Difficulté, son titre, son accroche et son texte rédigé', () => {
    const { duel } = boss(17)
    expect(duel.niveau).toBe('thematique')
    expect(['difficile', 'ultime']).toContain(duel.difficulte)
    expect(duel.thematique?.titre).toMatch(/contre/)
    expect(duel.thematique?.texte).not.toContain('{a}')
  })

  it("n'apparaît jamais hors du Boss", () => {
    const cles = new Set(THEMATIQUES.map(cleDe))
    const { duels } = tirerSurvie(36, { graine: 4, thematiques: THEMATIQUES, probabiliteBossThematique: 1 })
    duels.forEach((duel, i) => expect(cles.has(cleDe(duel))).toBe(estBoss(i)))
  })

  it('passe chacun à son tour dans son groupe, puis recommence sans reprendre aussitôt le dernier', () => {
    let tour: TourDesBoss = {}
    const sortis: string[] = []
    for (let n = 0; n < 9; n++) {
      const tire = boss(17, tour, n)
      sortis.push(cleDe(tire.duel))
      tour = tire.tourDesBoss
    }
    const groupe = [DIFFICILE_1, DIFFICILE_2, ULTIME].map(cleDe)
    expect([...sortis.slice(0, 3)].sort()).toEqual([...groupe].sort())
    expect([...sortis.slice(3, 6)].sort()).toEqual([...groupe].sort())
    expect(sortis[3]).not.toBe(sortis[2])
    expect(sortis[6]).not.toBe(sortis[5])
    // Le tour de l'autre groupe n'a pas bougé.
    expect(tour['moyen-difficile']).toBeUndefined()
    expect(tour['difficile-ultime']).toEqual(sortis.slice(6))
  })

  it("évite un Duel thématique déjà joué dans la Survie s'il en reste un autre", () => {
    const dejaJoue = { a: RICHE[0], b: RICHE[8] } // DIFFICILE_1
    for (const graine of graines) {
      // Nouveau cycle (tout le groupe est passé, ULTIME en dernier) : DIFFICILE_1 et DIFFICILE_2 sont possibles.
      const tour = { 'difficile-ultime': [cleDe(DIFFICILE_1), cleDe(DIFFICILE_2), cleDe(ULTIME)] }
      expect(cleDe(boss(17, tour, graine, [dejaJoue]).duel)).toBe(cleDe(DIFFICILE_2))
    }
  })

  it('laisse place à un Boss au hasard quand son groupe est vide', () => {
    const { duel, tourDesBoss } = tirerDuelDeSurvie({
      index: 17,
      precedents: [],
      gestes: RICHE,
      thematiques: [FACILE, MOYEN_1],
      probabiliteBossThematique: 1,
      hasard: hasardReproductible(1),
    })
    expect(duel.niveau).toBe('regle')
    expect(tourDesBoss).toEqual({})
  })

  it('est un Duel thématique 4 fois sur 10 environ', () => {
    const hasard = hasardReproductible(9)
    let thematiques = 0
    const essais = 2000
    for (let n = 0; n < essais; n++) {
      const { duel } = tirerDuelDeSurvie({ index: 5, precedents: [], gestes: RICHE, thematiques: THEMATIQUES, hasard })
      if (duel.thematique) thematiques++
    }
    expect(thematiques / essais).toBeCloseTo(REGLES.survie.probabiliteBossThematique, 1)
  })

  it('choisit, dans le vrai catalogue, parmi des groupes de Duels thématiques bien remplis', () => {
    const tirer = (index: number) =>
      new Set(
        graines.map((graine) =>
          cleDe(
            tirerDuelDeSurvie({
              index,
              precedents: [],
              gestes: GESTES_CALCULES,
              thematiques: DUELS_THEMATIQUES,
              probabiliteBossThematique: 1,
              hasard: hasardReproductible(graine),
            }).duel,
          ),
        ),
      )
    const robinet = cleDePaire('eau-bouteille', 'eau-robinet')
    expect(tirer(5).size).toBeGreaterThanOrEqual(8)
    expect(tirer(5).has(robinet)).toBe(false)
    expect(tirer(17).size).toBeGreaterThanOrEqual(8)
  })
})

describe('La Survie en cours : fin à la première erreur, score', () => {
  const duel = (a: number, b: number): DuelDeSurvie => ({ a: RICHE[a], b: RICHE[b], difficulte: 'facile' })
  const D1 = duel(0, 60)
  const D2 = duel(1, 50)
  const D3 = duel(2, 40)

  it('enchaîne les Duels tant que les réponses sont bonnes', () => {
    let etat = demarrerSurvie(D1)
    etat = avancerSurvie(etat, { type: 'choisir', idGeste: 'g60' })
    expect(etat.phase).toBe('revelation')
    etat = avancerSurvie(etat, { type: 'suivant', duel: D2 })
    expect(etat.phase).toBe('duel')
    expect(etat.duels).toEqual([D1, D2])
    expect(scoreDeSurvie(etat)).toBe(1)
  })

  it('finit à la première erreur, sans seconde chance', () => {
    let etat = demarrerSurvie(D1)
    etat = avancerSurvie(etat, { type: 'choisir', idGeste: 'g60' })
    etat = avancerSurvie(etat, { type: 'suivant', duel: D2 })
    etat = avancerSurvie(etat, { type: 'choisir', idGeste: 'g1' })
    expect(etat.reponses.at(-1)?.bonne).toBe(false)
    etat = avancerSurvie(etat, { type: 'suivant', duel: D3 })
    expect(etat.phase).toBe('fin')
    expect(etat.duels).toEqual([D1, D2])
    expect(scoreDeSurvie(etat)).toBe(1)
  })

  it('ignore les actions hors de propos', () => {
    const debut = demarrerSurvie(D1)
    expect(avancerSurvie(debut, { type: 'choisir', idGeste: 'g7' })).toBe(debut)
    expect(avancerSurvie(debut, { type: 'suivant', duel: D2 })).toBe(debut)
    const revele = avancerSurvie(debut, { type: 'choisir', idGeste: 'g60' })
    expect(avancerSurvie(revele, { type: 'choisir', idGeste: 'g0' })).toBe(revele)
    // Après une bonne réponse, il faut le Duel suivant pour avancer.
    expect(avancerSurvie(revele, { type: 'suivant' })).toBe(revele)
  })

  it('déduit le Palier atteint du score : celui du Duel où le joueur est tombé', () => {
    expect([0, 5, 6, 12, 17, 24, 30].map(palierAtteint)).toEqual([1, 1, 2, 3, 3, 5, 6])
  })
})

describe('Reprendre une Survie interrompue', () => {
  const duel = (a: number, b: number): DuelDeSurvie => ({ a: RICHE[a], b: RICHE[b], difficulte: 'facile' })
  const DUELS = [duel(0, 60), duel(1, 50), duel(2, 40)]

  it('repart du même Duel, le dernier gardé', () => {
    const etat = reprendreSurvie(DUELS, ['g60', 'g50'])
    expect(etat?.phase).toBe('duel')
    expect(etat?.duels).toEqual(DUELS)
    expect(scoreDeSurvie(etat!)).toBe(2)
  })

  it("reste sur la révélation si le Duel suivant n'avait pas encore été tiré", () => {
    const etat = reprendreSurvie(DUELS.slice(0, 2), ['g60', 'g50'])
    expect(etat?.phase).toBe('revelation')
  })

  it('finit la Survie si la dernière réponse était fausse', () => {
    const etat = reprendreSurvie(DUELS, ['g60', 'g1'])
    expect(etat?.phase).toBe('fin')
    expect(scoreDeSurvie(etat!)).toBe(1)
  })

  it("s'arrête à une réponse qui ne correspond pas à son Duel (mémoire abîmée)", () => {
    const etat = reprendreSurvie(DUELS, ['g60', 'g99', 'g40'])
    expect(etat?.phase).toBe('duel')
    expect(etat?.reponses).toHaveLength(1)
  })

  it('ne reprend rien sans Duel', () => {
    expect(reprendreSurvie([], [])).toBeNull()
  })
})

describe('La Survie gardée par la mémoire, puis relue', () => {
  it("retrouve les Duels, la Difficulté de leur place et les textes d'un Boss thématique", () => {
    const t = DUELS_THEMATIQUES.find((d) => d.titre === 'Poisson ou viande ?')!
    // Cinq Duels ordinaires, puis le Boss thématique du Palier 1.
    const codes = [...Array.from({ length: 5 }, () => 'steak-boeuf>pates'), `${t.a}>${t.b}`]
    const duels = duelsDeSurvieDepuisCodes(codes, GESTES_CALCULES, DUELS_THEMATIQUES)
    expect(duels[0].difficulte).toBe('facile')
    expect(duels[5].thematique?.titre).toBe('Poisson ou viande ?')
    expect(duels[5].difficulte).toBe('difficile')
    expect(duels.map(codeDuDuel)).toEqual(codes)
  })

  it('refuse une Survie dont un Geste a quitté le catalogue', () => {
    expect(() => duelsDeSurvieDepuisCodes(['geste-disparu>pates'], GESTES_CALCULES, [])).toThrow()
  })

  it('donne au Récapitulatif la Difficulté de chaque Duel dans la courbe de la Survie', () => {
    const duel = (a: number, b: number, difficulte: 'facile' | 'moyen'): DuelDeSurvie => ({ a: RICHE[a], b: RICHE[b], difficulte })
    let etat = demarrerSurvie(duel(0, 60, 'facile'))
    etat = avancerSurvie(etat, { type: 'choisir', idGeste: 'g60' })
    etat = avancerSurvie(etat, { type: 'suivant', duel: duel(1, 10, 'moyen') })
    etat = avancerSurvie(etat, { type: 'choisir', idGeste: 'g1' })
    etat = avancerSurvie(etat, { type: 'suivant' })
    const lignes = lignesDeSurvie(etat)
    expect(lignes.map((l) => [l.numero, l.difficulte, l.bonne])).toEqual([
      [1, 'facile', true],
      [2, 'moyen', false],
    ])
  })
})

describe("Les réponses de la Survie envoyées pour le Taux d'erreur", () => {
  const codes = Array.from({ length: 25 }, (_, k) => `g${k}>g${k + 30}`)
  const reponses = (n: number) => codes.slice(0, n).map((code) => code.split('>')[1])

  it('envoie les 10 derniers Duels à chaque dizaine, et rien entre deux', () => {
    expect(envoiDeSurvie(codes, reponses(9), false)).toBeNull()
    expect(envoiDeSurvie(codes, reponses(10), false)).toEqual({ duels: codes.slice(0, 10), choix: reponses(10) })
    expect(envoiDeSurvie(codes, reponses(14), false)).toBeNull()
    expect(envoiDeSurvie(codes, reponses(20), false)).toEqual({ duels: codes.slice(10, 20), choix: reponses(20).slice(10) })
  })

  it("à la fin, envoie seulement ce qui ne l'a pas encore été", () => {
    expect(envoiDeSurvie(codes, reponses(1), true)).toEqual({ duels: codes.slice(0, 1), choix: reponses(1) })
    expect(envoiDeSurvie(codes, reponses(23), true)).toEqual({ duels: codes.slice(20, 23), choix: reponses(23).slice(20) })
    // Tombé pile au 20e Duel : la dizaine part une seule fois.
    expect(envoiDeSurvie(codes, reponses(20), true)).toEqual({ duels: codes.slice(10, 20), choix: reponses(20).slice(10) })
    expect(envoiDeSurvie(codes, [], true)).toBeNull()
  })
})
