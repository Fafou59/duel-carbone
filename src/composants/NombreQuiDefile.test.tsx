import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NombreQuiDefile } from './NombreQuiDefile.tsx'

const afficher = (actif: boolean) =>
  render(<NombreQuiDefile final="×14" enCours={(avancement) => `×${Math.round(1 + 13 * avancement)}`} actif={actif} duree={900} />)

describe("Un nombre qui défile jusqu'à sa valeur", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("garde sa valeur finale lisible dès l'apparition, et cache aux lecteurs d'écran celle qui défile", () => {
    const { container } = afficher(true)
    expect(screen.getByText('×14')).not.toHaveAttribute('aria-hidden')
    expect(screen.getByText('×1')).toHaveAttribute('aria-hidden', 'true')
    expect(container).toHaveTextContent('×14×1')
  })

  it("s'arrête sur la valeur finale seule", async () => {
    const { container } = render(<NombreQuiDefile final="×14" enCours={() => '×1'} actif duree={10} />)
    await vi.waitFor(() => expect(container).toHaveTextContent(/^×14$/))
  })

  it('montre la valeur finale tout de suite sans animation', () => {
    const { container } = afficher(false)
    expect(container).toHaveTextContent(/^×14$/)
  })
})
