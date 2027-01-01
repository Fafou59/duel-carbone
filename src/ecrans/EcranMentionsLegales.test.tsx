import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Evenement } from '../navigateur/mesure.ts'
import { EcranMentionsLegales } from './EcranMentionsLegales.tsx'

/** Le nom d'un événement sans sa partie variable : « seance/terminee/12 » → « seance/terminee ». */
type SansNombre<E extends string> = E extends `${infer Debut}/${infer Suite}`
  ? Suite extends `${string}/${string}`
    ? `${Debut}/${SansNombre<Suite>}`
    : {} extends Record<Suite, 1>
      ? Debut
      : `${Debut}/${Suite}`
  : E
/** Les liens marqués ont leur propre paragraphe, hors de la liste : ils sont vérifiés à part. */
type Moment = SansNombre<Exclude<Evenement, `ref/${string}`>>

/**
 * Où la page Mentions parle de chaque événement mesuré. Le type Record oblige à tous les citer : un événement ajouté à
 * `Evenement` (mesure.ts) sans sa ligne ici fait échouer `npm run typecheck`, et une ligne absente de la page fait
 * échouer le test plus bas. Il faut alors ajouter le moment à la liste de la page (texte à valider par Fabien).
 */
const PHRASE_DU_MOMENT: Record<Moment, RegExp> = {
  'partie_lancee/jour': /les parties lancées/,
  'partie_lancee/libre': /les parties lancées/,
  'partie_terminee/jour': /les parties lancées et terminées/,
  'partie_terminee/libre': /les parties lancées et terminées/,
  'duree_partie/jour': /leur durée approximative/,
  'duree_partie/libre': /leur durée approximative/,
  'rejouer/jour': /« Rejouer »/,
  'rejouer/libre': /« Rejouer »/,
  serie: /la longueur de ta série/,
  'serie/30+': /la longueur de ta série/,
  'joker/gagne': /les jokers gagnés/,
  'joker/utilise': /le nombre de jours qu'ils ont protégés/,
  'survie/lancee': /les Survies lancées/,
  'survie/terminee': /les Survies lancées et terminées, avec le nombre de duels gagnés/,
  'survie/terminee/50+': /les Survies lancées et terminées, avec le nombre de duels gagnés/,
  'carnet/ouvert': /l'ouverture du carnet/,
  partage: /les partages, en texte/,
  'partage/image': /les partages, en texte ou en image/,
  'conseil/lien': /le lien « En savoir plus » d'un conseil/,
  'installation/proposee': /les invitations à installer le jeu/,
  'installation/guide': /les invitations à installer le jeu/,
  'installation/acceptee': /les invitations à installer le jeu.*la réponse donnée/,
  'installation/refusee': /les invitations à installer le jeu.*la réponse donnée/,
  'installation/qr': /l'ouverture du QR code sur ordinateur/,
  'notifications/proposees': /les invitations .*à activer le rappel du matin/,
  'notifications/acceptees': /à activer le rappel du matin.*la réponse donnée/,
  'notifications/refusees': /à activer le rappel du matin.*la réponse donnée/,
  'notifications/bloquees': /pour le rappel, aussi le blocage par le navigateur/,
  'compte/invitation/vue': /les invitations .*à créer un compte/,
  'compte/invitation/acceptee': /à créer un compte, et la réponse donnée/,
  'compte/invitation/ecartee': /à créer un compte, et la réponse donnée/,
  'compte/formulaire': /les étapes du compte : formulaire affiché/,
  'compte/code-demande': /les étapes du compte.*code demandé/,
  'compte/plafond': /les étapes du compte.*limite d'envois du jour atteinte/,
  'compte/cree': /les étapes du compte.*création/,
  'compte/connecte': /les étapes du compte.* connexion/,
  'compte/deconnecte': /les étapes du compte.*déconnexion/,
  'compte/adresse-changee': /les étapes du compte.*changement d'adresse/,
  'compte/telecharge': /les étapes du compte.*téléchargement/,
  'compte/supprime': /les étapes du compte.*suppression/,
  'seance/creee': /les séances du mode animation créées/,
  'seance/rejointe': /les séances du mode animation créées, rejointes/,
  'seance/terminee': /les séances du mode animation .*terminées, avec leur nombre de participants/,
  'erreur/script': /les plantages du jeu/,
  'erreur/promesse': /les plantages du jeu/,
}

describe('Page Mentions légales et vie privée', () => {
  it("a son titre, et suit l'ordre décidé : la vie privée d'abord, puis la base légale, les droits et l'éditeur", () => {
    render(<EcranMentionsLegales />)
    expect(screen.getByRole('heading', { level: 2, name: 'Mentions légales et vie privée' })).toHaveFocus()
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Ta vie privée',
      'Pendant une séance du mode animation',
      'Si tu demandes le rappel du matin',
      'Si tu crées un compte',
      'Qui est responsable, et sur quelle base',
      'Tes droits, et la CNIL',
      'Éditeur et hébergeur',
      "Les données de l'ADEME",
    ])
  })

  it("dit ce qu'une Séance du Mode animation garde, combien de temps, et pourquoi sans bandeau (ADR 0007)", () => {
    render(<EcranMentionsLegales />)
    const partie = screen.getByRole('region', { name: 'Pendant une séance du mode animation' })
    expect(partie).toHaveTextContent(/ton téléphone tire au hasard un jeton/)
    expect(partie).toHaveTextContent(/Il ne vaut que pour cette séance/)
    // Le pseudo est toujours demandé (issue 179).
    expect(partie).toHaveTextContent(/le pseudo que tu choisis en entrant \(20 caractères au plus\)/)
    expect(partie).toHaveTextContent(/l'animateur peut le retirer d'un clic/)
    expect(partie).toHaveTextContent(/Jamais ton adresse IP/)
    // Pas « le seul moment » : le Rappel et le Compte gardent aussi des données (issue 235).
    expect(partie).toHaveTextContent(/garde alors quelques données qui te concernent, pour 24 heures au plus/)
    expect(partie).not.toHaveTextContent(/seul moment/)
    // Les durées sont lues dans les règles (REGLES.seance), jamais écrites à la main.
    expect(partie).toHaveTextContent(/La séance se ferme 3 heures après sa création, et tout est effacé du serveur au bout de 24 heures/)
    // L'effacement ne vide pas l'historique de 30 jours que Cloudflare garde de la base de l'objet (ADR 0007).
    expect(partie).toHaveTextContent(/Les copies de sécurité de Cloudflare disparaissent ensuite en 30 jours au plus/)
    expect(partie).toHaveTextContent(/dans l'Union européenne/)
    expect(partie).toHaveTextContent(/Le responsable de ces données est l'éditeur du jeu, pas l'animateur/)
    expect(partie).toHaveTextContent(/strictement nécessaires/)
    expect(partie).toHaveTextContent(/il n'y a donc pas de bandeau à accepter/)
  })

  it('dit ce que le Rappel du matin garde, chez qui il passe, combien de temps, et sur quelle base (ADR 0008)', () => {
    render(<EcranMentionsLegales />)
    const partie = screen.getByRole('region', { name: 'Si tu demandes le rappel du matin' })
    expect(partie).toHaveTextContent(/Le jeu confie alors à son serveur une donnée personnelle, et seulement si tu la demandes/)
    expect(partie).toHaveTextContent(/le jour où tu as ouvert le jeu pour la dernière fois \(le jour seulement, pas l'heure\)/)
    expect(partie).toHaveTextContent(/ni ton score, ni ta série, ni si tu as joué ce jour-là, ni ton adresse IP/)
    expect(partie).toHaveTextContent(/Apple \(Safari, sur iPhone, iPad et Mac\), Google .*, Mozilla \(Firefox\) ou Microsoft/)
    expect(partie).toHaveTextContent(/Le message est chiffré/)
    // La durée est lue dans src/domaine/rappel.ts, comme le serveur.
    expect(partie).toHaveTextContent(/au plus tard 90 jours après ta dernière ouverture du jeu/)
    expect(partie).toHaveTextContent(/ton accord \(article 6\.1\.a du RGPD\)/)
    expect(screen.getByRole('list', { name: 'Les moments comptés' })).toHaveTextContent(/les invitations .*à activer le rappel du matin.*la réponse donnée/)
    expect(screen.getByText(/Sans cookie, sauf celui du compte si tu en crées un \(voir plus bas\)\. Ton navigateur garde, sur cet appareil, ce dont le jeu a besoin : ton record/)).toHaveTextContent(/« Non merci » à l'invitation à installer le jeu, au rappel du matin ou à créer un compte/)
  })

  it('dit ce que le compte garde, qui envoie ses mails, combien de temps, et sur quelle base (ADR 0009)', () => {
    render(<EcranMentionsLegales />)
    const partie = screen.getByRole('region', { name: 'Si tu crées un compte' })
    expect(partie).toHaveTextContent(/Le compte est facultatif, et tout le jeu marche sans lui\. Il sert à une seule chose/)
    // Tout ce que garde la Progression (src/domaine/progression.ts), record de Survie compris.
    expect(partie).toHaveTextContent(
      /les gestes que tu as découverts, les jours où tu as terminé le Duel du jour, ton score et s'il a été compté dans le rang du jour .* ta meilleure série, tes records d'entraînement et de Survie, tes jokers et les jours qu'ils ont protégés/,
    )
    // Les réponses du dernier Duel du jour, à part, effacées par le ménage du matin (serveur/compte.ts).
    expect(partie).toHaveTextContent(/les 10 duels et tes 10 réponses de ton dernier Duel du jour, .* ils sont effacés le lendemain matin/)
    expect(partie).toHaveTextContent(/Ni mot de passe, ni nom, ni adresse IP/)
    expect(partie).toHaveTextContent(/jamais reliées aux totaux du rang du jour ni de la part des réponses/)
    // Les chiffres du code sont lus dans src/domaine/compte.ts, comme le serveur.
    expect(partie).toHaveTextContent(/un code valable 10 minutes/)
    expect(partie).toHaveTextContent(/\(5 au plus\)/)
    expect(partie).toHaveTextContent(/le code part à la nouvelle, et un avis à l'ancienne/)
    // Vérifié le 30/12/2026 dans la page de confidentialité de Scaleway (voir EcranMentionsLegales.tsx).
    expect(partie).toHaveTextContent(/envoyés par Scaleway, une société française, depuis la France et pour notre compte/)
    expect(partie).toHaveTextContent(/aucune image, même cachée pour savoir si tu les as ouverts, et leurs liens mènent au jeu sans te suivre/)
    expect(partie).toHaveTextContent(/l'objet du mail \(où figure le code, qui ne sert plus à rien après 10 minutes\)/)
    expect(partie).toHaveTextContent(/Supprimer ton compte n'efface pas cet historique, et Scaleway ne permet pas pour l'instant d'en retirer une adresse/)
    expect(within(partie).getByRole('link', { name: 'ses explications, en anglais' })).toHaveAttribute(
      'href',
      'https://www.cloudflare.com/turnstile-privacy-policy/',
    )
    expect(partie).toHaveTextContent(/Il dure un an après ta dernière visite/)
    expect(partie).toHaveTextContent(/un repère tiré au hasard, qui ne dit rien de toi/)
    expect(partie).toHaveTextContent(/Te déconnecter efface ta progression de cet appareil : elle t'attend dans ton compte/)
    expect(partie).toHaveTextContent(/contrat entre toi et l'éditeur du jeu est la base légale de ces données \(article 6\.1\.b du RGPD\)/)
    expect(partie).toHaveTextContent(/tu peux télécharger ta progression \(un fichier lisible\), changer d'adresse, et supprimer ton compte à tout moment/)
    expect(partie).toHaveTextContent(/Sans visite pendant 2 ans, le compte est supprimé, après un mail envoyé un mois avant/)
    // Le compte est nommé dans la base légale et dans les droits.
    expect(screen.getByRole('region', { name: 'Qui est responsable, et sur quelle base' })).toHaveTextContent(
      /ton compte si tu en as créé un, sur le contrat qui nous lie/,
    )
    expect(screen.getByRole('region', { name: 'Tes droits, et la CNIL' })).toHaveTextContent(
      /et de ton compte si tu en as créé un, que tu peux supprimer toi-même/,
    )
  })

  it("compte les Séances dans la mesure d'audience, et les nomme dans la base légale", () => {
    render(<EcranMentionsLegales />)
    expect(screen.getByRole('list', { name: 'Les moments comptés' })).toHaveTextContent(
      /les séances du mode animation créées, rejointes et terminées, avec leur nombre de participants/,
    )
    const base = screen.getByRole('region', { name: 'Qui est responsable, et sur quelle base' })
    expect(base).toHaveTextContent(/Pendant une séance du mode animation, le serveur garde aussi ton pseudo, tes réponses et ton jeton, 24 heures au plus/)
  })

  it("nomme le responsable du traitement, et la base légale : l'intérêt légitime, sans accord à demander", () => {
    render(<EcranMentionsLegales />)
    const partie = screen.getByRole('region', { name: 'Qui est responsable, et sur quelle base' })
    expect(partie).toHaveTextContent(/Le responsable du traitement est l'éditeur du jeu, Fabien Lesage/)
    expect(partie).toHaveTextContent(/intérêt légitime \(article 6\.1\.f du RGPD\)/)
    expect(partie).toHaveTextContent(/ne dépose rien sur ton appareil, ni cookie ni autre trace : elle ne demande donc pas ton accord/)
  })

  it("dit où vont les données des prestataires : GoatCounter dans l'UE, Cloudflare encadré hors de l'UE", () => {
    render(<EcranMentionsLegales />)
    const partie = screen.getByRole('region', { name: 'Qui est responsable, et sur quelle base' })
    // Vérifié le 27/11/2026 dans les pages officielles de GoatCounter et de Cloudflare (voir EcranMentionsLegales.tsx).
    expect(partie).toHaveTextContent(/en Finlande et en Allemagne, dans l'Union européenne/)
    expect(partie).toHaveTextContent(/sans jamais l'enregistrer/)
    expect(partie).toHaveTextContent(/Data Privacy Framework/)
    expect(partie).toHaveTextContent(/clauses contractuelles types de la Commission européenne/)
  })

  it('liste les droits et permet de saisir la CNIL, en ligne ou par courrier', () => {
    render(<EcranMentionsLegales />)
    const partie = screen.getByRole('region', { name: 'Tes droits, et la CNIL' })
    expect(partie).toHaveTextContent(/accéder aux données qui te concernent, à les faire corriger ou effacer/)
    expect(within(partie).getByRole('link', { name: 'contact@duelcarbone.fr' })).toHaveAttribute('href', 'mailto:contact@duelcarbone.fr')
    expect(within(partie).getByRole('link', { name: 'adresser une plainte à la CNIL' })).toHaveAttribute(
      'href',
      'https://www.cnil.fr/fr/adresser-une-plainte',
    )
    expect(partie).toHaveTextContent(/3 place de Fontenoy, 75007 Paris/)
  })

  it("reprend les conditions de réutilisation des données de l'ADEME, et précise qu'elles valent pour la France", () => {
    render(<EcranMentionsLegales />)
    expect(screen.getByRole('link', { name: "chiffres de l'ADEME" })).toHaveAttribute('href', 'https://impactco2.fr/doc')
    expect(screen.getByRole('link', { name: /mentions légales d'Impact CO2/i })).toHaveAttribute(
      'href',
      'https://impactco2.fr/mentions-legales',
    )
    expect(screen.getByText(/émissions d'un même geste peuvent être différentes dans un autre pays/)).toBeInTheDocument()
  })

  it("renvoie vers En savoir plus, et garde « Retour au jeu » en bas de l'écran", () => {
    render(<EcranMentionsLegales />)
    expect(screen.getByRole('link', { name: /Pourquoi ce jeu, ses règles/ })).toHaveAttribute('href', '/en-savoir-plus')
    expect(screen.getByRole('link', { name: '← Retour au jeu' })).toHaveAttribute('href', '/')
  })

  it("a son propre sommaire, qui descend à la partie choisie sans changer l'adresse", () => {
    Element.prototype.scrollIntoView = vi.fn()
    render(<EcranMentionsLegales />)
    const sommaire = screen.getByRole('navigation', { name: 'Sommaire' })
    fireEvent.click(within(sommaire).getByRole('link', { name: 'Tes droits, et la CNIL' }))
    expect(window.location.hash).toBe('')
    expect(screen.getByRole('heading', { name: 'Tes droits, et la CNIL' })).toHaveFocus()
  })

  it("donne les mentions légales : éditeur, contact et hébergeur (loi pour la confiance dans l'économie numérique)", () => {
    render(<EcranMentionsLegales />)
    expect(screen.getByRole('heading', { name: 'Éditeur et hébergeur' })).toBeInTheDocument()
    expect(screen.getByText(/Éditeur et directeur de la publication : Fabien Lesage/)).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'contact@duelcarbone.fr' })[0]).toHaveAttribute('href', 'mailto:contact@duelcarbone.fr')
    const hebergeur = screen.getByText(/Hébergeur : Cloudflare, Inc\./)
    expect(hebergeur).toHaveTextContent(/101 Townsend St, San Francisco, CA 94107, États-Unis/)
    expect(hebergeur).toHaveTextContent(/\+1 650 319 8930/)
  })

  it("dit ce qui reste du Duel Carbone du jour sur l'appareil", () => {
    render(<EcranMentionsLegales />)
    expect(screen.getByText(/ta partie du jour \(pour la reprendre ou revoir ton résultat\), ta Survie/)).toBeInTheDocument()
  })

  it("dit ce que la Survie et l'Entraînement gardent sur l'appareil", () => {
    render(<EcranMentionsLegales />)
    expect(screen.getByText(/Sans cookie, sauf celui du compte si tu en crées un \(voir plus bas\)\. Ton navigateur garde, sur cet appareil, ce dont le jeu a besoin : ton record/)).toHaveTextContent(
      /ta Survie et ton entraînement en cours \(pour les reprendre au même duel\), ton record de Survie et les boss thématiques déjà croisés/,
    )
  })

  it("dit ce que l'invitation à installer garde et compte", () => {
    render(<EcranMentionsLegales />)
    expect(screen.getByText(/Sans cookie, sauf celui du compte si tu en crées un \(voir plus bas\)\. Ton navigateur garde, sur cet appareil, ce dont le jeu a besoin : ton record/)).toHaveTextContent(/« Non merci » à l'invitation à installer le jeu/)
    expect(screen.getByRole('list', { name: 'Les moments comptés' })).toHaveTextContent(/les invitations à installer le jeu.* et la réponse donnée.*l'ouverture du QR code sur ordinateur/)
  })

  it('dit que les plantages du jeu sont comptés, sans leur détail', () => {
    render(<EcranMentionsLegales />)
    expect(screen.getByRole('list', { name: 'Les moments comptés' })).toHaveTextContent(/les plantages du jeu, sans leur détail/)
  })

  it("dit ce que contient le texte partagé, et ce qu'il ne contient pas", () => {
    render(<EcranMentionsLegales />)
    expect(screen.getByText(/jamais le nom des gestes/)).toBeInTheDocument()
  })

  it("dit que le navigateur retient un rechargement automatique, le temps de l'onglet (issue 221)", () => {
    render(<EcranMentionsLegales />)
    expect(screen.getByText(/ton navigateur garde aussi une copie de ses fichiers/)).toHaveTextContent(
      /S'il manque un fichier, le jeu recharge la page une seule fois, et ton navigateur retient qu'il l'a fait jusqu'à ce que tu fermes l'onglet/,
    )
  })

  it('dit que le jeu garde une copie de ses fichiers pour marcher sans réseau', () => {
    render(<EcranMentionsLegales />)
    expect(screen.getByText(/marche sans réseau/)).toBeInTheDocument()
  })

  it("nomme l'hébergeur, qui reçoit les demandes du navigateur comme tout hébergeur", () => {
    render(<EcranMentionsLegales />)
    expect(screen.getByText(/Le jeu est hébergé par Cloudflare/)).toHaveTextContent(/adresse IP/)
  })

  it("dit ce que le serveur reçoit et garde (Rang du jour, Taux d'erreur), et ce qu'il ne garde pas", () => {
    render(<EcranMentionsLegales />)
    const paragraphe = screen.getByText(/Pour le rang du jour et la part des réponses identiques à la tienne/)
    expect(paragraphe).toHaveTextContent(/le numéro du duel et les 10 gestes que tu as choisis/)
    expect(paragraphe).toHaveTextContent(/combien de joueurs ont fait 0, 1… 10/)
    expect(paragraphe).toHaveTextContent(/pour chaque paire de gestes, combien de réponses et combien de fausses/)
    expect(paragraphe).toHaveTextContent(/Ni tes choix un par un, ni l'heure, ni ton adresse IP, ni aucun identifiant/)
    expect(paragraphe).toHaveTextContent(/dans l'Union européenne/)
    expect(paragraphe).toHaveTextContent(/L'entraînement fait de même pour la part des réponses .* sans rien pour le rang du jour/)
  })

  it("explique la mesure d'audience : GoatCounter, sans cookie, des chiffres agrégés", () => {
    render(<EcranMentionsLegales />)
    expect(screen.getByRole('link', { name: 'GoatCounter' })).toHaveAttribute('href', 'https://www.goatcounter.com')
    expect(screen.getByText(/Pour savoir si le jeu plaît/)).toHaveTextContent(/sans cookie/)
    const paragraphe = screen.getByText(/GoatCounter ne donne que des chiffres agrégés/)
    // Une Survie envoie son nombre de Duels gagnés (survie/terminee/<score>) : la page doit le dire.
    expect(paragraphe).toHaveTextContent(/ni ton adresse mail, ni tes réponses, ni ton score, sauf celui d'une Survie/)
  })

  it('cite dans la liste chaque événement mesuré par le jeu (issue 235)', () => {
    render(<EcranMentionsLegales />)
    const lignes = within(screen.getByRole('list', { name: 'Les moments comptés' })).getAllByRole('listitem').map((ligne) => ligne.textContent)
    for (const [moment, phrase] of Object.entries(PHRASE_DU_MOMENT)) {
      expect(lignes.some((ligne) => phrase.test(ligne)), `« ${moment} » n'est pas dans la liste des moments comptés`).toBe(true)
    }
  })

  it("dit que la provenance d'un lien marqué est comptée (ref/<provenance>/partie_terminee)", () => {
    render(<EcranMentionsLegales />)
    expect(screen.getByText(/Si tu arrives par un lien marqué/)).toHaveTextContent(/compté avec chaque partie que tu termines/)
  })

  it("dit ce que la Survie envoie : ses réponses par 10 pour le Taux d'erreur, et son score à la mesure", () => {
    render(<EcranMentionsLegales />)
    expect(screen.getByText(/La Survie aussi/)).toHaveTextContent(/ses duels et tes choix par 10, et le reste à la fin/)
    expect(screen.getByRole('list', { name: 'Les moments comptés' })).toHaveTextContent(
      /les Survies lancées et terminées, avec le nombre de duels gagnés d'affilée/,
    )
    expect(screen.getByText(/Rien ne part sans toi/)).toHaveTextContent(/pour une Survie, le nombre de duels gagnés/)
  })
})
