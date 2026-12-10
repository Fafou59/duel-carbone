import { describe, expect, it } from 'vitest'
import { CALIBRAGE, GESTES_CALCULES } from '../donnees/index.ts'
import { DUELS_THEMATIQUES } from '../donnees/duels-thematiques.ts'
import { jalonsDeSurvie, partDesSurviesParScore, reussiteEstimee } from './survie-simulation.ts'

describe('La réussite estimée selon le Rapport', () => {
  it('retrouve la réussite lissée au milieu des tranches du PRD (98 % au Duel 1, 60 % au Duel 10)', () => {
    expect(reussiteEstimee(200)).toBeCloseTo(0.98, 2)
    expect(reussiteEstimee(1.37)).toBeCloseTo(0.6, 2)
  })
})

describe('La courbe de la Survie face aux jalons du calibrage (PRD, section 4)', () => {
  // Avec le vrai catalogue et le vrai tirage. Un écart ici veut dire qu'un changement du catalogue ou des règles a
  // déplacé la courbe : npm run simuler:survie donne le détail, puis retoucher REGLES.survie et le PRD ensemble.
  const jalons = jalonsDeSurvie(
    partDesSurviesParScore({
      gestes: GESTES_CALCULES,
      thematiques: DUELS_THEMATIQUES,
      coefficients: CALIBRAGE.coefficients,
      survies: 300,
      duelsParSurvie: 31,
      graine: 2026,
    }),
  )

  it('3 Survies sur 4 atteignent le premier Boss, une sur deux environ le bat', () => {
    expect(jalons.premierBossAtteint).toBeGreaterThan(0.73)
    expect(jalons.premierBossAtteint).toBeLessThan(0.79)
    expect(jalons.premierBossBattu).toBeGreaterThan(0.55)
    expect(jalons.premierBossBattu).toBeLessThan(0.61)
  })

  it('21 % atteignent le Palier 3, 1 sur 30 le Palier 4', () => {
    expect(jalons.palier3Atteint).toBeGreaterThan(0.18)
    expect(jalons.palier3Atteint).toBeLessThan(0.24)
    expect(1 / jalons.palier4Atteint).toBeGreaterThan(20)
    expect(1 / jalons.palier4Atteint).toBeLessThan(45)
  })

  it('le Palier 5 reste un exploit : 1 Survie sur 350 environ', () => {
    expect(1 / jalons.palier5Atteint).toBeGreaterThan(200)
    expect(1 / jalons.palier5Atteint).toBeLessThan(600)
    expect(1 / jalons.premierTourDuPalier5Boucle).toBeGreaterThan(2500)
  })

  it('la Survie médiane fait 7 Duels, et 1 sur 10 en gagne 15 environ', () => {
    expect(jalons.scoreMedian).toBe(7)
    expect(jalons.scoreDu1Sur10).toBeGreaterThanOrEqual(14)
    expect(jalons.scoreDu1Sur10).toBeLessThanOrEqual(16)
  })
})
