import { describe, expect, it } from 'vitest'
import { decalerJour, jourDeParis } from './jour.ts'
import { REGLES } from './regles.ts'
import { jokersDeLancement, joursDeSuite, serieDu, terminerLeJour, type FaitsDeSerie } from './serie.ts'

const RIEN: FaitsDeSerie = { joursJoues: [], joursProteges: [], jokers: 0 }

/** Joue les jours donnés, dans l'ordre, et rend les faits obtenus. */
const jouer = (faits: FaitsDeSerie, ...jours: string[]) => jours.reduce((f, jour) => terminerLeJour(f, jour).faits, faits)

/** Les n jours qui suivent `debut`, `debut` compris. */
const aPartirDe = (debut: string, n: number) => joursDeSuite(decalerJour(debut, n - 1), n)

describe('la Série, sans Joker', () => {
  it('compte les Duels du jour terminés d’affilée, et tient jusqu’au soir du lendemain', () => {
    const faits = jouer(RIEN, '2026-12-01', '2026-12-02', '2026-12-03')
    expect(serieDu(faits, '2026-12-03').actuelle).toBe(3)
    // Le lendemain, avant de jouer : la Série est toujours là, en jeu.
    expect(serieDu(faits, '2026-12-04')).toEqual({ actuelle: 3, joursProteges: [], jokers: 0 })
  })

  it('retombe à zéro après un jour manqué, puis repart de 1', () => {
    const faits = jouer(RIEN, '2026-12-01', '2026-12-02')
    expect(serieDu(faits, '2026-12-04').actuelle).toBe(0)
    expect(serieDu(jouer(faits, '2026-12-04'), '2026-12-04').actuelle).toBe(1)
  })

  it('vaut 0 pour un joueur qui n’a jamais joué', () => {
    expect(serieDu(RIEN, '2026-12-05')).toEqual({ actuelle: 0, joursProteges: [], jokers: 0 })
  })

  it('ne compte pas deux fois le même jour', () => {
    const faits = jouer(RIEN, '2026-12-05', '2026-12-05')
    expect(faits.joursJoues).toEqual(['2026-12-05'])
    expect(serieDu(faits, '2026-12-05').actuelle).toBe(1)
  })

  it('traverse les fins de mois, d’année, et les changements d’heure', () => {
    // Le passage à l'heure d'hiver (25/10/2026) et à l'heure d'été (28/03/2027), la Saint-Sylvestre, février.
    for (const debut of ['2026-10-23', '2026-12-30', '2027-02-27', '2027-03-26']) {
      const faits = jouer(RIEN, ...aPartirDe(debut, 5))
      expect(serieDu(faits, decalerJour(debut, 4)).actuelle).toBe(5)
    }
  })
})

describe('gagner un Joker', () => {
  it('à chaque palier de 7 jours, et pas entre les deux', () => {
    const jours = aPartirDe('2026-12-01', 14)
    let faits = RIEN
    const gains = jours.map((jour) => {
      const fin = terminerLeJour(faits, jour)
      faits = fin.faits
      return fin.joker
    })
    expect(gains[6]).toBe('gagne')
    expect(gains[13]).toBe('gagne')
    expect(gains.filter((g) => g !== null)).toHaveLength(2)
    expect(faits.jokers).toBe(2)
  })

  it(`jamais plus de ${REGLES.serie.jokersMaximum} : au maximum, un palier ne donne rien`, () => {
    const fin = (faits: FaitsDeSerie, jour: string) => terminerLeJour(faits, jour)
    const avant28 = jouer(RIEN, ...aPartirDe('2026-12-01', 27))
    expect(avant28.jokers).toBe(3)
    const vingtHuitieme = fin(avant28, decalerJour('2026-12-01', 27))
    expect(vingtHuitieme.joker).toBe('maximum')
    expect(vingtHuitieme.faits.jokers).toBe(3)
  })

  it('compte le palier en jours joués : un jour protégé ne fait pas avancer la Série', () => {
    // 6 jours joués, un manqué (protégé par un Joker gardé d'avant), puis le 7e jour joué : palier atteint.
    const faits = { ...jouer(RIEN, ...aPartirDe('2026-12-01', 6)), jokers: 1 }
    const fin = terminerLeJour(faits, '2026-12-08')
    expect(serieDu(fin.faits, '2026-12-08').actuelle).toBe(7)
    expect(fin.joker).toBe('gagne')
    // Le Joker dépensé pour le 7 décembre, puis celui du palier : il en reste un.
    expect(fin.faits.jokers).toBe(1)
  })

  it('regagne un Joker si une nouvelle Série atteint 7 jours, après une Série cassée', () => {
    const premiere = jouer(RIEN, ...aPartirDe('2026-12-01', 7))
    const seconde = jouer(premiere, ...aPartirDe('2026-12-20', 7))
    expect(seconde.jokers).toBe(2)
  })
})

describe('utiliser un Joker', () => {
  // 10 jours joués (du 1er au 10 décembre), et un Joker en réserve.
  const DIX_JOURS: FaitsDeSerie = { ...jouer(RIEN, ...aPartirDe('2026-12-01', 10)), jokers: 1 }

  it('protège un jour manqué : la Série tient, sans avancer (10 joués, 1 protégé, 1 joué : 11)', () => {
    // Le 12, avant de jouer : le Joker couvre le 11, la Série de 10 est en jeu.
    expect(serieDu(DIX_JOURS, '2026-12-12')).toEqual({ actuelle: 10, joursProteges: ['2026-12-11'], jokers: 0 })
    const apres = jouer(DIX_JOURS, '2026-12-12')
    expect(apres.joursProteges).toEqual(['2026-12-11'])
    expect(apres.jokers).toBe(0)
    expect(serieDu(apres, '2026-12-12')).toEqual({ actuelle: 11, joursProteges: [], jokers: 0 })
    // Le jour protégé reste protégé : le lendemain, la Série de 11 est toujours en jeu.
    expect(serieDu(apres, '2026-12-13').actuelle).toBe(11)
  })

  it('n’est dépensé que lorsque le joueur revient jouer', () => {
    // Le 12 au matin, le Joker protège le 11 ; s'il ne joue pas le 12, il a manqué deux jours avec un seul Joker :
    // la Série est cassée, et le Joker reste.
    expect(serieDu(DIX_JOURS, '2026-12-13')).toEqual({ actuelle: 0, joursProteges: [], jokers: 1 })
    const apres = jouer(DIX_JOURS, '2026-12-13')
    expect(apres.jokers).toBe(1)
    expect(apres.joursProteges).toEqual([])
    expect(serieDu(apres, '2026-12-13').actuelle).toBe(1)
  })

  it('un par jour manqué, quand il y en a assez', () => {
    const troisJokers = { ...DIX_JOURS, jokers: 3 }
    expect(serieDu(troisJokers, '2026-12-14')).toEqual({
      actuelle: 10,
      joursProteges: ['2026-12-11', '2026-12-12', '2026-12-13'],
      jokers: 0,
    })
    const deuxJokers = { ...DIX_JOURS, jokers: 2 }
    expect(serieDu(deuxJokers, '2026-12-13')).toEqual({
      actuelle: 10,
      joursProteges: ['2026-12-11', '2026-12-12'],
      jokers: 0,
    })
  })

  it('seulement s’il sauve la Série : plus de jours manqués que de Jokers, Série à zéro, Jokers gardés', () => {
    const deuxJokers = { ...DIX_JOURS, jokers: 2 }
    expect(serieDu(deuxJokers, '2026-12-14')).toEqual({ actuelle: 0, joursProteges: [], jokers: 2 })
    const apres = jouer(deuxJokers, '2026-12-14')
    expect(apres.jokers).toBe(2)
    expect(apres.joursProteges).toEqual([])
    expect(serieDu(apres, '2026-12-14').actuelle).toBe(1)
  })

  it('ne sert à rien avec un stock vide', () => {
    const sansJoker = { ...DIX_JOURS, jokers: 0 }
    expect(serieDu(sansJoker, '2026-12-12')).toEqual({ actuelle: 0, joursProteges: [], jokers: 0 })
  })

  it('ne sert pas quand il n’y a pas de jour manqué', () => {
    expect(serieDu(DIX_JOURS, '2026-12-11')).toEqual({ actuelle: 10, joursProteges: [], jokers: 1 })
    expect(jouer(DIX_JOURS, '2026-12-11').jokers).toBe(1)
  })

  it('ne protège rien pour un joueur sans Série (aucun jour joué avant)', () => {
    expect(serieDu({ ...RIEN, jokers: 3 }, '2026-12-05')).toEqual({ actuelle: 0, joursProteges: [], jokers: 3 })
  })

  it('protège plusieurs trous au fil du temps, chacun à son tour', () => {
    let faits: FaitsDeSerie = { ...DIX_JOURS, jokers: 2 }
    faits = jouer(faits, '2026-12-12') // le 11 protégé
    faits = jouer(faits, '2026-12-14') // le 13 protégé
    expect(faits.joursProteges).toEqual(['2026-12-11', '2026-12-13'])
    expect(faits.jokers).toBe(0)
    expect(serieDu(faits, '2026-12-14').actuelle).toBe(12)
  })

  it('un jour joué l’emporte sur le même jour protégé (deux appareils réunis par le Compte)', () => {
    const faits: FaitsDeSerie = { joursJoues: ['2026-12-01', '2026-12-02'], joursProteges: ['2026-12-02'], jokers: 0 }
    expect(serieDu(faits, '2026-12-02').actuelle).toBe(2)
  })
})

describe('le changement de jour à minuit, heure de Paris', () => {
  it('le Duel de la veille terminé après minuit compte pour la veille, et la Série tient', () => {
    // Lancé le 11 décembre à 23 h 55 à Paris, terminé le 12 à 0 h 05 : il compte pour le 11.
    const lance = jourDeParis(new Date('2026-12-11T22:55:00Z'))
    const aujourdhui = jourDeParis(new Date('2026-12-11T23:05:00Z'))
    expect([lance, aujourdhui]).toEqual(['2026-12-11', '2026-12-12'])
    const faits = jouer(RIEN, ...aPartirDe('2026-12-01', 10), lance)
    expect(serieDu(faits, aujourdhui)).toEqual({ actuelle: 11, joursProteges: [], jokers: 1 })
  })

  it('à New York à 20 h, il est déjà le lendemain à Paris : le Joker couvre bien la veille de Paris', () => {
    const faits: FaitsDeSerie = { ...jouer(RIEN, ...aPartirDe('2026-12-01', 10)), jokers: 1 }
    // 12 décembre, 20 h à New York = 13 décembre, 2 h à Paris : le 11 et le 12 sont manqués, un seul Joker.
    const aujourdhui = jourDeParis(new Date('2026-12-13T01:00:00Z'))
    expect(aujourdhui).toBe('2026-12-13')
    expect(serieDu(faits, aujourdhui).actuelle).toBe(0)
  })
})

describe('à la mise en production', () => {
  it('un Joker par tranche de 7 jours de la Série en cours, 3 au plus', () => {
    expect([0, 6, 7, 13, 14, 20, 21, 28, 100].map(jokersDeLancement)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 3])
  })

  it('retrouve les jours de la Série d’avant (ils se suivent)', () => {
    expect(joursDeSuite('2027-01-02', 3)).toEqual(['2026-12-31', '2027-01-01', '2027-01-02'])
    expect(joursDeSuite('2027-01-02', 0)).toEqual([])
  })
})
