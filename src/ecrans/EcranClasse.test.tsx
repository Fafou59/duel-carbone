import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { REGLES } from '../domaine/regles.ts'
import { EcranClasse } from './EcranClasse.tsx'

describe('Page de présentation pour la classe (/classe)', () => {
  it("dit d'abord pour qui, combien de temps et avec quel matériel, puis le déroulé, les téléphones, le débat et les chiffres", () => {
    render(<EcranClasse />)
    expect(screen.getByRole('heading', { level: 2, name: 'Faire jouer une classe' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      "Ce qu'il te faut (pas grand-chose)",
      'En quatre temps',
      'Et si les téléphones sont permis',
      'De quoi faire parler la classe',
      "D'où viennent les chiffres",
    ])
    const bref = screen.getByRole('region', { name: "Ce qu'il te faut (pas grand-chose)" })
    expect(bref).toHaveTextContent(/Une classe de collège ou de lycée/)
    expect(bref).toHaveTextContent(`10 à 30 minutes pour les ${REGLES.nombreDeDuels} duels`)
    expect(bref).toHaveTextContent(/Ni compte, ni inscription, ni rien à installer\. C'est gratuit\./)
    // Pour se faire une idée, le Duel du jour, sur l'accueil.
    expect(within(bref).getByRole('link', { name: 'Duel du jour' })).toHaveAttribute('href', '/')
  })

  it('se joue à main levée, en 4 étapes illustrées, sans que personne rejoigne la séance', () => {
    render(<EcranClasse />)
    const deroule = screen.getByRole('region', { name: 'En quatre temps' })
    // Le carrousel garde les quatre étapes dans la page : un moteur de recherche les lit toutes.
    const piste = within(deroule).getByRole('group', { name: "Les étapes d'une séance en classe" })
    expect(within(piste).getAllByRole('listitem')).toHaveLength(4)
    expect(within(piste).getAllByRole('heading', { level: 4 }).map((h) => h.textContent)).toEqual([
      '1. Projette le jeu',
      '2. Fais voter la classe',
      '3. Révèle la réponse',
      '4. Lance le débat',
    ])
    expect(deroule).toHaveTextContent(/Personne n'a besoin de la rejoindre/)
    expect(deroule).toHaveTextContent(/les élèves lèvent la main, ou se placent du côté de la salle/)
    // La séance se ferme quelques heures après sa création : on la crée au début du cours.
    expect(deroule).toHaveTextContent(`elle se ferme ${REGLES.seance.dureeMaxEnHeures} heures plus tard`)
    expect(within(deroule).getByRole('link', { name: 'Animer une séance' })).toHaveAttribute('href', '/#animer')
  })

  it("ne propose les téléphones que si le règlement intérieur l'autorise, et dit ce que la séance garde", () => {
    render(<EcranClasse />)
    const telephones = screen.getByRole('region', { name: 'Et si les téléphones sont permis' })
    expect(telephones).toHaveTextContent(/Si le règlement intérieur de ton établissement autorise le téléphone/)
    expect(telephones).toHaveTextContent(`effacés sous ${REGLES.seance.effacementEnHeures} heures`)
    expect(within(telephones).getByRole('link', { name: 'mentions légales' })).toHaveAttribute('href', '/mentions-legales')
  })

  it('propose 4 questions pour lancer le débat, toutes visibles, et cite la source des chiffres', () => {
    render(<EcranClasse />)
    expect(within(screen.getByRole('region', { name: 'De quoi faire parler la classe' })).getAllByRole('listitem')).toHaveLength(4)
    expect(screen.getByText(/Qu'est-ce qui t'a induit en erreur/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Impact C O 2' })).toHaveAttribute('href', 'https://impactco2.fr')
    expect(screen.getByRole('link', { name: /dans En savoir plus/ })).toHaveAttribute('href', '/en-savoir-plus')
  })

  it("garde en bas de l'écran « Animer une séance », à la place de « Retour au jeu »", () => {
    render(<EcranClasse />)
    expect(screen.getByRole('link', { name: 'Animer une séance →' })).toHaveAttribute('href', '/#animer')
    expect(screen.queryByRole('link', { name: /Retour au jeu/ })).not.toBeInTheDocument()
  })
})
