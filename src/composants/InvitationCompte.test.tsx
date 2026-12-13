import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { GESTES_CALCULES } from '../donnees/index.ts'
import { plusEmetteur, moinsEmetteur } from '../domaine/duel.ts'
import { genererPartie } from '../domaine/generateur.ts'
import { hasardReproductible } from '../domaine/hasard.ts'
import { avancer, demarrerPartie } from '../domaine/partie.ts'
import { recapitulatif } from '../domaine/recapitulatif.ts'
import { EcranFin } from '../ecrans/EcranFin.tsx'
import type { EtatDuCompte } from '../navigateur/compte.ts'
import {
  CLE_INVITATION_AU_COMPTE,
  ContexteDuCompte,
  ecarterInvitationAuCompte,
  invitationAuCompteAProposer,
  noterInvitationAuCompteVue,
} from '../navigateur/invitation-compte.ts'
import type { Situation } from '../navigateur/installation.ts'
import { AvertissementIphone, GuideInstallation } from './InvitationInstallation.tsx'
import { InvitationCompte } from './InvitationCompte.tsx'

/**
 * L'invitation à créer un Compte (ADR 0009, « Les droits et les invitations ») : à la fin du Duel du jour quand la
 * série atteint 3 jours (une fois), à la fin d'une Survie qui bat le record (à chaque fois), jusqu'à « Non merci » ;
 * et l'avertissement avant d'installer le jeu sur iPhone. Jamais si le Compte est fermé ou l'appareil connecté.
 */

const SANS_COMPTE: EtatDuCompte = { connecte: false, cleDeSite: null }
const CONNECTE: EtatDuCompte = { connecte: true, adresse: 'joueur@exemple.fr', cleDeSite: null }

const avecLeCompte = (etat: EtatDuCompte | null, enfant: ReactNode) => (
  <ContexteDuCompte.Provider value={etat}>{enfant}</ContexteDuCompte.Provider>
)

const DUELS = genererPartie({ gestes: GESTES_CALCULES, hasard: hasardReproductible(3) })
let etatDeLaPartie = demarrerPartie(DUELS)
DUELS.forEach((duel, i) => {
  const idGeste = (i < 7 ? plusEmetteur(duel) : moinsEmetteur(duel)).id
  etatDeLaPartie = avancer(avancer(etatDeLaPartie, { type: 'choisir', idGeste }), { type: 'suivant' })
})
const LIGNES = recapitulatif(etatDeLaPartie)

const finDuDuelDuJour = (etat: EtatDuCompte | null, serie: number, jokers = 0) =>
  render(
    avecLeCompte(
      etat,
      <EcranFin lignes={LIGNES} score={7} total={10} onRejouer={() => {}} partieDuJour={{ numero: 12, serie, jokers }} />,
    ),
  )

const invitationDuJour = () => screen.queryByRole('region', { name: 'Ne perds pas ta série' })

describe("Ce que l'appareil retient des invitations", () => {
  it("celle du Duel du jour ne revient pas une fois vue ; celle de la Survie, si ; « Non merci » arrête les deux", () => {
    const stockage = window.localStorage
    expect(invitationAuCompteAProposer(stockage, 'duJour')).toBe(true)
    noterInvitationAuCompteVue(stockage, 'duJour')
    noterInvitationAuCompteVue(stockage, 'survie')
    expect(invitationAuCompteAProposer(stockage, 'duJour')).toBe(false)
    expect(invitationAuCompteAProposer(stockage, 'survie')).toBe(true)
    ecarterInvitationAuCompte(stockage)
    expect(invitationAuCompteAProposer(stockage, 'survie')).toBe(false)
  })

  it('un stockage absent, illisible ou qui refuse d’écrire ne casse rien', () => {
    expect(invitationAuCompteAProposer(null, 'duJour')).toBe(true)
    window.localStorage.setItem(CLE_INVITATION_AU_COMPTE, '{pas du json')
    expect(invitationAuCompteAProposer(window.localStorage, 'duJour')).toBe(true)
    const plein = { getItem: () => null, setItem: () => { throw new Error('plein') } }
    expect(() => ecarterInvitationAuCompte(plein)).not.toThrow()
  })
})

describe('La carte « Ne perds pas ta série »', () => {
  it('compte son affichage, ouvre « Retrouver ma progression », et promet le joker sous le maximum', () => {
    const mesurer = vi.fn()
    render(<InvitationCompte ou="duJour" serie={3} jokers={0} onEcarter={() => {}} mesurer={mesurer} />)
    expect(mesurer).toHaveBeenCalledWith('compte/invitation/vue')
    expect(screen.getByText(/3 jours d'affilée, bravo ! Ta série n'est gardée que dans ce navigateur/)).toBeInTheDocument()
    expect(screen.getByText("🃏 Un joker t'est offert à la création de ton compte.")).toBeInTheDocument()
    const lien = screen.getByRole('link', { name: 'Créer mon compte' })
    expect(lien).toHaveAttribute('href', '/#compte')
    fireEvent.click(lien)
    expect(mesurer).toHaveBeenCalledWith('compte/invitation/acceptee')
  })

  it("ne promet pas de joker à qui en a déjà le maximum (il n'en recevrait pas)", () => {
    render(<InvitationCompte ou="duJour" serie={40} jokers={3} onEcarter={() => {}} mesurer={() => {}} />)
    expect(screen.queryByText(/joker/)).not.toBeInTheDocument()
  })

  it('« Non merci » la ferme, le retient et le compte', () => {
    const mesurer = vi.fn()
    const onEcarter = vi.fn()
    render(<InvitationCompte ou="survie" onEcarter={onEcarter} mesurer={mesurer} />)
    expect(screen.getByRole('heading', { name: 'Garde ton record' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Non merci' }))
    expect(onEcarter).toHaveBeenCalledOnce()
    expect(mesurer).toHaveBeenCalledWith('compte/invitation/ecartee')
    expect(screen.queryByRole('heading', { name: 'Garde ton record' })).not.toBeInTheDocument()
  })
})

describe('À la fin du Duel du jour', () => {
  it('série de 3 jours, sans compte : l’invitation, à la place du Rappel du matin', () => {
    finDuDuelDuJour(SANS_COMPTE, 3)
    expect(invitationDuJour()).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Ne rate pas le duel de demain' })).not.toBeInTheDocument()
  })

  it('une seule fois : revenir sur la fin (ou le lendemain) ne la remontre pas', () => {
    const { unmount } = finDuDuelDuJour(SANS_COMPTE, 3)
    expect(invitationDuJour()).toBeInTheDocument()
    unmount()
    finDuDuelDuJour(SANS_COMPTE, 4)
    expect(invitationDuJour()).not.toBeInTheDocument()
  })

  it.each([
    ['le Compte est fermé (la production)', null, 5],
    ['cet appareil est déjà connecté', CONNECTE, 5],
    ['la série fait moins de 3 jours', SANS_COMPTE, 2],
  ])('rien quand %s', (_, etat, serie) => {
    finDuDuelDuJour(etat, serie)
    expect(invitationDuJour()).not.toBeInTheDocument()
    expect(screen.queryByText(/compte/i)).not.toBeInTheDocument()
  })

  it('rien après « Non merci », même donné à la fin d’une Survie', () => {
    ecarterInvitationAuCompte(window.localStorage)
    finDuDuelDuJour(SANS_COMPTE, 3)
    expect(invitationDuJour()).not.toBeInTheDocument()
  })
})

describe("Avant d'installer le jeu sur iPhone", () => {
  const AVERTISSEMENT = /Installer le jeu le sépare de Safari : connecte-toi d'abord pour garder ta progression\./

  it('le dit sur Safari, sans compte, avec un lien vers « Retrouver ma progression »', () => {
    render(avecLeCompte(SANS_COMPTE, <AvertissementIphone situation="safari-ios" />))
    expect(screen.getByText((_, e) => e?.tagName === 'P' && AVERTISSEMENT.test(e.textContent ?? ''))).toBeInTheDocument()
    expect(screen.getByRole('link', { name: "connecte-toi d'abord" })).toHaveAttribute('href', '/#compte')
  })

  it('sur un autre navigateur d’iPhone, parle de « ton navigateur »', () => {
    render(avecLeCompte(SANS_COMPTE, <AvertissementIphone situation="ios-autre" />))
    expect(screen.getByText(/Installer le jeu le sépare de ton navigateur/)).toBeInTheDocument()
  })

  it.each<[string, EtatDuCompte | null, Situation]>([
    ['Compte fermé', null, 'safari-ios'],
    ['déjà connecté', CONNECTE, 'safari-ios'],
    ['sur Android', SANS_COMPTE, 'firefox-android'],
  ])('rien : %s', (_, etat, situation) => {
    const { container } = render(avecLeCompte(etat, <AvertissementIphone situation={situation} />))
    expect(container).toBeEmptyDOMElement()
  })

  it('le guide d’installation (En savoir plus) le montre aussi, hors de jsdom sur iPhone seulement', () => {
    // jsdom passe pour un ordinateur : le guide y parle des favoris, sans avertissement.
    render(avecLeCompte(SANS_COMPTE, <GuideInstallation />))
    expect(screen.queryByText(/connecte-toi d'abord/)).not.toBeInTheDocument()
  })
})
