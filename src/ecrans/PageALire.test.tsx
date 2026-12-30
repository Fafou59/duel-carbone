import { render, screen } from '@testing-library/react'
import { Suspense } from 'react'
import { describe, expect, it } from 'vitest'
import { CercleDAttente } from '../composants/CercleDAttente.tsx'
import { PageALire } from './PageALire.tsx'
import { estUnePageALire, preparerLaPage } from './pages-a-lire.ts'

const afficher = (page: 'classe' | 'groupe') =>
  render(
    <Suspense fallback={<CercleDAttente />}>
      <PageALire page={page} />
    </Suspense>,
  )

describe('PageALire : les pages à lire, chargées à part (#118)', () => {
  it('montre le cercle, sans texte, puis la page', async () => {
    const { container } = afficher('groupe')
    expect(screen.getByRole('progressbar', { name: 'La page arrive' })).toBeInTheDocument()
    expect(container).toHaveTextContent(/^$/)
    expect(await screen.findByRole('heading', { level: 2, name: 'Animer un groupe' })).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it("montre tout de suite, sans cercle, une page préparée avant le démarrage du jeu", async () => {
    await preparerLaPage('classe')
    afficher('classe')
    expect(screen.getByRole('heading', { level: 2, name: 'Faire jouer une classe' })).toBeInTheDocument()
  })

  it("n'a rien à préparer pour une page du jeu", async () => {
    expect(estUnePageALire('jeu')).toBe(false)
    await expect(preparerLaPage('jeu')).resolves.toBeUndefined()
  })
})
