import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EntreeDuCarnet, NouveauxGestes } from './CartesDuCarnet.tsx'

const CARNET = { decouverts: 47, total: 132 }

describe("L'entrée du Carnet sur l'accueil (issue 208)", () => {
  it('mène au Carnet et dit combien de gestes sont découverts', () => {
    render(<EntreeDuCarnet carnet={CARNET} />)
    const entree = screen.getByRole('link', { name: /Carnet des gestes/ })
    expect(entree).toHaveAttribute('href', '/#carnet')
    expect(entree).toHaveTextContent('47 / 132 découverts')
  })

  it("n'apparaît pas tant qu'aucun geste n'est découvert", () => {
    const { container } = render(<EntreeDuCarnet carnet={{ decouverts: 0, total: 132 }} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('La carte des nouveaux Gestes en fin de Partie (issue 208)', () => {
  it('dit combien la Partie en a fait découvrir, au singulier comme au pluriel', () => {
    const { rerender } = render(<NouveauxGestes gestes={['pates']} carnet={CARNET} />)
    expect(screen.getByRole('link', { name: /^1 nouveau geste dans ton carnet/ })).toHaveTextContent('Voir mon carnet (47/132)')
    rerender(<NouveauxGestes gestes={['pates', 'riz', 'poulet']} carnet={CARNET} />)
    expect(screen.getByRole('link', { name: /^3 nouveaux gestes dans ton carnet/ })).toHaveAttribute('href', '/#carnet')
  })

  it('montre 5 icônes au plus, puis « +n »', () => {
    const gestes = ['pates', 'riz', 'poulet', 'porc', 'lait', 'oeufs', 'quinoa']
    const { container } = render(<NouveauxGestes gestes={gestes} carnet={CARNET} />)
    expect(container.querySelectorAll('.nouveaux-gestes__icones img')).toHaveLength(5)
    expect(container.querySelector('.nouveaux-gestes__reste')).toHaveTextContent('+2')
  })

  it("ne montre rien quand la Partie n'a fait découvrir aucun geste", () => {
    const { container } = render(<NouveauxGestes gestes={[]} carnet={CARNET} />)
    expect(container).toBeEmptyDOMElement()
  })
})
