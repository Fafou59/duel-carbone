import { describe, expect, it } from 'vitest'
import { boiteDe } from './compte.ts'

describe('boiteDe : la boîte mail derrière une adresse', () => {
  it.each([
    ['lea@exemple.fr', 'lea@exemple.fr'],
    ['lea+jeux@exemple.fr', 'lea@exemple.fr'],
    ['lea+a+b@exemple.fr', 'lea@exemple.fr'],
    // Rien avant le « + » : ce n'est pas un ajout à un nom, on garde l'adresse entière.
    ['+jeux@exemple.fr', '+jeux@exemple.fr'],
    // Les points, eux, comptent : chez beaucoup d'hébergeurs, ils désignent une autre personne.
    ['l.ea@exemple.fr', 'l.ea@exemple.fr'],
  ])('%s → %s', (adresse, boite) => expect(boiteDe(adresse)).toBe(boite))
})
