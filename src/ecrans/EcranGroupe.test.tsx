import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { REGLES } from '../domaine/regles.ts'
import { EcranGroupe } from './EcranGroupe.tsx'

describe('Page de présentation pour les groupes (/groupe)', () => {
  it("dit d'abord pour qui, quand, combien de temps et avec quel matériel, puis le déroulé, la distance, la discussion et les chiffres", () => {
    render(<EcranGroupe />)
    expect(screen.getByRole('heading', { level: 2, name: 'Animer un groupe' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      "Ce qu'il te faut",
      'Dix duels, quatre temps',
      'À distance, ou sans téléphone',
      'De quoi faire parler le groupe',
      "D'où viennent les chiffres",
    ])
    const bref = screen.getByRole('region', { name: "Ce qu'il te faut" })
    expect(bref).toHaveTextContent(/Un groupe d'adultes : une équipe au travail, un atelier, une association/)
    expect(bref).toHaveTextContent(/Personne n'a besoin d'être un expert du GIEC pour jouer, c'est accessible à tous !/)
    expect(bref).toHaveTextContent(/Pour ouvrir un atelier, une réunion d'équipe ou un événement/)
    expect(bref).toHaveTextContent(`10 à 20 minutes pour les ${REGLES.nombreDeDuels} duels`)
    expect(bref).toHaveTextContent(`jusqu'à ${REGLES.seance.participantsMax} participants`)
    expect(bref).toHaveTextContent(/Ni compte, ni appli à installer\. C'est gratuit\./)
    // Le cas sans téléphone ou en visio est dit plus bas : le matériel y renvoie.
    expect(within(bref).getByRole('link', { name: 'à distance, ou sans téléphone' })).toHaveAttribute('href', '#lecture-distance')
    expect(within(bref).getByRole('link', { name: 'Duel du jour' })).toHaveAttribute('href', '/')
  })

  it('compare honnêtement avec Kahoot : ne décrit que Duel Carbone, et dit que les duels sont tirés au hasard', () => {
    render(<EcranGroupe />)
    const bref = screen.getByRole('region', { name: "Ce qu'il te faut" })
    expect(bref).toHaveTextContent(/Si tu connais Kahoot/)
    expect(bref).toHaveTextContent(/la vitesse ne compte pas/)
    expect(bref).toHaveTextContent(/Tu ne choisis pas les duels, ils sont tirés au hasard\./)
  })

  it('se joue avec les téléphones, en 4 étapes illustrées', () => {
    render(<EcranGroupe />)
    const deroule = screen.getByRole('region', { name: 'Dix duels, quatre temps' })
    // Le carrousel garde les quatre étapes dans la page : un moteur de recherche les lit toutes.
    const piste = within(deroule).getByRole('group', { name: "Les étapes d'une séance en groupe" })
    expect(within(piste).getAllByRole('listitem')).toHaveLength(4)
    expect(within(piste).getAllByRole('heading', { level: 4 }).map((h) => h.textContent)).toEqual([
      "1. Affiche l'écran",
      '2. Fais entrer le groupe',
      '3. Lance les duels',
      '4. Découvrez le podium',
    ])
    expect(deroule).toHaveTextContent(`Elle reste ouverte ${REGLES.seance.dureeMaxEnHeures} heures`)
    expect(deroule).toHaveTextContent(/duelcarbone\.fr\/rejoindre/)
    expect(deroule).toHaveTextContent(/sans chrono/)
    expect(within(deroule).getByRole('link', { name: 'Animer une séance' })).toHaveAttribute('href', '/#animer')
  })

  it("se joue aussi en visio ou sans téléphone, sans renvoyer à la page de la classe, et dit ce que la séance garde", () => {
    render(<EcranGroupe />)
    const distance = screen.getByRole('region', { name: 'À distance, ou sans téléphone' })
    expect(distance).toHaveTextContent(/partage ton écran dans la visio\. Les participants peuvent scanner le QR code/)
    expect(distance).toHaveTextContent(/coller le lien de la séance dans la conversation/)
    expect(distance).toHaveTextContent(/tu révèles toi-même chaque réponse/)
    expect(distance).toHaveTextContent(`à partir de ${REGLES.seance.participantsPourUnClassement} participants`)
    expect(distance).toHaveTextContent(`effacés sous ${REGLES.seance.effacementEnHeures} heures (mentions légales)`)
    expect(within(distance).getByRole('link', { name: 'mentions légales' })).toHaveAttribute('href', '/mentions-legales')
    expect(screen.queryByRole('link', { name: /classe/ })).not.toBeInTheDocument()
  })

  it('propose 4 questions pour lancer la discussion, toutes visibles, et cite la source des chiffres', () => {
    render(<EcranGroupe />)
    expect(within(screen.getByRole('region', { name: 'De quoi faire parler le groupe' })).getAllByRole('listitem')).toHaveLength(4)
    expect(screen.getByText(/Sur quoi tu t'es appuyé pour répondre/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Impact C O 2' })).toHaveAttribute('href', 'https://impactco2.fr')
    expect(screen.getByRole('link', { name: /dans En savoir plus/ })).toHaveAttribute('href', '/en-savoir-plus')
  })

  it("garde en bas de l'écran « Animer une séance », à la place de « Retour au jeu »", () => {
    render(<EcranGroupe />)
    expect(screen.getByRole('link', { name: 'Animer une séance →' })).toHaveAttribute('href', '/#animer')
    expect(screen.queryByRole('link', { name: /Retour au jeu/ })).not.toBeInTheDocument()
  })
})
