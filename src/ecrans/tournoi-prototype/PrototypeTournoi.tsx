/**
 * PROTOTYPE JETABLE des écrans du Tournoi, sur « /#prototype-tournoi » : ne pas fusionner.
 *
 * La question : à quoi ressemble le Tournoi dans le jeu ? Trois formes pour le Classement, l'accueil et la fin du Duel du
 * jour, deux pour le podium, une seule pour le reste. Les vrais écrans Accueil et EcranFin servent de décor. La barre
 * noire du bas change d'écran et de réglage ; tout est dans l'adresse, donc un lien rouvre exactement le même affichage.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { EntreeDuCompte } from '../../composants/EntreeDuCompte.tsx'
import '../../composants/InvitationInstallation.css'
import { partieDuJour, type Calendrier } from '../../domaine/calendrier.ts'
import { moinsEmetteur, plusEmetteur } from '../../domaine/duel.ts'
import { numeroDuJour } from '../../domaine/jour.ts'
import { lignesDuRecapitulatif } from '../../domaine/recapitulatif.ts'
import { DUELS_THEMATIQUES } from '../../donnees/duels-thematiques.ts'
import { chargerCalendrier, GESTES_CALCULES } from '../../donnees/index.ts'
import { naviguer } from '../../navigateur/adresse.ts'
import { Accueil } from '../Accueil.tsx'
import { EcranFin } from '../EcranFin.tsx'
import '../compte/EcranCompte.css'
import { Classement, type FormeDuClassement } from './Classement.tsx'
import {
  Choix, CompteDuTournoi, Creer, Entree, Gerer, Impasse, Invitation, Inviter, MesTournois, Pseudo, Resultat, TaperLeCode, Tournoi,
  type Aller, type Organisation,
} from './Ecrans.tsx'
import { dateDuJour, MOI, NOM, rangDe, vue, type PlaceVoulue, type Vue } from './faux.ts'
import { AUTRES_IDEES, dire, GROUPES, type Cle } from './textes.ts'
import './prototype.css'

const RACINE = '#prototype-tournoi'
type Reglages = Record<string, string>
type Reglage = { nom: string; libelle: string; valeurs: [string, string][]; /** Une vraie question de forme : des boutons plutôt qu'une liste. */ forme?: boolean }
type Scene = { cle: string; groupe: string; titre: string; note: string; reglages: Reglage[]; rendu: (r: Reglages, aller: Aller) => ReactNode }

const OUI_NON: [string, string][] = [['oui', 'oui'], ['non', 'non']]
const JOUEURS: Reglage = { nom: 'joueurs', libelle: 'Joueurs', valeurs: [['8', '8'], ['3', '3'], ['15', '15'], ['30', '30'], ['1', '1 (seul)']] }
const PLACE: Reglage = { nom: 'place', libelle: 'Ma place', valeurs: [['milieu', 'milieu'], ['podium', 'podium'], ['premier', 'seul en tête'], ['egalite', 'en tête à égalité'], ['manque', 'moins de 5 jours']] }
const FORME: Reglage = { nom: 'forme', libelle: 'Classement', forme: true, valeurs: [['A', 'A Fenêtre'], ['B', 'B Page'], ['C', 'C Semaine']] }
const VISIBLES: Reglage = { nom: 'lignes', libelle: 'Lignes (forme A)', valeurs: [['5', '5'], ['7', '7'], ['9', '9']] }
const JOUR: Reglage = { nom: 'jour', libelle: 'Jour', valeurs: [['4', '4 (jeudi)'], ['0', 'avant le départ'], ['1', '1 (lundi)'], ['2', '2 (mardi)'], ['6', '6 (samedi)'], ['7', '7 (dimanche)']] }

const PSEUDOS: Reglage = { nom: 'pseudos', libelle: 'Pseudos', valeurs: [['courts', 'courts'], ['longs', 'très longs']] }

const vueDe = (r: Reglages, jour = Number(r.jour ?? 4), joue = r.joue !== 'non'): Vue =>
  vue({ n: Number(r.joueurs ?? 8), place: (r.place ?? 'milieu') as PlaceVoulue, jour, joue: jour === 0 ? false : joue, parti: r.parti === 'oui', longs: r.pseudos === 'longs' })

/** Mon score du jour, pour que l'écran de fin et le Classement disent la même chose. */
const scoreDuJour = (v: Vue) => {
  const c = vue({ n: v.n, place: 'milieu', jour: 8, joue: true }).moi.cases[Math.max(0, Math.min(6, v.jour - 1))]
  const mien = v.moi.cases[v.jour - 1]
  return mien && 'score' in mien ? mien.score : 'score' in c ? c.score : 7
}

// ── Le Tournoi sur l'accueil et à la fin du Duel du jour ─────────────────────────────────────────────────────────

type Entrant = { nom: string; texte: string }
/** Ce que l'on dit d'un Tournoi en une ligne. */
function enUneLigne(v: Vue): string {
  if (v.jour === 0) return dire('jourAvant', { debut: 'lundi 4 janvier' })
  if (v.jour === 7) return dire('dernierTitre')
  if (!v.joue) return dire('carteOntJoue', { n: v.ontJoue, total: v.n })
  return dire('rangSur', { rang: rangDe(v.moi), n: v.n })
}
const tournoisDe = (v: Vue, plusieurs: boolean): Entrant[] => [
  { nom: NOM, texte: enUneLigne(v) },
  ...(plusieurs ? [{ nom: 'Les voisins du 3e', texte: v.joue ? '1er sur 5' : '2 sur 5 ont joué' }, { nom: 'Club de lecture', texte: 'Départ lundi 11 janvier' }] : []),
]

function LigneDeTournoi({ t, onOuvrir }: { t: Entrant; onOuvrir: () => void }) {
  return (
    <button type="button" className="tp-carte-tournoi" onClick={onOuvrir}>
      <span>
        <b>{t.nom}</b>
        <small>{t.texte}</small>
      </span>
      <span aria-hidden="true">›</span>
    </button>
  )
}

function Annonce({ etat, aller }: { etat: string; aller: Aller }) {
  const [fermee, setFermee] = useState(false)
  if (fermee) return null
  if (etat === 'attente' || etat === 'tard') return <p className="tp-annonce tp-annonce--info">{dire(etat === 'attente' ? 'attente' : 'tropTard')}</p>
  if (etat === 'resultat') {
    return (
      <section className="tp-annonce">
        <p>
          <span aria-hidden="true">🏆 </span>
          <b>{dire('annonceTitre')}</b>
        </p>
        <button type="button" className="bouton" onClick={() => aller('resultat')}>
          {dire('annonceBouton')}
        </button>
      </section>
    )
  }
  return (
    <section className="tp-annonce">
      <p>
        <b>{dire('relanceTitre')}</b>
        <br />
        {dire('relanceTexte', { debut: 'lundi 11', fin: 'dimanche 17 janvier' })}
      </p>
      <div className="tp-actions">
        <button type="button" className="bouton" onClick={() => aller('pseudo', { propose: 'oui' })}>
          {dire('relanceRejoindre')}
        </button>
        <button type="button" className="bouton bouton--secondaire" onClick={() => setFermee(true)}>
          {dire('relanceNon')}
        </button>
      </div>
    </section>
  )
}

function AccueilDuTournoi({ r, aller }: { r: Reglages; aller: Aller }) {
  const lendemain = ['tard', 'resultat', 'relance'].includes(r.etat)
  const jour = r.etat === 'depart' ? 0 : ['sept', 'attente'].includes(r.etat) ? 7 : lendemain ? 8 : 4
  const joue = ['apres', 'sept', 'attente', 'depart'].includes(r.etat)
  const v = vueDe({ ...r, parti: 'non' }, jour, joue)
  const score = scoreDuJour(v)
  const date = dateDuJour(jour)
  const sans = r.etat === 'sans'
  const liste = tournoisDe(v, r.tournois === 'trois')
  const ouvrir = (i: number) => () => (i === 0 ? aller('tournoi', { jour: String(jour), joue: joue ? 'oui' : 'non' }) : aller('mes-tournois'))
  const enCours = !sans && !lendemain
  const bandeau =
    enCours && r.forme === 'C' ? (
      <div className="tp-bandeau" role="group" aria-label={dire('cartePlusieurs')}>
        {liste.map((t, i) => (
          <button key={t.nom} type="button" onClick={ouvrir(i)}>
            <span aria-hidden="true">🏆 </span>
            <b>{t.nom}</b> {t.texte}
          </button>
        ))}
      </div>
    ) : null
  return (
    <Accueil
      jour={date}
      numero={numeroDuJour(date)}
      situation={joue || sans ? 'aujourdhui' : 'hier'}
      resultat={{ score, bonnes: Array.from({ length: 10 }, (_, i) => (i * 7) % 10 < score) }}
      rang={{ type: 'pourcentage', pourcentage: 64 }}
      scoreHier={8}
      serie={12}
      jokers={1}
      record={9}
      calendrierPret
      onJouerDuJour={() => aller('fin', { jour: String(Math.min(7, Math.max(1, jour))) })}
      onPartieLibre={() => {}}
      onRevoir={() => aller('fin')}
      onTutoriel={() => {}}
      survie={{ enCours: false, record: 14, onLancer: () => {} }}
      carnet={{ decouverts: 64, total: 132 }}
      tournoi={{
        haut: (
          <>
            {['attente', 'tard', 'resultat', 'relance'].includes(r.etat) && <Annonce etat={r.etat} aller={aller} />}
          </>
        ),
        carte:
          enCours && r.forme === 'B' ? (
            <button type="button" className="tp-ligne-accueil" onClick={r.tournois === 'trois' ? () => aller('mes-tournois') : ouvrir(0)}>
              <span aria-hidden="true">🏆 </span>
              {r.tournois === 'trois' ? (
                <b>{dire('cartePlusieursCourt', { n: 3 })}</b>
              ) : (
                <>
                  <b>{NOM}</b> {liste[0].texte}
                </>
              )}
              <span aria-hidden="true"> ›</span>
            </button>
          ) : null,
        apres:
          enCours && r.forme === 'A' ? (
            <section className="accueil__carte tp-accueil-carte">
              <p className="accueil__etiquette">{dire(liste.length > 1 ? 'cartePlusieurs' : 'carteUn')}</p>
              {liste.map((t, i) => (
                <LigneDeTournoi key={t.nom} t={t} onOuvrir={ouvrir(i)} />
              ))}
            </section>
          ) : (
            bandeau
          ),
        aPlusieurs: sans ? (
          <div className="accueil__seance">
            <button type="button" className="bouton bouton--secondaire" onClick={() => aller('choix')}>
              {dire('entreeBouton')}
            </button>
            <p className="accueil__discret">{dire('entreeAide')}</p>
          </div>
        ) : null,
      }}
    />
  )
}

/** La fin du Duel du jour : un bouton (A), une carte avec les voisins (B), ou les Tournois que l'on fait glisser (C). */
function FinDuDuel({ r, calendrier, aller }: { r: Reglages; calendrier: Calendrier; aller: Aller }) {
  const jour = Number(r.jour ?? 4)
  const v = vueDe(r, jour, true)
  const score = scoreDuJour(v)
  const date = dateDuJour(jour)
  const [duels] = useState(() => partieDuJour(calendrier, date, GESTES_CALCULES, DUELS_THEMATIQUES))
  const choix = duels.map((d, i) => ((i * 7) % 10 < score ? plusEmetteur(d) : moinsEmetteur(d)).id)
  const plusieurs = r.tournois === 'trois'
  const dernier = jour === 7
  const ouvrir = () => aller('tournoi', { jour: String(jour), joue: 'oui' })
  const mini = (
    <section className="tp-fin-carte">
      <p className="accueil__etiquette">{plusieurs || r.forme === 'C' ? NOM : dire('finCarteTitre')}</p>
      {dernier ? (
        <p className="tp-resultat-demain">{dire('dernierTitre')}</p>
      ) : (
        <>
          <p className="tp-maplace">
            <b>{dire('rangSur', { rang: rangDe(v.moi), n: v.n })}</b>
            <span>{dire('totalSur', { total: v.moi.total })}</span>
          </p>
          <Classement v={v} forme="A" visibles={3} />
        </>
      )}
      <button type="button" className="bouton bouton--secondaire" onClick={ouvrir}>
        {dire('inviterSuite')}
      </button>
    </section>
  )
  const autre = (nom: string, texte: string) => (
    <section className="tp-fin-carte">
      <p className="accueil__etiquette">{nom}</p>
      <p className="tp-maplace">
        <b>{texte}</b>
      </p>
      <button type="button" className="bouton bouton--secondaire" onClick={ouvrir}>
        {dire('inviterSuite')}
      </button>
    </section>
  )
  const tournoi =
    r.reseau === 'non' ? (
      <p className="tp-annonce tp-annonce--info">{dire('attente')}</p>
    ) : r.forme === 'A' ? (
      <button type="button" className="bouton bouton--secondaire tp-fin-bouton" onClick={plusieurs ? () => aller('mes-tournois') : ouvrir}>
        <span aria-hidden="true">🏆 </span>
        {plusieurs ? dire('finPlusieurs', { n: 3 }) : dernier ? dire('finDernier') : dire('finBouton', { rang: rangDe(v.moi), n: v.n })}
      </button>
    ) : r.forme === 'B' ? (
      <>
        {mini}
        {plusieurs && (
          <button type="button" className="lien-bouton tp-retour" onClick={() => aller('mes-tournois')}>
            {dire('finPlusieurs', { n: 3 })}
          </button>
        )}
      </>
    ) : (
      <div className={plusieurs ? 'tp-glisse' : undefined}>
        {mini}
        {plusieurs && autre('Les voisins du 3e', '1er sur 5')}
        {plusieurs && autre('Club de lecture', 'Départ lundi 11 janvier')}
      </div>
    )
  return (
    <EcranFin
      lignes={lignesDuRecapitulatif(duels, choix)}
      score={score}
      total={10}
      onRejouer={() => {}}
      partieDuJour={{ numero: numeroDuJour(date), serie: 12, jokers: 1, rang: { type: 'pourcentage', pourcentage: 64 } }}
      survie={{ enCours: false, record: 14, onLancer: () => {} }}
      tournoi={tournoi}
    />
  )
}

/** La fin, une fois le calendrier (un fichier à part) arrivé. */
function FinChargee({ r, aller }: { r: Reglages; aller: Aller }) {
  const [calendrier, setCalendrier] = useState<Calendrier | null>(null)
  useEffect(() => void chargerCalendrier().then(setCalendrier), [])
  return calendrier && <FinDuDuel r={r} calendrier={calendrier} aller={aller} />
}

function TousLesTextes() {
  return (
    <article className="compte tp-textes">
      <h2>Tous les textes</h2>
      <p>Chaque texte a un numéro : « A6 : plutôt… » suffit pour le corriger. Les noms et les chiffres sont des exemples.</p>
      {GROUPES.map((g) => (
        <section key={g.lettre}>
          <h3>
            {g.lettre}. {g.titre}
          </h3>
          <dl>
            {Object.keys(g.textes).map((cle, i) => (
              <div key={cle}>
                <dt>
                  {g.lettre}
                  {i + 1}
                </dt>
                <dd>
                  {dire(cle as Cle)}
                  {AUTRES_IDEES.filter(([c]) => c === cle).map(([, idee]) => (
                    <small key={idee}>Autre idée : {idee}</small>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </article>
  )
}

// ── La liste des écrans ──────────────────────────────────────────────────────────────────────────────────────────

const SCENES: Scene[] = [
  {
    cle: 'accueil', groupe: 'Pendant la semaine', titre: "L'accueil",
    note: 'Choisi : le bandeau (C), sous la carte du Duel du jour. A et B restent là pour comparer. « État » montre aussi le 7e jour, le score en attente et le matin du résultat.',
    reglages: [
      { nom: 'forme', libelle: 'Accueil', forme: true, valeurs: [['C', 'C Bandeau ✓'], ['A', 'A Carte'], ['B', 'B Ligne']] },
      { nom: 'etat', libelle: 'État', valeurs: [['apres', "j'ai joué"], ['avant', "je n'ai pas joué"], ['depart', 'avant le départ'], ['sept', '7e jour'], ['attente', 'score pas envoyé'], ['tard', 'score trop tard'], ['resultat', 'résultat tombé'], ['relance', 'Paul relance'], ['sans', 'aucun tournoi']] },
      { nom: 'tournois', libelle: 'Tournois', valeurs: [['un', '1'], ['trois', '3']] },
      JOUEURS,
    ],
    rendu: (r, aller) => <AccueilDuTournoi r={r} aller={aller} />,
  },
  {
    cle: 'fin', groupe: 'Pendant la semaine', titre: 'La fin du Duel du jour',
    note: 'Choisi : A, un simple bouton qui dit déjà la place. B : une carte avec les voisins de classement. C : les tournois que l\'on fait glisser. À regarder aussi avec 3 tournois, et le 7e jour.',
    reglages: [
      { nom: 'forme', libelle: 'Fin', forme: true, valeurs: [['A', 'A Bouton'], ['B', 'B Carte'], ['C', 'C À glisser']] },
      { nom: 'tournois', libelle: 'Tournois', valeurs: [['un', '1'], ['trois', '3']] },
      { ...JOUR, valeurs: JOUR.valeurs.filter(([j]) => j !== '0') },
      { nom: 'reseau', libelle: 'Réseau', valeurs: OUI_NON }, PLACE, JOUEURS,
    ],
    rendu: (r, aller) => <FinChargee r={r} aller={aller} />,
  },
  {
    cle: 'tournoi', groupe: 'Pendant la semaine', titre: 'Le classement',
    note: 'Choisi : A, une fenêtre de quelques lignes, centrée sur toi, qui défile à part. B : toute la liste dans la page, et ta ligne reste collée au bord. C : comme B, avec les 7 jours de chacun sous les yeux. À essayer avec 30 joueurs. Touche un joueur pour voir sa semaine.',
    reglages: [FORME, JOUEURS, PSEUDOS, JOUR, { nom: 'joue', libelle: "J'ai joué", valeurs: OUI_NON }, VISIBLES, PLACE, { nom: 'organise', libelle: 'Organisé par', valeurs: [['lea', 'Léa'], ['moi', 'moi'], ['reprise', 'moi, après Léa']] }],
    rendu: (r, aller) => <Tournoi v={vueDe(r)} forme={r.forme as FormeDuClassement} visibles={Number(r.lignes)} organisation={r.organise as Organisation} aller={aller} />,
  },
  {
    cle: 'mes-tournois', groupe: 'Pendant la semaine', titre: 'Mes tournois',
    note: 'La liste, pour qui joue plusieurs tournois. Les tournois terminés y restent 30 jours.',
    reglages: [], rendu: (r, aller) => <MesTournois v={vueDe(r, 4)} aller={aller} />,
  },
  {
    cle: 'gerer', groupe: 'Pendant la semaine', titre: 'Gérer, ou quitter',
    note: 'L\'organisateur renomme, retire, réinvite et supprime. Un joueur change son pseudo ou quitte. Essaie les pseudos « Paul » (pris) et « nul » (refusé).',
    reglages: [{ nom: 'role', libelle: 'Je suis', valeurs: [['organisateur', 'organisateur'], ['joueur', 'joueur'], ['fini', 'joueur, tournoi terminé']] }],
    rendu: (r, aller) => <Gerer v={vueDe(r, 4)} role={r.role} aller={aller} />,
  },
  { cle: 'choix', groupe: 'Créer et inviter', titre: 'Jouer un tournoi', note: 'Ouvert depuis l\'accueil quand on n\'a aucun tournoi : créer, ou taper un code.', reglages: [], rendu: (_, aller) => <Choix aller={aller} /> },
  {
    cle: 'creer', groupe: 'Créer et inviter', titre: 'Créer un tournoi',
    note: 'Un nom, un départ, un pseudo. Le lundi, « Aujourd\'hui » passe en premier. Essaie le nom « nul » (refusé).',
    reglages: [{ nom: 'quand', libelle: 'On est', valeurs: [['jeudi', 'jeudi'], ['lundi', 'lundi']] }, { nom: 'plein', libelle: 'Déjà dans 5 tournois', valeurs: [['non', 'non'], ['oui', 'oui']] }],
    rendu: (r, aller) => r.plein === 'oui' ? <Impasse titre="cinqTitre" texte="cinqTexte" bouton="cinqBouton" onBouton={() => aller('mes-tournois')} aller={aller} /> : <Creer jour={r.quand as 'jeudi' | 'lundi'} relance={false} aller={aller} />,
  },
  {
    cle: 'inviter', groupe: 'Créer et inviter', titre: 'Inviter',
    note: 'Le lien d\'abord, puis le QR code et le code. Le QR code marche : il ouvre l\'invitation du prototype sur ton téléphone.',
    reglages: [{ nom: 'moment', libelle: 'Moment', valeurs: [['creation', 'juste après la création'], ['semaine', 'pendant la semaine'], ['relance', 'après « Recommencer »']] }],
    rendu: (r, aller) => <Inviter moment={r.moment} aller={aller} />,
  },
  {
    cle: 'invitation', groupe: 'Rejoindre', titre: "L'invitation reçue",
    note: 'Ce que montre le lien, avant tout compte. « État » montre l\'entrée en retard et les cas où l\'on ne peut pas entrer.',
    reglages: [
      { nom: 'etat', libelle: 'État', valeurs: [['avant', 'pas commencé'], ['jour2', 'jour 2'], ['jour5', 'jour 5, en retard'], ['jour7', 'dernier jour'], ['complet', 'complet'], ['termine', 'terminé'], ['supprime', 'supprimé'], ['retire', 'place retirée'], ['cinq', 'déjà dans 5 tournois']] },
      { nom: 'connecte', libelle: 'Connecté', valeurs: [['non', 'non'], ['oui', 'oui']] },
    ],
    rendu: (r, aller) => <Invitation etat={r.etat} connecte={r.connecte === 'oui'} aller={aller} />,
  },
  { cle: 'code', groupe: 'Rejoindre', titre: 'Taper le code du tournoi', note: 'N\'importe quel code de 6 caractères marche. « SEANCE » est celui d\'une séance, « 000000 » est inconnu.', reglages: [], rendu: (_, aller) => <TaperLeCode aller={aller} /> },
  { cle: 'mail', groupe: 'Rejoindre', titre: 'Le compte : adresse', note: 'L\'écran actuel du Compte, avec un titre et une phrase pour le tournoi.', reglages: [], rendu: (_, aller) => <CompteDuTournoi etape="adresse" aller={aller} /> },
  { cle: 'code-mail', groupe: 'Rejoindre', titre: 'Le compte : code reçu', note: 'Jamais « code » seul : ici, c\'est « le code reçu par mail ».', reglages: [], rendu: (_, aller) => <CompteDuTournoi etape="code" aller={aller} /> },
  {
    cle: 'pseudo', groupe: 'Rejoindre', titre: 'Le pseudo',
    note: 'Essaie « Léa » ou « Paul » (pris) et « nul » (refusé). Choisi : sans la phrase sur la confiance.',
    reglages: [{ nom: 'confiance', libelle: 'Phrase sur la confiance', forme: true, valeurs: [['non', 'Sans ✓'], ['oui', 'Avec']] }, { nom: 'propose', libelle: 'Dernier pseudo proposé', valeurs: [['non', 'non'], ['oui', 'oui']] }],
    rendu: (r, aller) => <Pseudo propose={r.propose === 'oui'} confiance={r.confiance === 'oui'} aller={aller} />,
  },
  {
    cle: 'entree', groupe: 'Rejoindre', titre: "Juste après l'entrée",
    note: 'Ce qui compte déjà, puis le rappel du matin, qui promet aussi le résultat.',
    reglages: [{ nom: 'duel', libelle: 'Duel du jour', valeurs: [['ajouer', 'pas encore joué'], ['joue', 'déjà joué'], ['avant', 'tournoi pas commencé']] }, { nom: 'rappel', libelle: 'Rappel', valeurs: [['propose', 'proposé'], ['iphone', 'sur iPhone'], ['deja', 'déjà actif']] }],
    rendu: (r, aller) => <Entree duel={r.duel} rappel={r.rappel} aller={aller} />,
  },
  {
    cle: 'notification', groupe: 'La fin et la suite', titre: 'Le rappel du matin',
    note: 'Le matin du résultat, ce texte remplace celui de tous les jours pour les joueurs du tournoi.',
    reglages: [],
    rendu: (_, aller) => (
      <div className="tp-veille">
        <p className="tp-veille__heure">07:00</p>
        <p>lundi 11 janvier</p>
        <button type="button" className="tp-notification" onClick={() => aller('accueil', { etat: 'resultat' })}>
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="36" height="36" />
          <span>
            <b>Duel Carbone</b>
            {dire('notification')}
          </span>
        </button>
      </div>
    ),
  },
  {
    cle: 'resultat', groupe: 'La fin et la suite', titre: 'Le podium et le résultat',
    note: 'Choisi : A, des marches, qui restent en haut du résultat. « Pseudos » montre le pire cas, 20 caractères. B : des lignes comme en séance, qui laissent la place. « Ma place » change la phrase. Regarde aussi l\'égalité en tête, et un joueur parti.',
    reglages: [
      { nom: 'podium', libelle: 'Podium', forme: true, valeurs: [['A', 'A Marches'], ['B', 'B Lignes']] }, PLACE, JOUEURS, PSEUDOS,
      { nom: 'devoiler', libelle: 'Animation', valeurs: OUI_NON }, { nom: 'parti', libelle: 'Un joueur parti', valeurs: [['non', 'non'], ['oui', 'oui']] },
      { nom: 'relance', libelle: 'Relance', valeurs: [['personne', 'personne'], ['paul', 'Paul a relancé']] }, { ...FORME, forme: false }, VISIBLES,
    ],
    rendu: (r, aller) => <Resultat v={vueDe(r, 8)} podium={r.podium as 'A' | 'B'} devoiler={r.devoiler === 'oui'} forme={r.forme as FormeDuClassement} visibles={Number(r.lignes)} relance={r.relance} aller={aller} />,
  },
  {
    cle: 'recommencer', groupe: 'La fin et la suite', titre: 'Recommencer',
    note: `Rempli d'avance : le même nom et le même pseudo (${MOI}). Le lundi, « Aujourd'hui » est choisi.`,
    reglages: [{ nom: 'quand', libelle: 'On est', valeurs: [['lundi', 'lundi'], ['jeudi', 'jeudi']] }],
    rendu: (r, aller) => <Creer jour={r.quand as 'jeudi' | 'lundi'} relance aller={aller} />,
  },
  { cle: 'textes', groupe: 'Les textes', titre: 'Tous les textes', note: 'Pour valider les textes un par un, par leur numéro.', reglages: [], rendu: () => <TousLesTextes /> },
]

/** Réglages gardés d'un écran à l'autre : changer de nombre de joueurs une fois suffit. */
const GARDES = ['joueurs', 'place']

function lire(ancre: string): { scene: Scene; reglages: Reglages } {
  const [chemin, question = ''] = ancre.slice(RACINE.length).replace(/^\//, '').split('?')
  const scene = SCENES.find((s) => s.cle === chemin) ?? SCENES[0]
  const demandes = Object.fromEntries(new URLSearchParams(question))
  const reglages: Reglages = {}
  for (const nom of GARDES) if (demandes[nom]) reglages[nom] = demandes[nom]
  for (const { nom, valeurs } of scene.reglages) reglages[nom] = valeurs.some(([v]) => v === demandes[nom]) ? demandes[nom] : valeurs[0][0]
  return { scene, reglages }
}

const ecrire = (cle: string, reglages: Reglages) => {
  const question = new URLSearchParams(reglages).toString()
  return `${RACINE}/${cle}${question ? `?${question}` : ''}`
}

export function PrototypeTournoi({ ancre }: { ancre: string }) {
  const { scene, reglages } = lire(ancre)
  const aller: Aller = (cle, voulus = {}) => {
    const gardes = Object.fromEntries(GARDES.filter((g) => reglages[g]).map((g) => [g, reglages[g]]))
    naviguer(ecrire(cle, { ...gardes, ...voulus }))
  }
  // Chaque écran repart du haut (le Classement se recentre ensuite de lui-même).
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [scene.cle])
  return (
    <>
      <div className="page tp-page">
        <header className="entete">
          <h1>
            <a className="entete__lien" href={`${RACINE}/accueil`}>
              <img className="entete__logo" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="36" height="36" />
              Duel Carbone
            </a>
          </h1>
          <EntreeDuCompte compte={null} relie surLaPage={false} />
        </header>
        <main key={ancre}>{scene.rendu(reglages, aller)}</main>
      </div>
      <Barre scene={scene} reglages={reglages} aller={aller} />
    </>
  )
}

/** La barre du prototype : changer d'écran, de forme et de réglage. Elle ne fait pas partie de ce qu'on juge. */
function Barre({ scene, reglages, aller }: { scene: Scene; reglages: Reglages; aller: Aller }) {
  const [repliee, setRepliee] = useState(false)
  const [menu, setMenu] = useState(false)
  const index = SCENES.indexOf(scene)
  const voisine = (pas: number) => aller(SCENES[(index + pas + SCENES.length) % SCENES.length].cle)
  useEffect(() => {
    const auClavier = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest('input, textarea, select, dialog')) return
      if (e.key === 'ArrowLeft') voisine(-1)
      if (e.key === 'ArrowRight') voisine(1)
    }
    window.addEventListener('keydown', auClavier)
    return () => window.removeEventListener('keydown', auClavier)
  })
  const regler = (nom: string, valeur: string) => aller(scene.cle, { ...reglages, [nom]: valeur })
  if (repliee) {
    return (
      <button type="button" className="tp-barre tp-barre--repliee" onClick={() => setRepliee(false)}>
        Prototype ▴
      </button>
    )
  }
  return (
    <nav className="tp-barre" aria-label="Prototype">
      {menu && (
        <div className="tp-barre__menu">
          {[...new Set(SCENES.map((s) => s.groupe))].map((groupe) => (
            <section key={groupe}>
              <h4>{groupe}</h4>
              {SCENES.filter((s) => s.groupe === groupe).map((s) => (
                <button key={s.cle} type="button" aria-current={s === scene || undefined} onClick={() => (setMenu(false), aller(s.cle))}>
                  {s.titre}
                </button>
              ))}
            </section>
          ))}
        </div>
      )}
      <div className="tp-barre__ligne">
        <button type="button" aria-label="Écran précédent" onClick={() => voisine(-1)}>
          ◀
        </button>
        <button type="button" className="tp-barre__titre" aria-expanded={menu} onClick={() => setMenu(!menu)}>
          {index + 1}/{SCENES.length} {scene.titre} {menu ? '▾' : '▴'}
        </button>
        <button type="button" aria-label="Écran suivant" onClick={() => voisine(1)}>
          ▶
        </button>
        <button type="button" aria-label="Replier la barre" onClick={() => setRepliee(true)}>
          –
        </button>
      </div>
      <details className="tp-barre__note">
        <summary>À regarder</summary>
        {scene.note}
      </details>
      {scene.reglages.length > 0 && (
        <div className="tp-barre__reglages">
          {scene.reglages.map((g) =>
            g.forme ? (
              <span key={g.nom} className="tp-barre__formes" role="group" aria-label={g.libelle}>
                {g.valeurs.map(([valeur, libelle]) => (
                  <button key={valeur} type="button" aria-pressed={reglages[g.nom] === valeur} onClick={() => regler(g.nom, valeur)}>
                    {libelle}
                  </button>
                ))}
              </span>
            ) : (
              <label key={g.nom}>
                {g.libelle}
                <select value={reglages[g.nom]} onChange={(e) => regler(g.nom, e.target.value)}>
                  {g.valeurs.map(([valeur, libelle]) => (
                    <option key={valeur} value={valeur}>
                      {libelle}
                    </option>
                  ))}
                </select>
              </label>
            ),
          )}
        </div>
      )}
    </nav>
  )
}
