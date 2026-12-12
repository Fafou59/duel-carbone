import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SuiviSurvie } from './SuiviSurvie.tsx'

/** Les segments de la barre du Palier, avec leurs classes. */
const segments = (conteneur: HTMLElement) => [...conteneur.querySelectorAll('.survie__barre > li')]
const afficher = (index: number, record: number | null = null) =>
  render(<SuiviSurvie index={index} score={index} record={record} thematique={false} refPosition={null} />).container

describe('La barre du Palier en cours, pendant la Survie', () => {
  it('a 6 segments sur toute la largeur, comme une Partie : 5 Duels, puis le Boss en or', () => {
    const conteneur = afficher(8)
    const barre = conteneur.querySelector('.survie__barre')
    expect(barre).toHaveClass('progression')
    const liste = segments(conteneur)
    expect(liste).toHaveLength(6)
    expect(liste[5]).toHaveClass('survie__segment-boss')
    expect(liste.slice(0, 5).every((li) => /difficulte--/.test(li.className))).toBe(true)
  })

  it('marque le Duel en cours, garde les suivants en retrait, et remplit seulement le segment en cours', () => {
    // Index 8 : le 3e Duel du Palier 2.
    const liste = segments(afficher(8))
    expect(liste[2]).toHaveClass('progression__segment--courant', 'progression__segment--remplit')
    expect(liste.filter((li) => li.classList.contains('progression__segment--a-venir'))).toHaveLength(3)
    expect(liste.filter((li) => li.classList.contains('progression__segment--remplit'))).toHaveLength(1)
  })

  it("s'allume segment après segment au premier Duel d'un Palier", () => {
    const liste = segments(afficher(6))
    expect(liste.every((li) => li.classList.contains('progression__segment--allume'))).toBe(true)
    expect(liste.map((li) => (li as HTMLElement).style.animationDelay)).toEqual(['0ms', '90ms', '180ms', '270ms', '360ms', '450ms'])
  })

  it("plante le drapeau 🏁 sur le Duel qui battrait le record, s'il reste à jouer dans ce Palier", () => {
    // Record de 9 : le 10e Duel (index 9, 4e du Palier 2) le bat.
    const avecDrapeau = afficher(7, 9)
    expect(segments(avecDrapeau)[3]).toHaveTextContent('🏁')
    expect(avecDrapeau.querySelector('.survie__barre')).toHaveClass('survie__barre--drapeau')
    // Déjà dépassé, ou dans un autre Palier : pas de drapeau.
    expect(afficher(10, 9).querySelector('.survie__barre')).not.toHaveTextContent('🏁')
    expect(afficher(1, 9).querySelector('.survie__barre')).not.toHaveTextContent('🏁')
  })
})
