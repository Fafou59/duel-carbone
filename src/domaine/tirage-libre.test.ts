import { describe, expect, it } from 'vitest'
import calendrierJson from '../donnees/calendrier.json'
import { DUELS_THEMATIQUES } from '../donnees/duels-thematiques.ts'
import { CALIBRAGE, GESTES_CALCULES } from '../donnees/index.ts'
import { pairesDesDerniersJours, type Calendrier } from './calendrier.ts'
import { cleDePaire, cleDuCode, codeDuDuel } from './duel.ts'
import type { DuelTire } from './generateur.ts'
import { hasardReproductible } from './hasard.ts'
import { decalerJour } from './jour.ts'
import { tirerPartieLibre } from './tirage-libre.ts'

const CALENDRIER = calendrierJson as Calendrier
const JOUR = decalerJour(CALENDRIER.debut, 60)
const GRAINES = Array.from({ length: 150 }, (_, i) => i + 1)

const tirer = (graine: number, options: Partial<Parameters<typeof tirerPartieLibre>[0]> = {}) =>
  tirerPartieLibre({
    gestes: GESTES_CALCULES,
    thematiques: DUELS_THEMATIQUES,
    coefficients: CALIBRAGE.coefficients,
    partiesRecentes: [],
    calendrier: CALENDRIER,
    aujourdhui: JOUR,
    hasard: hasardReproductible(graine),
    ...options,
  })
const cles = (duels: DuelTire[]) => duels.map((d) => cleDePaire(d.a.id, d.b.id))

describe("le tirage d'un Entraînement ou d'une Séance", () => {
  it.each([
    ["l'Entraînement", {}],
    ['la Séance', { toujoursUnThematique: true }],
  ])("écarte le Duel du jour et ceux des jours récents (%s), sans sortir des règles du tirage", (_, options) => {
    const duJour = new Set(pairesDesDerniersJours(CALENDRIER, JOUR))
    expect(duJour.size).toBe(100)
    const parties = GRAINES.map((graine) => tirer(graine, options))
    expect(parties.flatMap(cles).filter((cle) => duJour.has(cle))).toEqual([])
    // Écarter 100 paires de plus ne vide aucune tranche : jamais de paire récente, faute de mieux.
    expect(parties.flat().filter((d) => d.niveau === 'paire-recente')).toEqual([])
  })

  it('écarte aussi les paires des dernières Parties', () => {
    const premiere = cles(tirer(1))
    for (const graine of GRAINES) {
      expect(cles(tirer(graine, { partiesRecentes: [premiere] })).filter((cle) => premiere.includes(cle))).toEqual([])
    }
  })

  it("se passe du calendrier, et écarte alors au moins les Duels du jour déjà joués sur l'appareil", () => {
    // Les Duels que cette graine donnerait : joués le matin même, ils ne doivent plus sortir.
    const joues = tirer(1, { calendrier: null }).map(codeDuDuel)
    const duels = tirer(1, { calendrier: null, duelsDuJour: joues })
    expect(duels).toHaveLength(10)
    expect(cles(duels).filter((cle) => joues.map(cleDuCode).includes(cle))).toEqual([])
  })

  it('met toujours un Duel thématique quand on le demande', () => {
    expect(GRAINES.every((graine) => tirer(graine, { toujoursUnThematique: true }).some((d) => d.thematique))).toBe(true)
    expect(GRAINES.every((graine) => tirer(graine).some((d) => d.thematique))).toBe(false)
  })

  it("à l'Entraînement, en met un après trop de Parties de suite sans", () => {
    const sans = GRAINES.map((graine) => tirer(graine)).filter((duels) => !duels.some((d) => d.thematique))
    const partiesRecentes = sans.slice(0, 3).map(cles)
    expect(GRAINES.every((graine) => tirer(graine, { partiesRecentes }).some((d) => d.thematique))).toBe(true)
  })
})
