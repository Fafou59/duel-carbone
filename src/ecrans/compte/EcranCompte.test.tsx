import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { PROGRESSION_VIDE } from '../../domaine/progression.ts'
import { GESTES_CALCULES } from '../../donnees/index.ts'
import type { EtatDuCompte, ServeurDuCompte } from '../../navigateur/compte.ts'
import type { Verification } from '../../navigateur/turnstile.ts'
import type { Synchronisation } from '../../navigateur/synchronisation.ts'
import { EcranCompte } from './EcranCompte.tsx'

/** Un faux serveur du Compte : non connecté, avec une clé de site, et qui accepte tout par défaut. */
function fauxServeur(reglages: Partial<ServeurDuCompte> = {}, etat: EtatDuCompte | null = { connecte: false, cleDeSite: 'cle' }): ServeurDuCompte {
  return {
    etat: vi.fn(async () => etat),
    demanderUnCode: vi.fn(async () => 'envoye' as const),
    seConnecter: vi.fn(async (adresse: string) => ({ nouveau: true, adresse })),
    deposer: vi.fn(async () => null),
    seDeconnecter: vi.fn(async () => true),
    deconnecterLesAutres: vi.fn(async () => 2),
    supprimer: vi.fn(async () => 'fait' as const),
    demanderUnCodeDAdresse: vi.fn(async () => 'envoye' as const),
    changerDAdresse: vi.fn(async (adresse: string) => ({ adresse })),
    essayerLInactivite: vi.fn(async () => ({ avis: 1, supprimes: 0 })),
    ...reglages,
  }
}

/** Une fausse synchronisation, où tout réussit par défaut (la vraie se teste dans serveur/progression.test.ts). */
const fausseSynchronisation = (reglages: Partial<Synchronisation> = {}): Synchronisation => ({
  synchroniser: vi.fn(async () => ({ joker: null })),
  remplacer: vi.fn(async () => ({ joker: null })),
  seDeconnecter: vi.fn(async () => 'fait' as const),
  ajouter: vi.fn(async () => ({ joker: null })),
  supprimer: vi.fn(async () => 'fait' as const),
  ...reglages,
})

const CONNECTE: EtatDuCompte = { connecte: true, adresse: 'joueur@exemple.fr', cleDeSite: 'cle' }

/** Une fausse vérification anti-robots : un jeton tout de suite, et de quoi voir qu'on en redemande un. */
function fausseVerification() {
  const recommencer = vi.fn()
  const retirer = vi.fn()
  const verification: Verification = vi.fn(async (_conteneur, _cle, surJeton) => {
    surJeton('jeton-turnstile')
    return { recommencer, retirer }
  })
  return { verification, recommencer, retirer }
}

async function afficher(
  serveur = fauxServeur(),
  verification = fausseVerification().verification,
  mesurer = vi.fn(),
  synchronisation = fausseSynchronisation(),
  relie = false,
  autres: Partial<ComponentProps<typeof EcranCompte>> = {},
) {
  const [onEtat, onProgression, onOubliee] = [vi.fn(), vi.fn(), vi.fn()]
  // « act » attend aussi les effets de React : la question posée au serveur, sa réponse, le focus. Sans lui, sur une
  // machine chargée, le test regardait parfois l'écran avant que le formulaire ne soit là.
  await act(async () => {
    render(
      <EcranCompte
        serveur={serveur}
        synchronisation={synchronisation}
        relie={relie}
        verification={verification}
        onEtat={onEtat}
        onProgression={onProgression}
        onOubliee={onOubliee}
        mesurer={mesurer}
        {...autres}
      />,
    )
  })
  await screen.findByRole('heading', { level: 2 })
  // Le serveur a répondu, puis Turnstile s'est affiché : on laisse passer ces deux étapes.
  await act(async () => {})
  await act(async () => {})
  return { onEtat, onProgression, onOubliee, synchronisation }
}

/** Tape un texte dans le champ, puis envoie son formulaire (comme la touche Entrée). */
async function taper(champ: HTMLElement, texte: string) {
  fireEvent.change(champ, { target: { value: texte } })
  await act(async () => {
    fireEvent.submit(champ.closest('form')!)
  })
}

const cliquer = async (bouton: HTMLElement) =>
  act(async () => {
    fireEvent.click(bouton)
  })

describe('« Retrouver ma progression »', () => {
  it("se connecte en deux temps, au clavier : l'adresse, puis le Code", async () => {
    const serveur = fauxServeur()
    const { verification } = fausseVerification()
    const { onEtat } = await afficher(serveur, verification)
    expect(screen.getByRole('heading', { name: 'Retrouver ma progression' })).toHaveFocus()
    // La phrase d'information, le lien vers les Mentions légales, la ligne pour les moins de 15 ans.
    expect(screen.getByText(/Ton adresse sert seulement à t'envoyer tes codes/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mentions légales' })).toHaveAttribute('href', '/mentions-legales')
    expect(screen.getByText("Tu as moins de 15 ans ? Parles-en d'abord à un parent.")).toBeInTheDocument()
    await waitFor(() => expect(verification).toHaveBeenCalledWith(expect.any(HTMLElement), 'cle', expect.any(Function), expect.any(Function)))

    await taper(screen.getByLabelText('Ton adresse mail'), ' Joueur@Exemple.fr')
    expect(serveur.demanderUnCode).toHaveBeenCalledWith('joueur@exemple.fr', 'jeton-turnstile')
    expect(await screen.findByText(/Un code vient de partir/)).toHaveTextContent(
      "Un code vient de partir à l'adresse joueur@exemple.fr. Il est valable 10 minutes.",
    )
    // La limite du jour est dite à tout le monde, et reliée au champ pour les lecteurs d'écran.
    expect(screen.getByLabelText('Le code reçu par mail')).toHaveAccessibleDescription(
      "Rien reçu ? Vérifie l'adresse et regarde dans les indésirables. Attention, tu ne peux recevoir que 5 codes par jour. Passé cette limite, il faudra attendre le lendemain.",
    )
    const champ = screen.getByLabelText('Le code reçu par mail')
    expect(champ).toHaveFocus()
    expect(champ).toHaveAttribute('autocomplete', 'one-time-code')

    await taper(champ, '123 456')
    expect(serveur.seConnecter).toHaveBeenCalledWith('joueur@exemple.fr', '123456')
    expect(await screen.findByRole('heading', { name: 'Mon compte' })).toBeInTheDocument()
    expect(await screen.findByText("Ton compte est créé. Ta progression y est à jour.")).toBeInTheDocument()
    expect(onEtat).toHaveBeenCalledWith({ connecte: true, adresse: 'joueur@exemple.fr', cleDeSite: 'cle' })
  })

  it("redemande un jeton à Turnstile après chaque demande (il ne sert qu'une fois)", async () => {
    const { verification, recommencer } = fausseVerification()
    const serveur = fauxServeur({ demanderUnCode: vi.fn(async () => 'verification' as const) })
    await afficher(serveur, verification)
    await taper(screen.getByLabelText('Ton adresse mail'), 'joueur@exemple.fr')
    expect(await screen.findByRole('alert')).toHaveTextContent("La vérification anti-robots n'a pas abouti. Réessaie.")
    expect(recommencer).toHaveBeenCalled()
  })

  it("dit le plafond du jour, et qu'on peut jouer sans compte", async () => {
    await afficher(fauxServeur({ demanderUnCode: vi.fn(async () => 'plafond' as const) }))
    await taper(screen.getByLabelText('Ton adresse mail'), 'joueur@exemple.fr')
    expect(await screen.findByRole('alert')).toHaveTextContent("Trop de demandes aujourd'hui, réessaie demain ; tu peux continuer à jouer sans compte.")
  })

  it('refuse une adresse incomplète sans rien demander au serveur', async () => {
    const serveur = fauxServeur()
    await afficher(serveur)
    await taper(screen.getByLabelText('Ton adresse mail'), 'joueur@exemple')
    expect(await screen.findByRole('alert')).toHaveTextContent('Cette adresse mail semble incomplète.')
    expect(serveur.demanderUnCode).not.toHaveBeenCalled()
  })

  it("le bouton reste gris tant que la vérification anti-robots tourne, sans message d'erreur", async () => {
    let donnerLeJeton!: (jeton: string | null) => void
    const verification: Verification = vi.fn(async (_conteneur, _cle, surJeton) => {
      donnerLeJeton = surJeton
      return { recommencer: vi.fn(), retirer: vi.fn() }
    })
    const serveur = fauxServeur()
    await afficher(serveur, verification)
    const bouton = screen.getByRole('button', { name: 'Recevoir un code' })
    expect(bouton).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByText(/Vérification anti-robots en cours/)).toBeInTheDocument()
    await taper(screen.getByLabelText('Ton adresse mail'), 'joueur@exemple.fr')
    expect(serveur.demanderUnCode).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()

    act(() => donnerLeJeton('jeton-turnstile'))
    expect(bouton).toHaveAttribute('aria-disabled', 'false')
    expect(screen.queryByText(/Vérification anti-robots en cours/)).not.toBeInTheDocument()
    act(() => donnerLeJeton(null)) // le jeton a expiré (5 minutes) : on attend le suivant
    expect(bouton).toHaveAttribute('aria-disabled', 'true')
  })

  it('quand Cloudflare demande de cocher sa case, le dit au lieu de faire attendre', async () => {
    let demanderLaCase!: (aCocher: boolean) => void
    const verification: Verification = vi.fn(async (_conteneur, _cle, _surJeton, surCase) => {
      demanderLaCase = surCase
      return { recommencer: vi.fn(), retirer: vi.fn() }
    })
    await afficher(fauxServeur(), verification)
    act(() => demanderLaCase(true))
    expect(screen.getByText(/Coche la case ci-dessus/)).toBeInTheDocument()
    expect(screen.queryByText(/Vérification anti-robots en cours/)).not.toBeInTheDocument()
    act(() => demanderLaCase(false))
    expect(screen.getByText(/Vérification anti-robots en cours/)).toBeInTheDocument()
  })

  it('une adresse mal tapée ne perd pas la vérification : corrigée, elle part aussitôt', async () => {
    const serveur = fauxServeur()
    await afficher(serveur)
    await taper(screen.getByLabelText('Ton adresse mail'), 'joueur@exemple')
    expect(screen.getByRole('button', { name: 'Recevoir un code' })).toHaveAttribute('aria-disabled', 'false')
    await taper(screen.getByLabelText('Ton adresse mail'), 'joueur@exemple.fr')
    expect(serveur.demanderUnCode).toHaveBeenCalledWith('joueur@exemple.fr', 'jeton-turnstile')
  })

  it("sur un aperçu, dit pourquoi l'e-mail n'est pas parti", async () => {
    await afficher(fauxServeur({ demanderUnCode: vi.fn(async () => ({ envoiRefuse: '403, permissions_denied' })) }))
    await taper(screen.getByLabelText('Ton adresse mail'), 'joueur@exemple.fr')
    expect(await screen.findByRole('alert')).toHaveTextContent("Le mail n'est pas parti. Raison : 403, permissions_denied.")
  })

  it('dit quand Turnstile ne se charge pas', async () => {
    await afficher(fauxServeur(), vi.fn(async () => null))
    expect(await screen.findByText(/La vérification anti-robots ne s'est pas chargée/)).toBeInTheDocument()
  })

  it("un Code refusé : le dit, et permet de revenir à l'adresse", async () => {
    const serveur = fauxServeur({ seConnecter: vi.fn(async () => 'refuse' as const) })
    await afficher(serveur)
    await taper(screen.getByLabelText('Ton adresse mail'), 'joueur@exemple.fr')
    await taper(await screen.findByLabelText('Le code reçu par mail'), '000000')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Ce code n'est pas le bon, ou il n'est plus valable. Vérifie que c'est bien le dernier reçu, ou demandes-en un nouveau. Après 5 essais, un code ne marche plus.",
    )
    await cliquer(screen.getByRole('button', { name: "Changer d'adresse ou redemander un code" }))
    expect(screen.getByLabelText('Ton adresse mail')).toHaveFocus()
    expect(screen.getByLabelText('Ton adresse mail')).toHaveValue('joueur@exemple.fr')
  })

  it("un Code mal recopié n'est pas envoyé", async () => {
    const serveur = fauxServeur()
    await afficher(serveur)
    await taper(screen.getByLabelText('Ton adresse mail'), 'joueur@exemple.fr')
    await taper(await screen.findByLabelText('Le code reçu par mail'), '1234')
    expect(await screen.findByRole('alert')).toHaveTextContent('Le code a 6 chiffres.')
    expect(serveur.seConnecter).not.toHaveBeenCalled()
  })

  it('Compte fermé ou serveur injoignable : le dit, sans formulaire', async () => {
    await afficher(fauxServeur({}, null))
    expect(await screen.findByText(/Le compte n'est pas disponible pour le moment/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Ton adresse mail')).not.toBeInTheDocument()
  })

  it("hors ligne, sur un appareil relié à un Compte : « Mon compte », rien n'est perdu, et tout revient avec le réseau", async () => {
    let etat: EtatDuCompte | null = null
    const serveur = fauxServeur({ etat: vi.fn(async () => etat) })
    const { synchronisation } = await afficher(serveur, undefined, undefined, undefined, true)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Mon compte')
    expect(screen.getByText(/Rien n'est perdu : cet appareil garde ta progression/)).toBeInTheDocument()
    expect(screen.queryByText(/sans compte/)).not.toBeInTheDocument()
    // Toujours pas de réseau : rien ne change. Puis il revient.
    await act(async () => void window.dispatchEvent(new Event('online')))
    expect(screen.getByText(/Rien n'est perdu/)).toBeInTheDocument()
    etat = CONNECTE
    await act(async () => void window.dispatchEvent(new Event('online')))
    expect(await screen.findByRole('button', { name: 'Me déconnecter' })).toBeInTheDocument()
    expect(synchronisation.synchroniser).toHaveBeenCalledTimes(1)
  })

  it('relié, mais déconnecté depuis un autre appareil : le formulaire, sous « Retrouver ma progression »', async () => {
    await afficher(undefined, undefined, undefined, undefined, true)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Retrouver ma progression')
    expect(screen.getByLabelText('Ton adresse mail')).toBeInTheDocument()
  })

  it('connecté : se déconnecter, ou déconnecter les autres appareils', async () => {
    const serveur = fauxServeur({}, CONNECTE)
    const { onEtat, onOubliee, synchronisation } = await afficher(serveur)
    expect(await screen.findByText(/Cet appareil est connecté au compte/)).toHaveTextContent('joueur@exemple.fr')
    await cliquer(screen.getByRole('button', { name: 'Déconnecter mes autres appareils' }))
    expect(await screen.findByText("2 autres appareils déconnectés.")).toBeInTheDocument()
    // La confirmation d'abord : rien ne part tant qu'on n'a pas confirmé.
    await cliquer(screen.getByRole('button', { name: 'Me déconnecter' }))
    expect(screen.getByRole('heading', { name: 'Te déconnecter ?' })).toHaveFocus()
    expect(
      screen.getByText('Ta progression reste en sécurité dans ton compte. Reconnecte-toi pour la retrouver, ici ou sur un autre appareil.'),
    ).toBeInTheDocument()
    await cliquer(screen.getByRole('button', { name: 'Annuler' }))
    expect(synchronisation.seDeconnecter).not.toHaveBeenCalled()
    await cliquer(screen.getByRole('button', { name: 'Me déconnecter' }))
    await cliquer(screen.getByRole('button', { name: 'Me déconnecter' }))
    expect(await screen.findByRole('heading', { name: 'Retrouver ma progression' })).toBeInTheDocument()
    expect(screen.getByText(/Cet appareil est déconnecté, et ta progression t'attend dans ton compte/)).toBeInTheDocument()
    expect(onOubliee).toHaveBeenCalledOnce()
    expect(onEtat).toHaveBeenLastCalledWith({ connecte: false, cleDeSite: 'cle' })
  })
})

describe('La Progression et le Compte', () => {
  /** Se connecte avec le bon Code. */
  const seConnecter = async () => {
    await taper(screen.getByLabelText('Ton adresse mail'), 'joueur@exemple.fr')
    await taper(await screen.findByLabelText('Le code reçu par mail'), '123456')
  }

  it('à la Connexion, elle rejoint le Compte, et le Joker offert est annoncé', async () => {
    const { onProgression } = await afficher(undefined, undefined, undefined, fausseSynchronisation({ synchroniser: vi.fn(async () => ({ joker: 'gagne' as const })) }))
    await seConnecter()
    expect(await screen.findByText(/Un joker t'est offert/)).toHaveTextContent("Ton compte est créé. Ta progression y est à jour.")
    expect(onProgression).toHaveBeenCalled()
  })

  it("avec déjà 3 Jokers, le dit plutôt que d'annoncer un cadeau qui n'arrive pas", async () => {
    await afficher(undefined, undefined, undefined, fausseSynchronisation({ synchroniser: vi.fn(async () => ({ joker: 'maximum' as const })) }))
    await seConnecter()
    expect(await screen.findByText(/Tu as déjà 3 jokers, le maximum/)).toBeInTheDocument()
    expect(screen.queryByText(/offert/)).not.toBeInTheDocument()
  })

  it("si l'échange rate, le dit sans alarmer : le jeu réessaiera", async () => {
    const { onProgression } = await afficher(undefined, undefined, undefined, fausseSynchronisation({ synchroniser: vi.fn(async () => null) }))
    await seConnecter()
    expect(await screen.findByText(/le jeu réessaiera à ta prochaine partie/)).toBeInTheDocument()
    expect(onProgression).not.toHaveBeenCalled()
  })

  it("celle d'un autre Compte : demande avant de la remplacer", async () => {
    const synchronisation = fausseSynchronisation({ synchroniser: vi.fn(async () => 'autre-compte' as const) })
    const { onProgression } = await afficher(undefined, undefined, undefined, synchronisation)
    await seConnecter()
    expect(await screen.findByRole('heading', { name: "Cet appareil garde la progression d'un autre compte" })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Me déconnecter' })).not.toBeInTheDocument()
    expect(synchronisation.remplacer).not.toHaveBeenCalled()
    await cliquer(screen.getByRole('button', { name: 'La remplacer par la mienne' }))
    expect(synchronisation.remplacer).toHaveBeenCalledOnce()
    expect(screen.getByText("Cet appareil a maintenant ta progression.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Me déconnecter' })).toBeInTheDocument()
    expect(onProgression).toHaveBeenCalled()
  })

  it("celle d'un autre Compte : « Annuler » referme la Connexion sans rien oublier", async () => {
    const synchronisation = fausseSynchronisation({ synchroniser: vi.fn(async () => 'autre-compte' as const) })
    const serveur = fauxServeur({}, CONNECTE)
    const { onOubliee } = await afficher(serveur, undefined, undefined, synchronisation)
    await cliquer(await screen.findByRole('button', { name: 'Annuler' }))
    expect(serveur.seDeconnecter).toHaveBeenCalledOnce()
    expect(onOubliee).not.toHaveBeenCalled()
    expect(await screen.findByText(/C'est annulé/)).toHaveTextContent("garde la progression qui s'y trouvait")
  })

  it("déconnexion impossible (le dernier dépôt a raté) : l'appareil reste connecté, et le dit", async () => {
    const { onOubliee } = await afficher(fauxServeur({}, CONNECTE), undefined, undefined, fausseSynchronisation({ seDeconnecter: vi.fn(async () => null) }))
    await cliquer(await screen.findByRole('button', { name: 'Me déconnecter' }))
    await cliquer(screen.getByRole('button', { name: 'Me déconnecter' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Pour ne rien perdre, cet appareil reste connecté et garde ta progression.')
    expect(onOubliee).not.toHaveBeenCalled()
  })

  it('déjà déconnecté depuis un autre appareil : propose de se reconnecter, la Progression reste', async () => {
    const { onEtat, onOubliee } = await afficher(fauxServeur({}, CONNECTE), undefined, undefined, fausseSynchronisation({ seDeconnecter: vi.fn(async () => 'deconnecte' as const) }))
    await cliquer(await screen.findByRole('button', { name: 'Me déconnecter' }))
    await cliquer(screen.getByRole('button', { name: 'Me déconnecter' }))
    expect(await screen.findByText(/Ta progression est restée ici/)).toBeInTheDocument()
    expect(screen.getByLabelText('Ton adresse mail')).toBeInTheDocument()
    expect(onEtat).toHaveBeenLastCalledWith({ connecte: false, cleDeSite: 'cle' })
    expect(onOubliee).not.toHaveBeenCalled()
  })
})

describe("La mesure d'audience du Compte", () => {
  it("compte l'ouverture du formulaire, le Code demandé, puis le Compte créé", async () => {
    const mesurer = vi.fn()
    await afficher(fauxServeur(), undefined, mesurer)
    expect(mesurer.mock.calls).toEqual([['compte/formulaire']])
    await taper(screen.getByLabelText('Ton adresse mail'), 'joueur@exemple.fr')
    await taper(screen.getByLabelText('Le code reçu par mail'), '123456')
    await screen.findByRole('heading', { name: 'Mon compte' })
    expect(mesurer.mock.calls).toEqual([['compte/formulaire'], ['compte/code-demande'], ['compte/cree']])
  })

  it('distingue la Connexion à un Compte qui existait déjà', async () => {
    const mesurer = vi.fn()
    const serveur = fauxServeur({ seConnecter: vi.fn(async (adresse: string) => ({ nouveau: false, adresse })) })
    await afficher(serveur, undefined, mesurer)
    await taper(screen.getByLabelText('Ton adresse mail'), 'joueur@exemple.fr')
    await taper(screen.getByLabelText('Le code reçu par mail'), '123456')
    await screen.findByRole('heading', { name: 'Mon compte' })
    expect(mesurer.mock.calls).toEqual([['compte/formulaire'], ['compte/code-demande'], ['compte/connecte']])
  })

  it('compte le plafond du jour, et pas de Code demandé', async () => {
    const mesurer = vi.fn()
    await afficher(fauxServeur({ demanderUnCode: vi.fn(async () => 'plafond' as const) }), undefined, mesurer)
    await taper(screen.getByLabelText('Ton adresse mail'), 'joueur@exemple.fr')
    await screen.findByRole('alert')
    expect(mesurer.mock.calls).toEqual([['compte/formulaire'], ['compte/plafond']])
  })

  it("compte la Déconnexion, mais pas l'ouverture de la page d'un appareil déjà connecté", async () => {
    const mesurer = vi.fn()
    await afficher(fauxServeur({}, CONNECTE), undefined, mesurer)
    expect(mesurer).not.toHaveBeenCalled()
    await cliquer(await screen.findByRole('button', { name: 'Me déconnecter' }))
    expect(mesurer).not.toHaveBeenCalled()
    await cliquer(screen.getByRole('button', { name: 'Me déconnecter' }))
    expect(mesurer.mock.calls).toEqual([['compte/deconnecte']])
  })

  it('ne compte rien quand le Compte est fermé', async () => {
    const mesurer = vi.fn()
    await afficher(fauxServeur({}, null), undefined, mesurer)
    expect(mesurer).not.toHaveBeenCalled()
  })
})

describe('Les droits, dans « Mon compte »', () => {
  const connecte = (reglages: Partial<ServeurDuCompte> = {}, etat: EtatDuCompte = CONNECTE) => fauxServeur(reglages, etat)

  it("supprimer son compte : une confirmation, puis l'appareil redevient un jeu sans compte, sa progression gardée", async () => {
    const mesurer = vi.fn()
    const { onEtat, onOubliee, synchronisation } = await afficher(connecte(), undefined, mesurer)
    await cliquer(await screen.findByRole('button', { name: 'Supprimer mon compte' }))
    expect(screen.getByRole('heading', { name: 'Supprimer ton compte ?' })).toHaveFocus()
    expect(synchronisation.supprimer).not.toHaveBeenCalled()
    await cliquer(screen.getByRole('button', { name: 'Supprimer mon compte' }))
    expect(synchronisation.supprimer).toHaveBeenCalledOnce()
    expect(screen.getByText(/Ton compte est supprimé/)).toHaveTextContent('Cet appareil garde ta progression')
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Retrouver ma progression')
    expect(onEtat).toHaveBeenLastCalledWith({ connecte: false, cleDeSite: 'cle' })
    expect(onOubliee).not.toHaveBeenCalled()
    expect(mesurer).toHaveBeenCalledWith('compte/supprime')
  })

  it("supprimer, serveur injoignable : rien ne change, et le joueur en est prévenu", async () => {
    const mesurer = vi.fn()
    await afficher(connecte(), undefined, mesurer, fausseSynchronisation({ supprimer: vi.fn(async () => null) }))
    await cliquer(await screen.findByRole('button', { name: 'Supprimer mon compte' }))
    await cliquer(screen.getByRole('button', { name: 'Supprimer mon compte' }))
    expect(screen.getByRole('alert')).toHaveTextContent("ton compte n'est pas supprimé, et rien n'a changé")
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Mon compte')
    expect(mesurer).not.toHaveBeenCalledWith('compte/supprime')
  })

  it('« Annuler » ramène aux réglages, sans rien supprimer', async () => {
    const { synchronisation } = await afficher(connecte())
    await cliquer(await screen.findByRole('button', { name: 'Supprimer mon compte' }))
    await cliquer(screen.getByRole('button', { name: 'Annuler' }))
    expect(synchronisation.supprimer).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Télécharger ma progression' })).toBeInTheDocument()
  })

  it("télécharger sa progression : un fichier lisible, fait depuis l'appareil, sans appeler le serveur", async () => {
    const geste = GESTES_CALCULES[0]
    const telecharger = vi.fn()
    const mesurer = vi.fn()
    const serveur = connecte()
    const lireLaProgression = () => ({ ...PROGRESSION_VIDE, carnet: [geste.id], recordSurvie: 12, partiesDuJour: [{ jour: '2026-12-08', score: 8, compteAuRang: true }] })
    await afficher(serveur, undefined, mesurer, undefined, false, { telecharger, lireLaProgression })
    await cliquer(await screen.findByRole('button', { name: 'Télécharger ma progression' }))
    expect(telecharger).toHaveBeenCalledOnce()
    const [nom, texte] = telecharger.mock.calls[0] as [string, string]
    expect(nom).toMatch(/^duel-carbone-progression-\d{4}-\d{2}-\d{2}\.json$/)
    const contenu = JSON.parse(texte)
    expect(contenu).toMatchObject({
      compte: 'joueur@exemple.fr',
      records: { entrainement: null, survie: "12 duels d'affilée" },
      duelsDuJour: [{ jour: '08/12/2026', score: '8/10', compteAuRangDuJour: true }],
      carnet: { gestesDecouverts: 1, gestes: [{ id: geste.id, titre: geste.titre }] },
    })
    expect(serveur.deposer).not.toHaveBeenCalled()
    expect(mesurer).toHaveBeenCalledWith('compte/telecharge')
    expect(screen.getByText(/Ta progression est dans le fichier téléchargé/)).toBeInTheDocument()
  })

  it("changer d'adresse : un Code à la nouvelle adresse, puis elle remplace l'ancienne", async () => {
    const mesurer = vi.fn()
    const serveur = connecte()
    const { onEtat } = await afficher(serveur, undefined, mesurer)
    await cliquer(await screen.findByRole('button', { name: "Changer d'adresse" }))
    expect(screen.getByRole('heading', { name: "Changer d'adresse" })).toHaveFocus()
    await act(async () => {})
    await taper(screen.getByLabelText('Ta nouvelle adresse mail'), ' Nouvelle@Exemple.fr ')
    expect(serveur.demanderUnCodeDAdresse).toHaveBeenCalledWith('nouvelle@exemple.fr', 'jeton-turnstile')
    expect(serveur.demanderUnCode).not.toHaveBeenCalled()
    expect(mesurer).not.toHaveBeenCalledWith('compte/code-demande')
    await taper(screen.getByLabelText('Le code reçu par mail'), '123 456')
    expect(serveur.changerDAdresse).toHaveBeenCalledWith('nouvelle@exemple.fr', '123456')
    expect(screen.getByText(/Ton compte est relié à nouvelle@exemple.fr/)).toHaveTextContent('Ton ancienne adresse a reçu un mail')
    expect(screen.getByText(/Cet appareil est connecté au compte/)).toHaveTextContent('nouvelle@exemple.fr')
    expect(onEtat).toHaveBeenLastCalledWith({ ...CONNECTE, adresse: 'nouvelle@exemple.fr' })
    expect(mesurer).toHaveBeenCalledWith('compte/adresse-changee')
  })

  it("changer d'adresse vers une adresse qui a déjà un compte : refusé après le Code, l'adresse ne change pas", async () => {
    const serveur = connecte({ changerDAdresse: vi.fn(async () => 'prise' as const) })
    await afficher(serveur)
    await cliquer(await screen.findByRole('button', { name: "Changer d'adresse" }))
    await act(async () => {})
    await taper(screen.getByLabelText('Ta nouvelle adresse mail'), 'prise@exemple.fr')
    await taper(screen.getByLabelText('Le code reçu par mail'), '123456')
    expect(screen.getByText("Cette adresse a déjà son propre compte, et deux comptes ne se réunissent pas. Ton adresse n'a pas changé.").closest('[role="alert"]')).not.toBeNull()
  })

  it("changer pour la même adresse : refusé sans rien demander au serveur", async () => {
    const serveur = connecte()
    await afficher(serveur)
    await cliquer(await screen.findByRole('button', { name: "Changer d'adresse" }))
    await act(async () => {})
    await taper(screen.getByLabelText('Ta nouvelle adresse mail'), 'Joueur@exemple.fr')
    expect(serveur.demanderUnCodeDAdresse).not.toHaveBeenCalled()
    expect(screen.getByText("C'est déjà l'adresse de ton compte.").closest('[role="alert"]')).not.toBeNull()
  })

  it("la progression d'un compte supprimé : « L'ajouter à mon compte » la verse dans celui-ci", async () => {
    const synchronisation = fausseSynchronisation({ synchroniser: vi.fn(async () => 'autre-compte' as const), ajouter: vi.fn(async () => ({ joker: 'gagne' as const })) })
    const { onProgression } = await afficher(connecte(), undefined, undefined, synchronisation)
    await cliquer(await screen.findByRole('button', { name: "L'ajouter à mon compte" }))
    expect(synchronisation.ajouter).toHaveBeenCalledOnce()
    expect(synchronisation.remplacer).not.toHaveBeenCalled()
    expect(screen.getByText(/Cette progression a rejoint ton compte/)).toHaveTextContent('Un joker t\'est offert')
    expect(onProgression).toHaveBeenCalled()
  })

  it("sur un aperçu seulement, les essais de l'inactivité ; un compte supprimé déconnecte la page", async () => {
    const serveur = connecte({ essayerLInactivite: vi.fn(async (etape: 'avis' | 'suppression') => ({ avis: etape === 'avis' ? 1 : 0, supprimes: etape === 'avis' ? 0 : 1 })) }, { ...CONNECTE, essai: true })
    await afficher(serveur)
    await cliquer(await screen.findByRole('button', { name: "23 mois sans visite : l'avis" }))
    expect(screen.getByText('Tâche du matin : 1 avis envoyé(s), 0 compte(s) supprimé(s).')).toBeInTheDocument()
    await cliquer(screen.getByRole('button', { name: '2 ans sans visite : la suppression' }))
    expect(screen.getByText('Tâche du matin : 0 avis envoyé(s), 1 compte(s) supprimé(s).')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Retrouver ma progression')
  })

  it("en production, pas d'essais", async () => {
    await afficher(connecte())
    await screen.findByRole('button', { name: 'Supprimer mon compte' })
    expect(screen.queryByRole('heading', { name: "Essais de l'aperçu" })).not.toBeInTheDocument()
  })
})
