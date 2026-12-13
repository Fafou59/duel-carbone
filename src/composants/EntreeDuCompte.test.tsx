import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { EtatDuCompte } from '../navigateur/compte.ts'
import { EntreeDuCompte } from './EntreeDuCompte.tsx'

const afficher = (compte: EtatDuCompte | null, relie = false, surLaPage = false) =>
  render(<EntreeDuCompte compte={compte} relie={relie} surLaPage={surLaPage} />)

describe("L'entrée du Compte facultatif, en haut à droite (ADR 0009)", () => {
  it("n'apparaît pas tant que le serveur n'a pas dit le Compte ouvert (fermé en production, ou hors ligne)", () => {
    afficher(null)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('ni quand aucun Code ne peut être demandé (pas de clé de Turnstile)', () => {
    afficher({ connecte: false, cleDeSite: null })
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('« Retrouver ma progression », un lien vers #compte, avec une icône muette', () => {
    afficher({ connecte: false, cleDeSite: 'cle' })
    const lien = screen.getByRole('link', { name: 'Retrouver ma progression' })
    expect(lien).toHaveAttribute('href', '/#compte')
    expect(lien.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(lien).not.toHaveClass('entree-compte--connecte')
  })

  it("« Mon compte » une fois l'appareil connecté, dans une pilule pleine", () => {
    afficher({ connecte: true, adresse: 'joueur@exemple.fr', cleDeSite: 'cle' })
    expect(screen.getByRole('link', { name: 'Mon compte' })).toHaveClass('entree-compte--connecte')
  })

  it("hors ligne, sur un appareil relié à un Compte : « Mon compte » reste (sa disparition ferait croire à une déconnexion)", () => {
    afficher(null, true)
    expect(screen.getByRole('link', { name: 'Mon compte' })).toBeInTheDocument()
  })

  it("sur la page du Compte, le dit aux lecteurs d'écran", () => {
    afficher({ connecte: false, cleDeSite: 'cle' }, false, true)
    expect(screen.getByRole('link', { name: 'Retrouver ma progression' })).toHaveAttribute('aria-current', 'page')
  })
})
