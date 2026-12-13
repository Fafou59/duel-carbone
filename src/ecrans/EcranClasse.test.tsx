import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { REGLES } from '../domaine/regles.ts'
import { EcranClasse } from './EcranClasse.tsx'

describe('Page de présentation pour la classe (/classe)', () => {
  it("dit d'abord pour qui, combien de temps et avec quel matériel, puis le déroulé, les téléphones, le débat et les chiffres", () => {
    render(<EcranClasse />)
    expect(screen.getByRole('heading', { level: 2, name: 'Faire jouer une classe' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'En bref',
      'Le déroulé',
      'Avec les téléphones des élèves',
      'Lancer le débat',
      "D'où viennent les chiffres",
    ])
    const bref = screen.getByRole('region', { name: 'En bref' })
    expect(bref).toHaveTextContent(/Une classe de collège ou de lycée/)
    expect(bref).toHaveTextContent(`10 à 30 minutes pour les ${REGLES.nombreDeDuels} duels`)
    expect(bref).toHaveTextContent(/Ni compte, ni inscription, ni rien à installer\. C'est gratuit\./)
  })

  it('se joue à main levée, en 4 étapes, sans que personne rejoigne la séance', () => {
    render(<EcranClasse />)
    const deroule = screen.getByRole('region', { name: 'Le déroulé' })
    expect(within(deroule).getAllByRole('listitem')).toHaveLength(4)
    expect(deroule).toHaveTextContent(/Personne n'a besoin de la rejoindre/)
    expect(deroule).toHaveTextContent(/les élèves lèvent la main, ou se placent du côté de la salle/)
    // La séance se ferme quelques heures après sa création : on la crée au début du cours.
    expect(deroule).toHaveTextContent(`elle se ferme ${REGLES.seance.dureeMaxEnHeures} heures plus tard`)
    expect(within(deroule).getByRole('link', { name: 'Animer une séance' })).toHaveAttribute('href', '/#animer')
  })

  it("ne propose les téléphones que si le règlement intérieur l'autorise, et dit ce que la séance garde", () => {
    render(<EcranClasse />)
    const telephones = screen.getByRole('region', { name: 'Avec les téléphones des élèves' })
    expect(telephones).toHaveTextContent(/Si le règlement intérieur de ton établissement autorise le téléphone/)
    expect(telephones).toHaveTextContent(`effacés sous ${REGLES.seance.effacementEnHeures} heures`)
    expect(within(telephones).getByRole('link', { name: 'mentions légales' })).toHaveAttribute('href', '/mentions-legales')
  })

  it('propose 4 questions pour lancer le débat, et cite la source des chiffres', () => {
    render(<EcranClasse />)
    expect(within(screen.getByRole('region', { name: 'Lancer le débat' })).getAllByRole('listitem')).toHaveLength(4)
    expect(screen.getByText(/Qu'est-ce qui t'a induit en erreur/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Impact CO2' })).toHaveAttribute('href', 'https://impactco2.fr')
    expect(screen.getByRole('link', { name: /dans En savoir plus/ })).toHaveAttribute('href', '/en-savoir-plus')
  })

  it("garde en bas de l'écran « Animer une séance », à la place de « Retour au jeu »", () => {
    render(<EcranClasse />)
    expect(screen.getByRole('link', { name: 'Animer une séance →' })).toHaveAttribute('href', '/#animer')
    expect(screen.queryByRole('link', { name: /Retour au jeu/ })).not.toBeInTheDocument()
  })
})
