import { describe, expect, it } from 'vitest'
import { nomDuFichier, progressionLisible } from './progression-lisible.ts'
import { PROGRESSION_VIDE } from './progression.ts'

// Le 12 décembre 2026 à midi, heure de Paris.
const MIDI = new Date('2026-12-12T11:00:00Z')

describe('le fichier « Télécharger ma progression »', () => {
  it('dit la série, les jokers, les records et le carnet en clair, avec les titres des gestes', () => {
    const progression = {
      ...PROGRESSION_VIDE,
      partiesDuJour: [
        { jour: '2026-12-10', score: null, compteAuRang: false },
        { jour: '2026-12-11', score: 6, compteAuRang: true },
        { jour: '2026-12-12', score: 9, compteAuRang: true, reponses: { duels: ['a>b'], choix: ['a'] } },
      ],
      joursProteges: ['2026-12-01'],
      jokers: 2,
      meilleureSerieDAvant: 5,
      recordEntrainement: 7,
      carnet: ['poulet', 'geste-retire'],
    }
    const contenu = JSON.parse(progressionLisible(progression, { maintenant: MIDI, adresse: 'joueur@exemple.fr', titres: new Map([['poulet', 'Manger du poulet']]) }))
    expect(contenu.explication).toContain('le 12/12/2026')
    expect(contenu.serie).toEqual({ actuelle: 3, meilleure: 5, jokersEnReserve: 2, joursProtegesParUnJoker: ['01/12/2026'] })
    expect(contenu.records).toEqual({ entrainement: '7/10', survie: null })
    expect(contenu.duelsDuJour[0].score).toMatch(/^inconnu/)
    expect(contenu.carnet.gestes).toEqual([
      { id: 'poulet', titre: 'Manger du poulet' },
      { id: 'geste-retire', titre: null },
    ])
    // Les réponses du jour ne voyagent qu'entre l'appareil et le Compte : elles n'ont rien à faire dans ce fichier.
    expect(JSON.stringify(contenu)).not.toContain('a>b')
  })

  it('porte la date du jour à Paris dans son nom', () => {
    expect(nomDuFichier(new Date('2026-12-12T23:30:00Z'))).toBe('duel-carbone-progression-2026-12-13.json')
  })
})
