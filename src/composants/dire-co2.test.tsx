import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { texteDit, texteVu } from '../test/texte.ts'
import { direCo2 } from './dire-co2.tsx'

describe('« CO2 » à la voix (#236)', () => {
  it("s'affiche tel quel, et se dit lettre par lettre", () => {
    render(<button type="button">{direCo2("4,2 kg CO2e selon Impact CO2, l'outil de l'ADEME")}</button>)
    const bouton = screen.getByRole('button')
    // Ce que dit un lecteur d'écran, puis ce qui se voit.
    expect(texteDit(bouton)).toBe("4,2 kg C O 2 équivalent selon Impact C O 2, l'outil de l'ADEME")
    expect(texteVu(bouton)).toBe("4,2 kg CO2e selon Impact CO2, l'outil de l'ADEME")
  })

  it("garde à la voix les lettres affichées : sous la souris, NVDA ne lit que ce qui se voit", () => {
    const { container } = render(<p>{direCo2('Impact CO2')}</p>)
    expect(container.querySelector('[aria-hidden]')).toBeNull()
  })

  it('laisse un texte sans CO2 comme il est', () => {
    const { container } = render(<p>{direCo2('Fabrication : 341 kg')}</p>)
    expect(container.innerHTML).toBe('<p>Fabrication : 341 kg</p>')
  })
})
