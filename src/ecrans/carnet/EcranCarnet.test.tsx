import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { GESTES_CALCULES } from '../../donnees/index.ts'
import type { EtatDuCompte } from '../../navigateur/compte.ts'
import { CLE_VISITE_DU_CARNET } from '../../navigateur/carnet-visite.ts'
import { ContexteDuCompte } from '../../navigateur/invitation-compte.ts'
import { EcranCarnet } from './EcranCarnet.tsx'

const [premier, deuxieme, troisieme] = GESTES_CALCULES
const reserve = GESTES_CALCULES.find((g) => g.seulementEnDuelThematique)!

/** Ouvre la page à l'adresse donnée, avec ce Carnet et, au besoin, l'état du Compte. */
function ouvrir(
  carnet: string[],
  { ancre = '#carnet', compte = null }: { ancre?: string; compte?: EtatDuCompte | null } = {},
) {
  window.history.replaceState(null, '', ancre)
  return render(
    <ContexteDuCompte.Provider value={compte}>
      <EcranCarnet carnet={carnet} />
    </ContexteDuCompte.Provider>,
  )
}

/** Change l'ancre comme le ferait le navigateur (un lien, le bouton « Retour »). */
function allerA(ancre: string) {
  act(() => {
    window.history.replaceState(null, '', ancre)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
}

afterEach(() => window.history.replaceState(null, '', '/'))

describe('Le Carnet des Gestes (#carnet)', () => {
  it('compte les Gestes découverts sur le catalogue actuel, sans ceux qui en sont sortis', () => {
    ouvrir([premier.id, deuxieme.id, 'geste-retire-du-catalogue'])
    expect(screen.getByRole('heading', { level: 2, name: 'Carnet des gestes' })).toHaveFocus()
    expect(screen.getByText(`/${GESTES_CALCULES.length}`, { exact: false })).toHaveTextContent(
      `2/${GESTES_CALCULES.length} gestes découverts`,
    )
  })

  it('montre les Gestes découverts en boutons, et les autres en ombre, sans dire lesquels sont réservés', () => {
    const { container } = ouvrir([premier.id])
    const grille = screen.getByRole('list', { name: 'Les gestes du jeu' })
    expect(within(grille).getAllByRole('button')).toHaveLength(1)
    expect(
      within(grille).getByRole('button', {
        name: `${premier.titre}, ${premier.sousTitre}`,
      }),
    ).toBeVisible()
    // Une ombre par Geste à découvrir, sous un nom de fichier qui ne dit pas le Geste.
    const ombres = [...container.querySelectorAll<HTMLImageElement>('.carnet__tuile--ombre img')]
    expect(ombres).toHaveLength(GESTES_CALCULES.length - 1)
    expect(ombres.every((img) => /\/icones\/silhouettes\/[0-9a-f]{8}\.svg$/.test(img.src))).toBe(true)
    expect(container.innerHTML).not.toContain(reserve.id)
  })

  it('dit quoi faire quand il est encore vide', () => {
    ouvrir([])
    expect(screen.getByText(/Ton carnet est encore vide/)).toBeVisible()
  })

  it('ouvre la fiche d’un Geste découvert, et passe au suivant ou au précédent dans l’ordre du catalogue', () => {
    ouvrir([premier.id, deuxieme.id, troisieme.id])
    fireEvent.click(
      screen.getByRole('button', {
        name: `${deuxieme.titre}, ${deuxieme.sousTitre}`,
      }),
    )
    expect(window.location.hash).toBe(`#carnet/${deuxieme.id}`)
    act(() => window.dispatchEvent(new HashChangeEvent('hashchange')))

    const fiche = screen.getByRole('dialog')
    expect(within(fiche).getByRole('heading', { level: 3, name: deuxieme.titre })).toBeVisible()
    expect(within(fiche).getByText('Empreinte carbone')).toBeVisible()
    expect(within(fiche).getByText('2 / 3')).toBeVisible()
    // Pas de Conseil sur la fiche (prototype de l'issue 165), mais le lien vers l'ADEME.
    expect(within(fiche).getByRole('link', { name: /Impact C O 2|méthode/ })).toHaveAttribute(
      'href',
      deuxieme.equivalent.url,
    )

    fireEvent.click(within(fiche).getByRole('button', { name: 'Suivant ›' }))
    expect(window.location.hash).toBe(`#carnet/${troisieme.id}`)
    expect(within(fiche).getByRole('button', { name: 'Suivant ›' })).toBeDisabled()
    fireEvent.keyDown(fiche, { key: 'ArrowLeft' })
    fireEvent.keyDown(fiche, { key: 'ArrowLeft' })
    expect(window.location.hash).toBe(`#carnet/${premier.id}`)
    expect(within(fiche).getByRole('button', { name: '‹ Précédent' })).toBeDisabled()
  })

  it("n'ouvre aucune fiche pour un Geste pas encore découvert, même par l'adresse", () => {
    ouvrir([premier.id], { ancre: `#carnet/${reserve.id}` })
    expect(screen.queryByRole('dialog')).toBeNull()
    allerA(`#carnet/${premier.id}`)
    expect(screen.getByRole('dialog')).toBeVisible()
  })

  it('marque d’un point vert les Gestes découverts depuis la dernière visite, puis plus à la suivante', () => {
    localStorage.setItem(CLE_VISITE_DU_CARNET, JSON.stringify([premier.id]))
    const { unmount } = ouvrir([premier.id, deuxieme.id])
    expect(
      screen.getByRole('button', {
        name: `${deuxieme.titre}, ${deuxieme.sousTitre}, nouveau`,
      }),
    ).toBeVisible()
    expect(
      screen.getByRole('button', {
        name: `${premier.titre}, ${premier.sousTitre}`,
      }),
    ).toBeVisible()
    unmount()

    ouvrir([premier.id, deuxieme.id])
    expect(screen.queryByRole('button', { name: /, nouveau$/ })).toBeNull()
  })

  it("n'en marque aucun à la toute première visite", () => {
    ouvrir([premier.id, deuxieme.id])
    expect(screen.queryByRole('button', { name: /, nouveau$/ })).toBeNull()
  })

  it("dit, tant que l'appareil n'est connecté à aucun Compte, que le Carnet ne vit que dans ce navigateur", () => {
    const { unmount } = ouvrir([premier.id], {
      compte: { connecte: false, cleDeSite: null },
    })
    expect(screen.getByText(/ton carnet ne vit que dans ce navigateur/)).toBeVisible()
    expect(screen.getByRole('link', { name: 'Crée un compte' })).toHaveAttribute('href', '/#compte')
    // Une information, pas une invitation : pas de « Non merci ».
    expect(screen.queryByRole('button', { name: /Non merci/ })).toBeNull()
    unmount()

    ouvrir([premier.id], {
      compte: { connecte: true, adresse: 'moi@exemple.fr', cleDeSite: null },
    })
    expect(screen.queryByText(/ne vit que dans ce navigateur/)).toBeNull()
  })

  it('ne parle pas du Compte quand il est fermé', () => {
    ouvrir([premier.id], { compte: null })
    expect(screen.queryByText(/ne vit que dans ce navigateur/)).toBeNull()
  })
})
