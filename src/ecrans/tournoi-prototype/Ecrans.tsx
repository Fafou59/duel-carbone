/** PROTOTYPE JETABLE : les écrans du Tournoi hors accueil et fin de Partie. Aucun serveur, rien n'est gardé. */
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { ETAPES } from '../../composants/etapes-installation.ts'
import { partager, type ResultatPartage } from '../../navigateur/partager.ts'
import { QrCode } from '../animation/QrCode.tsx'
import { Classement, Podium, type FormeDuClassement } from './Classement.tsx'
import { CODE, MEDAILLES, MOI, NOM, phraseDeFin, rangDe, type Vue } from './faux.ts'
import { dire, type Cle } from './textes.ts'

/** Aller à un autre écran du prototype, avec des réglages. */
export type Aller = (ecran: string, reglages?: Record<string, string>) => void

export function Ecran({ titre, surtitre, children }: { titre: string; surtitre?: ReactNode; children: ReactNode }) {
  return (
    <article className="compte tp-ecran">
      {surtitre}
      <h2>{titre}</h2>
      {children}
    </article>
  )
}

const Retour = ({ aller, vers = 'accueil', texte = '← Retour au jeu' }: { aller: Aller; vers?: string; texte?: string }) => (
  <p>
    <button type="button" className="lien-bouton tp-retour" onClick={() => aller(vers)}>
      {texte}
    </button>
  </p>
)

/** Un champ et, dessous, son erreur. */
function Champ({ libelle, valeur, onValeur, erreur, maximum, code = false, type = 'text' }: { libelle: string; valeur: string; onValeur: (v: string) => void; erreur?: string | null; maximum: number; code?: boolean; type?: string }) {
  const id = useId()
  return (
    <div className="tp-champ">
      <label htmlFor={id}>{libelle}</label>
      <input
        id={id}
        type={type}
        className={code ? 'tp-champ__code' : undefined}
        value={valeur}
        onChange={(e) => onValeur([...e.target.value].slice(0, maximum).join(''))}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={!!erreur}
        aria-describedby={`${id}-erreur`}
      />
      <p id={`${id}-erreur`} role="alert" className="tp-erreur">
        {erreur}
      </p>
    </div>
  )
}

const sansAccent = (texte: string) => texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
/** Pour essayer : « Léa » et « Paul » sont pris, « nul » est refusé. */
function erreurDePseudo(pseudo: string): string | null {
  const p = sansAccent(pseudo)
  if (!p) return dire('pseudoVide')
  if (p === 'nul') return dire('pseudoRefuse')
  if (p === 'lea' || p === 'paul') return dire('pseudoPris')
  return null
}

// ── Créer et inviter ─────────────────────────────────────────────────────────────────────────────────────────────

export function Choix({ aller }: { aller: Aller }) {
  return (
    <Ecran titre={dire('choixTitre')}>
      <p className="compte__chapo">{dire('regle')}</p>
      <div className="tp-actions">
        <button type="button" className="bouton" onClick={() => aller('creer')}>
          {dire('creerTitre')}
        </button>
        <button type="button" className="bouton bouton--secondaire" onClick={() => aller('code')}>
          {dire('choixCode')}
        </button>
      </div>
      <Retour aller={aller} />
    </Ecran>
  )
}

/** Les départs possibles : le jeudi 7 (une semaine ordinaire) ou le lundi 11 (le matin du résultat). */
const DEPARTS = {
  jeudi: { aujourdhui: ['jeudi 7', 'mercredi 13 janvier'], lundi: ['lundi 11', 'dimanche 17 janvier'] },
  lundi: { aujourdhui: ['lundi 11', 'dimanche 17 janvier'], lundi: ['lundi 18', 'dimanche 24 janvier'] },
}

export function Creer({ jour, relance, aller }: { jour: 'jeudi' | 'lundi'; relance: boolean; aller: Aller }) {
  const [nom, setNom] = useState(relance ? NOM : '')
  const [pseudo, setPseudo] = useState(relance ? MOI : '')
  const [depart, setDepart] = useState<'aujourdhui' | 'lundi'>(jour === 'lundi' ? 'aujourdhui' : 'lundi')
  const [erreurs, setErreurs] = useState<{ nom: string | null; pseudo: string | null }>({ nom: null, pseudo: null })
  const soumettre = (e: FormEvent) => {
    e.preventDefault()
    const n = sansAccent(nom)
    const suite = { nom: !n || n === 'nul' ? dire('nomRefuse') : null, pseudo: sansAccent(pseudo) === 'nul' ? dire('pseudoRefuse') : pseudo.trim() ? null : dire('pseudoVide') }
    setErreurs(suite)
    if (!suite.nom && !suite.pseudo) aller('inviter', { moment: relance ? 'relance' : 'creation' })
  }
  return (
    <Ecran titre={dire(relance ? 'recommencerTitre' : 'creerTitre')}>
      <p className="compte__chapo">{dire(relance ? 'recommencerTexte' : 'regle')}</p>
      <form className="compte__carte" onSubmit={soumettre} noValidate>
        <Champ libelle={dire('nomLibelle')} valeur={nom} onValeur={setNom} erreur={erreurs.nom} maximum={40} />
        <fieldset className="tp-departs">
          <legend>{dire('departLibelle')}</legend>
          {(jour === 'lundi' ? (['aujourdhui', 'lundi'] as const) : (['lundi', 'aujourdhui'] as const)).map((d) => (
            <label key={d} className={depart === d ? 'tp-depart tp-depart--choisi' : 'tp-depart'}>
              <input type="radio" name="depart" checked={depart === d} onChange={() => setDepart(d)} />
              <span>
                <b>{dire(d === 'lundi' ? 'departLundi' : 'departAujourdhui')}</b>
                <small>{dire('departDates', { debut: DEPARTS[jour][d][0], fin: DEPARTS[jour][d][1] })}</small>
              </span>
            </label>
          ))}
        </fieldset>
        <Champ libelle={dire('pseudoCreer')} valeur={pseudo} onValeur={setPseudo} erreur={erreurs.pseudo} maximum={20} />
        <p className="compte__aide">{dire('pseudoVie')}</p>
        <button type="submit" className="bouton">
          {dire('creerBouton')}
        </button>
      </form>
      <Retour aller={aller} />
    </Ecran>
  )
}

/** Un message et un ou deux boutons : les cas où l'on ne peut pas entrer ou créer. */
export function Impasse({ titre, texte, bouton, onBouton, aller }: { titre: Cle; texte: Cle; bouton?: Cle; onBouton?: () => void; aller: Aller }) {
  return (
    <Ecran titre={dire(titre)}>
      <p className="compte__chapo">{dire(texte)}</p>
      {bouton && (
        <button type="button" className="bouton" onClick={onBouton}>
          {dire(bouton)}
        </button>
      )}
      <Retour aller={aller} />
    </Ecran>
  )
}

/** L'adresse que l'on partage vraiment ici : la page d'invitation du prototype, pour l'essayer sur un téléphone. */
const adresseDEssai = () => `${window.location.origin}/#prototype-tournoi/invitation`

export function Inviter({ moment, aller }: { moment: string; aller: Aller }) {
  const [resultat, setResultat] = useState<ResultatPartage | null>(null)
  const envoyer = async () => setResultat(await partager(dire('inviterMessage', { lien: adresseDEssai() })))
  const texte: Cle = moment === 'creation' ? 'inviterCree' : moment === 'relance' ? 'recommencerCree' : 'inviterDeja'
  return (
    <Ecran titre={dire('inviterTitre')}>
      <p className="compte__chapo">{dire(texte)}</p>
      <button type="button" className="bouton fin__gros" onClick={envoyer}>
        {dire('inviterBouton')}
      </button>
      <div role="status" className="tp-statut">
        {resultat === 'copie' && <p>{dire('inviterCopie')}</p>}
      </div>
      <section className="compte__carte tp-qr">
        <p>{dire('inviterQr')}</p>
        <QrCode texte={adresseDEssai()} taille={180} />
      </section>
      <section className="compte__carte">
        <p>{dire('inviterCode')}</p>
        <p className="tp-code">{CODE}</p>
      </section>
      <button type="button" className="bouton bouton--secondaire" onClick={() => aller('tournoi', { jour: '0' })}>
        {dire('inviterSuite')}
      </button>
    </Ecran>
  )
}

// ── Rejoindre ────────────────────────────────────────────────────────────────────────────────────────────────────

const ETATS_D_INVITATION: Record<string, { ligne: Cle; valeurs?: Record<string, string | number>; n: number }> = {
  avant: { ligne: 'invitationAvant', n: 6 },
  jour2: { ligne: 'invitationTot', valeurs: { reste: 6 }, n: 7 },
  jour5: { ligne: 'invitationTard', valeurs: { points: 30 }, n: 7 },
  jour7: { ligne: 'invitationDernier', n: 8 },
}

export function Invitation({ etat, connecte, aller }: { etat: string; connecte: boolean; aller: Aller }) {
  if (etat === 'complet') return <Impasse titre="completTitre" texte="completTexte" bouton="creerTitre" onBouton={() => aller('creer')} aller={aller} />
  if (etat === 'termine') return <Impasse titre="termineTitre" texte="termineTexte" bouton="creerTitre" onBouton={() => aller('creer')} aller={aller} />
  if (etat === 'supprime') return <Impasse titre="introuvableTitre" texte="introuvableTexte" aller={aller} />
  if (etat === 'retire') return <Impasse titre="retireTitre" texte="retireTexte" aller={aller} />
  if (etat === 'cinq') return <Impasse titre="cinqTitre" texte="cinqTexte" bouton="cinqBouton" onBouton={() => aller('mes-tournois')} aller={aller} />
  const e = ETATS_D_INVITATION[etat] ?? ETATS_D_INVITATION.avant
  return (
    <Ecran titre={NOM} surtitre={<p className="tp-surtitre">{dire('invitationTitre')}</p>}>
      <ul className="tp-faits">
        <li>{dire('invitationDates')}</li>
        <li>{dire('invitationJoueurs', { n: e.n })}</li>
      </ul>
      <p>{dire('regle')}</p>
      <p>
        <b>{dire(e.ligne, e.valeurs)}</b>
      </p>
      <button type="button" className="bouton fin__gros" onClick={() => aller(connecte ? 'pseudo' : 'mail')}>
        {dire('invitationBouton')}
      </button>
      {!connecte && <p className="compte__aide">{dire('invitationCompte')}</p>}
      <Retour aller={aller} />
    </Ecran>
  )
}

export function TaperLeCode({ aller }: { aller: Aller }) {
  const [code, setCode] = useState('')
  const [erreur, setErreur] = useState<'codeInconnu' | 'codeSeance' | null>(null)
  const soumettre = (e: FormEvent) => {
    e.preventDefault()
    // Pour essayer : « SEANCE » est celui d'une séance ; tout code qui contient un zéro est inconnu.
    if (code === 'SEANCE') setErreur('codeSeance')
    else if (code.length !== 6 || code.includes('0')) setErreur('codeInconnu')
    else aller('invitation', { etat: 'avant' })
  }
  return (
    <Ecran titre={dire('codeTitre')}>
      <form className="compte__carte" onSubmit={soumettre} noValidate>
        <Champ libelle={dire('codeLibelle')} valeur={code} onValeur={(v) => setCode(v.toUpperCase().replace(/[\s-]/g, ''))} erreur={erreur && dire(erreur)} maximum={8} code />
        {erreur === 'codeSeance' ? (
          <button type="button" className="bouton bouton--secondaire">
            {dire('codeSeanceBouton')}
          </button>
        ) : (
          <p className="compte__aide">{dire('codeAide')}</p>
        )}
        <button type="submit" className="bouton">
          {dire('relanceRejoindre')}
        </button>
      </form>
      <Retour aller={aller} />
    </Ecran>
  )
}

/** L'adresse puis le code reçu : les écrans actuels du Compte, avec un autre titre et une autre introduction. */
export function CompteDuTournoi({ etape, aller }: { etape: 'adresse' | 'code'; aller: Aller }) {
  const [valeur, setValeur] = useState('')
  return (
    <Ecran titre={dire('compteTitre')} surtitre={<p className="tp-surtitre">{NOM}</p>}>
      <p className="compte__chapo">{dire('compteTexte')}</p>
      <form
        key={etape}
        className="compte__carte"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          setValeur('')
          aller(etape === 'adresse' ? 'code-mail' : 'pseudo')
        }}
      >
        {etape === 'adresse' ? (
          <p>Pas de mot de passe : on t'envoie un code à 6 chiffres par mail. Créer son compte ou s'y reconnecter, c'est la même démarche.</p>
        ) : (
          <p>
            Un code vient de partir à l'adresse <b>sam@exemple.fr</b>. Il est valable 10 minutes.
          </p>
        )}
        <Champ libelle={etape === 'adresse' ? 'Ton adresse mail' : dire('codeMailLibelle')} valeur={valeur} onValeur={setValeur} maximum={60} code={etape === 'code'} />
        <button type="submit" className="bouton">
          {etape === 'adresse' ? 'Recevoir un code' : 'Me connecter'}
        </button>
        <p className="compte__aide">
          {etape === 'adresse' ? "Tu as moins de 15 ans ? Parles-en d'abord à un parent." : "Rien reçu ? Vérifie l'adresse et regarde dans les indésirables."}
        </p>
      </form>
    </Ecran>
  )
}

export function Pseudo({ propose, confiance, aller }: { propose: boolean; confiance: boolean; aller: Aller }) {
  const [pseudo, setPseudo] = useState(propose ? MOI : '')
  const [erreur, setErreur] = useState<string | null>(null)
  return (
    <Ecran titre={dire('pseudoTitre')} surtitre={<p className="tp-surtitre">{NOM}</p>}>
      <form
        className="compte__carte"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          const probleme = erreurDePseudo(pseudo)
          setErreur(probleme)
          if (!probleme) aller('entree')
        }}
      >
        <Champ libelle={dire('pseudoLibelle')} valeur={pseudo} onValeur={(v) => (setPseudo(v), setErreur(null))} erreur={erreur} maximum={20} />
        <p>{dire('pseudoVie')}</p>
        {confiance && <p className="compte__aide">{dire('pseudoConfiance')}</p>}
        <button type="submit" className="bouton">
          {dire('pseudoBouton')}
        </button>
      </form>
    </Ecran>
  )
}

/** Juste après l'entrée : ce qui compte déjà, puis le Rappel du matin. */
export function Entree({ duel, rappel, aller }: { duel: string; rappel: string; aller: Aller }) {
  const [etat, setEtat] = useState<'propose' | 'actif' | 'ferme'>(rappel === 'deja' ? 'ferme' : 'propose')
  const [deplie, setDeplie] = useState(false)
  const iphone = rappel === 'iphone'
  return (
    <Ecran titre={dire('entreTitre')} surtitre={<p className="tp-surtitre">{NOM}</p>}>
      {duel !== 'avant' && <p className="compte__chapo">{dire(duel === 'joue' ? 'entreCompte' : 'entreAJouer')}</p>}
      {duel === 'avant' && <p className="compte__chapo">{dire('attenteDepart')}</p>}
      <div className="tp-actions">
        {duel === 'ajouer' && (
          <button type="button" className="bouton" onClick={() => aller('fin')}>
            {dire('jouerBouton')}
          </button>
        )}
        <button type="button" className={duel === 'ajouer' ? 'bouton bouton--secondaire' : 'bouton'} onClick={() => aller('tournoi', { jour: duel === 'avant' ? '0' : '2', joue: duel === 'joue' ? 'oui' : 'non' })}>
          {dire('inviterSuite')}
        </button>
      </div>
      {etat !== 'ferme' && (
        <section className="installation">
          <h3>{dire('rappelTitre')}</h3>
          {etat === 'propose' ? <p>{dire(iphone ? 'rappelIphone' : 'rappelTexte')}</p> : <p role="status">{dire('rappelActif')}</p>}
          {etat === 'propose' && (
            <div className="installation__actions">
              <button type="button" className="bouton" aria-expanded={iphone ? deplie : undefined} onClick={() => (iphone ? setDeplie(!deplie) : setEtat('actif'))}>
                {iphone ? "Comment l'installer ?" : 'Activer le rappel'}
              </button>
              <button type="button" className="bouton bouton--secondaire" onClick={() => setEtat('ferme')}>
                Non merci
              </button>
            </div>
          )}
          {deplie && (
            <ol className="installation__etapes">
              {ETAPES['safari-ios'].map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ol>
          )}
        </section>
      )}
    </Ecran>
  )
}

// ── Le Tournoi, pendant la semaine ───────────────────────────────────────────────────────────────────────────────

export type Organisation = 'lea' | 'moi' | 'reprise'

export function Tournoi({ v, forme, visibles, organisation, aller }: { v: Vue; forme: FormeDuClassement; visibles: number; organisation: Organisation; aller: Aller }) {
  const [actualise, setActualise] = useState(false)
  const jour = v.jour === 0 ? dire('jourAvant', { debut: 'lundi 4 janvier' }) : v.jour === 7 ? dire('jourDernier') : dire('jourN', { jour: v.jour })
  const aJouer = v.jour >= 1 && !v.joue
  const message: Cle | null = v.n === 1 ? 'seul' : v.jour === 0 ? 'attenteDepart' : v.jour === 7 ? 'dernierTexte' : v.joue ? null : v.jour === 1 ? 'premierJour' : 'avantDeJouer'
  return (
    <Ecran titre={NOM} surtitre={<p className="tp-surtitre">{jour}</p>}>
      <p className="tp-discret">{organisation === 'lea' ? dire('organisePar') : organisation === 'moi' ? dire('organiseToi') : dire('organiseReprise')}</p>
      {v.jour === 7 && v.n > 1 && <p className="tp-resultat-demain">{dire('dernierTitre')}</p>}
      {message && <p>{dire(message)}</p>}
      {aJouer && (
        <button type="button" className="bouton" onClick={() => aller('fin', { jour: String(Math.max(1, v.jour)) })}>
          {dire('jouerBouton')}
        </button>
      )}
      {!v.sansRang && v.n > 1 && (
        <p className="tp-maplace">
          <b>{dire('rangSur', { rang: rangDe(v.moi), n: v.n })}</b>
          <span>{dire('totalSur', { total: v.moi.total })}</span>
        </p>
      )}
      <Classement v={v} forme={forme} visibles={visibles} onRetirer={organisation === 'lea' ? undefined : () => aller('gerer', { role: 'organisateur' })} />
      <div className="tp-actions">
        <button type="button" className="bouton bouton--secondaire" onClick={() => aller('inviter', { moment: 'semaine' })}>
          {dire('inviter')}
        </button>
        {v.jour > 0 && (
          <button
            type="button"
            className="bouton bouton--secondaire"
            onClick={() => {
              setActualise(true)
              window.setTimeout(() => setActualise(false), 1500)
            }}
          >
            {actualise ? '✓' : dire('actualiser')}
          </button>
        )}
      </div>
      <p className="tp-discret">
        {v.jour > 0 && `${dire('regleCourte')} `}
        {dire('effacement')}
      </p>
      <p>
        <button type="button" className="lien-bouton tp-retour" onClick={() => aller('gerer', { role: organisation === 'lea' ? 'joueur' : 'organisateur' })}>
          {dire(organisation === 'lea' ? 'reglagesJoueur' : 'reglages')}
        </button>
      </p>
      <Retour aller={aller} />
    </Ecran>
  )
}

/** Gérer le Tournoi (organisateur), ou son pseudo et le départ (tous les joueurs). */
export function Gerer({ v, role, aller }: { v: Vue; role: string; aller: Aller }) {
  const organisateur = role === 'organisateur'
  const fini = role === 'fini'
  const [nom, setNom] = useState(NOM)
  const [pseudo, setPseudo] = useState(MOI)
  const [erreur, setErreur] = useState<{ nom?: string | null; pseudo?: string | null }>({})
  const [enregistre, setEnregistre] = useState<'nom' | 'pseudo' | null>(null)
  const [retires, setRetires] = useState<string[]>(organisateur ? ['Hugo'] : [])
  const [question, setQuestion] = useState<string | null>(null)
  const [reinvite, setReinvite] = useState<string | null>(null)
  const joueurs = v.lignes.filter((l) => !l.moi && !retires.includes(l.pseudo))
  const confirmation = (titre: string, textes: string[], oui: string, onOui: () => void) => (
    <div className="tp-confirmation">
      <p>
        <b>{titre}</b>
      </p>
      {textes.map((t) => (
        <p key={t}>{t}</p>
      ))}
      <div className="tp-actions">
        <button type="button" className="bouton tp-bouton-danger" onClick={onOui}>
          {oui}
        </button>
        <button type="button" className="bouton bouton--secondaire" onClick={() => setQuestion(null)}>
          {dire('annuler')}
        </button>
      </div>
    </div>
  )
  return (
    <Ecran titre={dire(organisateur ? 'gererTitre' : 'optionsTitre')} surtitre={<p className="tp-surtitre">{NOM}</p>}>
      {organisateur && (
        <form
          className="compte__carte"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            const probleme = !nom.trim() || sansAccent(nom) === 'nul' ? dire('nomRefuse') : null
            setErreur({ nom: probleme })
            setEnregistre(probleme ? null : 'nom')
          }}
        >
          <Champ libelle={dire('nomLibelle')} valeur={nom} onValeur={setNom} erreur={erreur.nom} maximum={40} />
          <button type="submit" className="bouton bouton--secondaire">
            {dire(enregistre === 'nom' ? 'enregistre' : 'enregistrer')}
          </button>
        </form>
      )}
      {!fini && (
        <form
          className="compte__carte"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            const probleme = erreurDePseudo(pseudo)
            setErreur({ pseudo: probleme })
            setEnregistre(probleme ? null : 'pseudo')
          }}
        >
          <Champ libelle={dire('pseudoLibelle')} valeur={pseudo} onValeur={setPseudo} erreur={erreur.pseudo} maximum={20} />
          <button type="submit" className="bouton bouton--secondaire">
            {dire(enregistre === 'pseudo' ? 'enregistre' : 'enregistrer')}
          </button>
        </form>
      )}
      {organisateur && (
        <section className="compte__carte">
          <h3>{dire('joueursTitre')}</h3>
          <ul className="tp-joueurs">
            {joueurs.map((l) => (
              <li key={l.id}>
                <span>{l.pseudo}</span>
                <button type="button" className="lien-bouton tp-danger" onClick={() => setQuestion(l.pseudo)}>
                  {dire('retirer')}
                </button>
                {question === l.pseudo &&
                  confirmation(dire('retirerQuestion', { pseudo: l.pseudo }), [dire('retirerTexte')], dire('retirerOui', { pseudo: l.pseudo }), () => {
                    setRetires([...retires, l.pseudo])
                    setQuestion(null)
                  })}
              </li>
            ))}
          </ul>
          {retires.length > 0 && (
            <>
              <h3>{dire('retiresTitre')}</h3>
              <ul className="tp-joueurs">
                {retires.map((p) => (
                  <li key={p}>
                    <span>{p}</span>
                    <button
                      type="button"
                      className="lien-bouton"
                      onClick={() => {
                        setRetires(retires.filter((x) => x !== p))
                        setReinvite(p)
                      }}
                    >
                      {dire('reinviter')}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {reinvite && (
            <div className="tp-confirmation" role="status">
              <p>{dire('reinviteTexte', { pseudo: reinvite })}</p>
              <button type="button" className="bouton" onClick={() => void partager(dire('inviterMessage', { lien: adresseDEssai() }))}>
                {dire('inviterBouton')}
              </button>
            </div>
          )}
        </section>
      )}
      <section className="tp-sorties">
        {question === 'quitter' ? (
          confirmation(
            dire('quitterQuestion'),
            [dire(fini ? 'quitterFini' : 'quitterTexte'), ...(organisateur ? [dire('quitterOrganisateur')] : [])],
            dire('quitterOui'),
            () => aller('accueil', { etat: 'sans' }),
          )
        ) : (
          <button type="button" className="lien-bouton tp-danger" onClick={() => setQuestion('quitter')}>
            {dire('quitter')}
          </button>
        )}
        {organisateur &&
          (question === 'supprimer' ? (
            confirmation(dire('supprimerQuestion'), [dire('supprimerTexte', { n: v.n })], dire('supprimerOui'), () => aller('accueil', { etat: 'sans' }))
          ) : (
            <button type="button" className="lien-bouton tp-danger" onClick={() => setQuestion('supprimer')}>
              {dire('supprimer')}
            </button>
          ))}
      </section>
      <Retour aller={aller} vers={fini ? 'resultat' : 'tournoi'} texte="← Retour au tournoi" />
    </Ecran>
  )
}

/** Les Tournois d'un joueur qui en a plusieurs. */
export function MesTournois({ v, aller }: { v: Vue; aller: Aller }) {
  const ligne = (nom: string, texte: string, vers: () => void) => (
    <li key={nom}>
      <button type="button" className="tp-carte-tournoi" onClick={vers}>
        <span>
          <b>{nom}</b>
          <small>{texte}</small>
        </span>
        <span aria-hidden="true">›</span>
      </button>
    </li>
  )
  return (
    <Ecran titre={dire('tournoisTitre')}>
      <ul className="tp-cartes">
        {ligne(NOM, `${dire('jourN', { jour: v.jour })}, ${dire('rangSur', { rang: rangDe(v.moi), n: v.n })}`, () => aller('tournoi'))}
        {ligne('Les voisins du 3e', `${dire('jourN', { jour: 2 })}, ${dire('rangSur', { rang: '1er', n: 5 })}`, () => aller('tournoi'))}
        {ligne('Club de lecture', dire('jourAvant', { debut: 'lundi 11 janvier' }), () => aller('tournoi', { jour: '0' }))}
      </ul>
      <h3>{dire('tournoisFinis')}</h3>
      <ul className="tp-cartes">{ligne('Réveillon', dire('rangSur', { rang: '🥉 3e', n: 6 }), () => aller('resultat'))}</ul>
      <div className="tp-actions">
        <button type="button" className="bouton bouton--secondaire" onClick={() => aller('creer')}>
          {dire('creerTitre')}
        </button>
        <button type="button" className="bouton bouton--secondaire" onClick={() => aller('code')}>
          {dire('choixCode')}
        </button>
      </div>
      <Retour aller={aller} />
    </Ecran>
  )
}

// ── La fin ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** Le podium animé (qu'un appui passe), puis sa place, sa phrase et le Classement. */
export function Resultat({ v, podium, devoiler, forme, visibles, relance, aller }: { v: Vue; podium: 'A' | 'B'; devoiler: boolean; forme: FormeDuClassement; visibles: number; relance: string; aller: Aller }) {
  const [moment, setMoment] = useState<'podium' | 'suite'>(devoiler ? 'podium' : 'suite')
  const [partage, setPartage] = useState<ResultatPartage | null>(null)
  const { moi } = v
  const medaille = moi.medaille ? `${MEDAILLES[moi.medaille]} ` : ''
  if (moment === 'podium') {
    return (
      <div className="tp-scene" onClick={() => setMoment('suite')}>
        <p className="tp-surtitre">{NOM}</p>
        <h2>{dire('podiumTitre')}</h2>
        <Podium v={v} forme={podium} anime onFini={() => setMoment('suite')} />
        <button type="button" className="lien-bouton tp-retour">
          {dire('podiumPasser')}
        </button>
      </div>
    )
  }
  return (
    <article className="compte tp-ecran tp-resultat">
      <p className="tp-surtitre">{NOM}</p>
      {podium === 'A' && <Podium v={v} forme="A" anime={false} onFini={() => {}} />}
      <h2 className="tp-resultat__place">{medaille + dire('rangSur', { rang: rangDe(moi), n: v.n })}</h2>
      <p className="tp-resultat__total">{dire('totalSur', { total: moi.total })}</p>
      <p className="tp-resultat__phrase">{dire(phraseDeFin(v))}</p>
      <div className="tp-actions tp-actions--centre">
        {relance === 'paul' ? (
          <button type="button" className="bouton fin__gros" onClick={() => aller('pseudo')}>
            {dire('relanceDejaLa')}
          </button>
        ) : (
          <button type="button" className="bouton fin__gros" onClick={() => aller('recommencer')}>
            {dire('recommencerBouton')}
          </button>
        )}
        <button
          type="button"
          className="bouton bouton--secondaire"
          onClick={async () => setPartage(await partager(dire('partageTexte', { medaille, rang: rangDe(moi), n: v.n, total: moi.total })))}
        >
          {dire('partageBouton')}
        </button>
      </div>
      <div role="status" className="tp-statut">
        {partage === 'copie' && <p>{dire('partageCopie')}</p>}
      </div>
      <Classement v={v} forme={forme} visibles={visibles} centrer={false} />
      <p className="tp-discret">
        {dire('effacement')}
        <br />
        <button type="button" className="lien-bouton tp-lien-discret" onClick={() => setMoment('podium')}>
          {dire('revoirPodium')}
        </button>
        {' · '}
        <button type="button" className="lien-bouton tp-lien-discret" onClick={() => aller('gerer', { role: 'fini' })}>
          {dire('quitter')}
        </button>
      </p>
      <Retour aller={aller} />
    </article>
  )
}
