import { describe, expect, it } from 'vitest'
import { enDuels, messageDeFinDeSurvie, PHRASES_DE_PALIER, phrasesDuPalier, texteDuRecord } from './survie-phrases.ts'

describe('Les textes de la Survie', () => {
  it('a des phrases pour chaque Palier qui commence, le Palier 6 valant pour tous les suivants', () => {
    for (const palier of [2, 3, 4, 5, 6]) expect(phrasesDuPalier(palier).length).toBeGreaterThan(0)
    expect(phrasesDuPalier(9)).toBe(PHRASES_DE_PALIER[6])
    expect(phrasesDuPalier(4)).toContain('Ce tombeau sera votre tombeau.')
  })

  it('dit où le joueur est tombé : avant le premier Boss, sur la route du Boss, ou face au Boss', () => {
    expect(messageDeFinDeSurvie(0)).toBe('Tombé avant le premier Boss, au Duel 1. La prochaine sera la bonne !')
    expect(messageDeFinDeSurvie(5)).toBe('Le Boss du Palier 1 a eu raison de toi.')
    expect(messageDeFinDeSurvie(9)).toBe('Tombé au Duel 4 du Palier 2, sur la route du Boss.')
    expect(messageDeFinDeSurvie(17)).toBe('Le Boss du Palier 3 a eu raison de toi.')
  })

  it('écrit le record avec son Palier, au singulier comme au pluriel', () => {
    expect(texteDuRecord(17)).toBe("17 Duels d'affilée, Palier 3")
    expect(texteDuRecord(1)).toBe("1 Duel d'affilée, Palier 1")
    expect(enDuels(0)).toBe('0 Duel')
  })
})
