import { describe, expect, it } from 'vitest'
import type { Calendrier } from '../src/domaine/calendrier.ts'
import { joursModifies } from './verifier-calendrier.ts'

// Cinq jours, du 1er au 5 mars ; on est le 3.
const AUJOURDHUI = '2027-03-03'
const main: Calendrier = { empreinte: 'a', debut: '2027-03-01', jours: [['a>b', 'c>d'], ['e>f'], ['g>h'], ['i>j'], ['k>l']] }
const avec = (index: number, jour: string[]): Calendrier => ({ ...main, jours: main.jours.map((j, i) => (i === index ? jour : j)) })

describe('La comparaison du calendrier avec celui de main', () => {
  it('accepte un calendrier identique, même avec une autre empreinte', () => {
    expect(joursModifies(main, { ...main, empreinte: 'b' }, AUJOURDHUI)).toEqual([])
  })

  it.each([
    ['un jour passé', 0, '2027-03-01'],
    ["aujourd'hui", 2, '2027-03-03'],
    ['demain', 3, '2027-03-04'],
  ])('signale %s', (_, index, jour) => {
    expect(joursModifies(main, avec(index, ['x>y']), AUJOURDHUI)).toEqual([jour])
  })

  it('laisse changer les jours à partir d’après-demain, et le calendrier s’allonger', () => {
    const allonge = avec(4, ['x>y'])
    expect(joursModifies(main, { ...allonge, jours: [...allonge.jours, ['m>n']] }, AUJOURDHUI)).toEqual([])
  })

  it("signale un changement d'ordre : c'est celui de l'affichage", () => {
    expect(joursModifies(main, avec(0, ['c>d', 'a>b']), AUJOURDHUI)).toEqual(['2027-03-01'])
    expect(joursModifies(main, avec(0, ['b>a', 'c>d']), AUJOURDHUI)).toEqual(['2027-03-01'])
  })

  it('compare par date : un calendrier qui commence plus tard a perdu des jours', () => {
    expect(joursModifies(main, { ...main, debut: '2027-03-02', jours: main.jours.slice(1) }, AUJOURDHUI)).toEqual(['2027-03-01'])
  })

  it('signale un jour disparu à la fin, et ignore ceux que main ne couvrait pas', () => {
    expect(joursModifies(main, { ...main, jours: main.jours.slice(0, 3) }, AUJOURDHUI)).toEqual(['2027-03-04'])
    expect(joursModifies({ ...main, jours: main.jours.slice(0, 2) }, main, AUJOURDHUI)).toEqual([])
  })
})
