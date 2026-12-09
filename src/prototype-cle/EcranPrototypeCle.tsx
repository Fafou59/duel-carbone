/**
 * PROTOTYPE JETABLE (branche prototype/cle-d-acces) : se connecter par clé d'accès, sans e-mail ni identifiant.
 * La question, le serveur et la commande pour tout effacer sont décrits dans serveur/prototype-cle.ts.
 */
import { useEffect, useRef, useState } from 'react'
import { appliquerNouvelleVersion, useNouvelleVersion } from '../navigateur/mise-a-jour.ts'
import {
  decrireLAppareil,
  envoyerLaSignature,
  expliquer,
  fabriquerUneCle,
  lireLEtat,
  nomDuTrousseau,
  plusUn,
  seDeconnecter,
  signerUnDefi,
  synchronisation,
  type CleDuCompte,
  type Compte,
  type Etat,
} from './cle.ts'
import './EcranPrototypeCle.css'

type Ton = 'info' | 'bon' | 'mauvais'
type Ligne = { heure: string; ton: Ton; titre: string; detail?: string }

const JOURNAL = 'prototype-cle-journal'
const SIGNES: Record<Ton, string> = { info: '·', bon: '✓', mauvais: '✗' }

function relireLeJournal(): Ligne[] {
  try {
    const lignes: unknown = JSON.parse(localStorage.getItem(JOURNAL) ?? '[]')
    return Array.isArray(lignes) ? (lignes as Ligne[]) : []
  } catch {
    return []
  }
}

const enTexte = (lignes: Ligne[]) =>
  lignes.map(({ heure, ton, titre, detail }) => `${heure} ${SIGNES[ton]} ${titre}${detail ? `\n    ${detail}` : ''}`).join('\n')

const decrireLaCle = (cle: CleDuCompte) => `${nomDuTrousseau(cle.trousseau)} ; ${synchronisation(cle)} ; signature ${cle.algorithme}`

export function EcranPrototypeCle() {
  const [compte, setCompte] = useState<Compte | null>(null)
  const [message, setMessage] = useState<{ ton: Ton; texte: string } | null>(null)
  const [occupe, setOccupe] = useState(true)
  const [journal, setJournal] = useState(relireLeJournal)
  const [signature, setSignature] = useState<unknown>(null)
  const nouvelleVersion = useNouvelleVersion()
  const pret = useRef(false)
  const possible = 'PublicKeyCredential' in window

  const noter = (ton: Ton, titre: string, detail?: string) =>
    setJournal((avant) => [...avant, { heure: new Date().toLocaleTimeString('fr-FR'), ton, titre, detail }].slice(-80))

  useEffect(() => {
    try {
      localStorage.setItem(JOURNAL, JSON.stringify(journal))
    } catch {
      // Stockage plein ou interdit : le journal reste à l'écran.
    }
  }, [journal])

  /** Le déroulé commun à tous les boutons : noter, agir, afficher le résultat ou l'erreur exacte. */
  async function faire(titre: string, action: () => Promise<{ etat: Etat; bilan: string }>) {
    setOccupe(true)
    setMessage(null)
    noter('info', `— ${titre} —`)
    try {
      const { etat, bilan } = await action()
      setCompte(etat.compte)
      setMessage({ ton: 'bon', texte: bilan })
      noter('bon', bilan)
    } catch (erreur) {
      setMessage({ ton: 'mauvais', texte: expliquer(erreur) })
      noter('mauvais', expliquer(erreur), erreur instanceof Error ? `texte exact : ${erreur.name}: ${erreur.message}` : String(erreur))
    } finally {
      setOccupe(false)
    }
  }

  const suivre = (titre: string, detail?: string) => noter('info', titre, detail)

  useEffect(() => {
    if (pret.current) return // React appelle deux fois cet effet pendant le développement.
    pret.current = true
    void (async () => {
      noter('info', '— Page ouverte —', await decrireLAppareil())
      try {
        const etat = await lireLEtat()
        setCompte(etat.compte)
        noter('info', etat.compte ? `Déjà connecté (cookie) à « ${etat.compte.nom} », nombre ${etat.compte.nombre}` : 'Pas connecté sur cet appareil')
      } catch (erreur) {
        setMessage({ ton: 'mauvais', texte: expliquer(erreur) })
        noter('mauvais', expliquer(erreur))
      }
      setOccupe(false)
    })()
  }, [])

  const creer = () =>
    faire('Créer mon Compte', async () => {
      const etat = await fabriquerUneCle('creer', suivre)
      suivre('La clé', decrireLaCle(etat.compte!.cles[0]))
      return { etat, bilan: `Compte créé, et te voilà connecté : « ${etat.compte!.nom} ».` }
    })

  const connecter = () =>
    faire('Me connecter', async () => {
      const signee = await signerUnDefi(suivre)
      setSignature(signee)
      const etat = await envoyerLaSignature(signee)
      const cle = etat.compte!.cles.find((c) => c.utilisee)
      if (cle) suivre('La clé', decrireLaCle(cle))
      return { etat, bilan: `Compte retrouvé : « ${etat.compte!.nom} », nombre ${etat.compte!.nombre}.` }
    })

  const ajouter = () =>
    faire('Ajouter une autre clé', async () => {
      const etat = await fabriquerUneCle('ajouter', suivre)
      suivre('La nouvelle clé', decrireLaCle(etat.compte!.cles.at(-1)!))
      return { etat, bilan: `Clé ajoutée : ton Compte en a maintenant ${etat.compte!.cles.length}.` }
    })

  const rejouer = () =>
    faire('Rejouer la dernière signature', async () => {
      const etat = await envoyerLaSignature(signature)
      return { etat, bilan: 'ANORMAL : le serveur a accepté deux fois la même signature.' }
    })

  async function copier() {
    try {
      await navigator.clipboard.writeText(`${window.location.host}\n${enTexte(journal)}`)
      setMessage({ ton: 'bon', texte: 'Journal copié : colle-le dans la conversation avec Claude.' })
    } catch {
      setMessage({ ton: 'mauvais', texte: 'Le navigateur refuse la copie : sélectionne le journal à la main.' })
    }
  }

  return (
    <main className="page pc">
      <p className="pc__bandeau">Prototype jetable</p>
      <h1>Se connecter par clé d’accès</h1>
      <p>
        Une clé créée ici est attachée à l’adresse <strong className="pc__adresse">{window.location.hostname}</strong>. Elle ne
        marchera pas sur duelcarbone.fr, et tout sera effacé après les essais.
      </p>

      {!possible && <p className="pc__message pc__message--mauvais">Ce navigateur ne connaît pas les clés d’accès.</p>}
      {nouvelleVersion && (
        <button type="button" className="bouton bouton--secondaire" onClick={appliquerNouvelleVersion}>
          Charger la nouvelle version du prototype
        </button>
      )}

      {compte ? (
        <section className="pc__carte" aria-label="Mon Compte">
          <p className="pc__nom">{compte.nom}</p>
          <p className="pc__nombre">
            Nombre gardé par le serveur : <strong>{compte.nombre}</strong>
          </p>
          <div className="pc__boutons">
            <button
              type="button"
              className="bouton"
              disabled={occupe}
              onClick={() => faire('Ajouter 1', async () => {
                const etat = await plusUn()
                return { etat, bilan: `Le nombre vaut maintenant ${etat.compte!.nombre}.` }
              })}
            >
              Ajouter 1
            </button>
            <button type="button" className="bouton bouton--secondaire" disabled={occupe || !possible} onClick={ajouter}>
              Ajouter une {compte.cles.length === 1 ? 'deuxième' : 'autre'} clé
            </button>
            <button
              type="button"
              className="bouton bouton--secondaire"
              disabled={occupe}
              onClick={() => faire('Me déconnecter', async () => ({ etat: await seDeconnecter(), bilan: 'Déconnecté. Ta clé reste dans ton trousseau.' }))}
            >
              Me déconnecter
            </button>
          </div>
          <h2>{compte.cles.length === 1 ? 'Ma clé' : `Mes ${compte.cles.length} clés`}</h2>
          <ul className="pc__cles">
            {compte.cles.map((cle) => (
              <li key={cle.creeeLe}>
                <strong>{nomDuTrousseau(cle.trousseau)}</strong>
                {cle.utilisee && ' (a ouvert cette Connexion)'}
                <br />
                {synchronisation(cle)}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <div className="pc__boutons">
          <button type="button" className="bouton" disabled={occupe || !possible} onClick={creer}>
            Créer mon Compte
          </button>
          <button type="button" className="bouton bouton--secondaire" disabled={occupe || !possible} onClick={connecter}>
            Me connecter
          </button>
        </div>
      )}

      <p className={`pc__message pc__message--${message?.ton ?? 'info'}`} role="status">
        {message?.texte}
      </p>

      {signature !== null && (
        <section className="pc__defi">
          <h2>À quoi sert le défi ?</h2>
          <p>
            Imagine un voleur qui a copié la signature que tu viens d’envoyer. Ce bouton la renvoie telle quelle : le serveur doit
            la refuser, car son défi a déjà servi.
          </p>
          <button type="button" className="bouton bouton--secondaire" disabled={occupe} onClick={rejouer}>
            Rejouer la dernière signature
          </button>
        </section>
      )}

      <section>
        <h2>Journal</h2>
        <p className="pc__discret">Il reste sur cet appareil. Copie-le avant de vider les données du navigateur.</p>
        <div className="pc__boutons">
          <button type="button" className="bouton bouton--secondaire" onClick={copier}>
            Copier le journal
          </button>
          <button type="button" className="bouton bouton--secondaire" onClick={() => setJournal([])}>
            Effacer le journal
          </button>
        </div>
        <ol className="pc__journal">
          {journal.map((ligne, i) => (
            <li key={i} className={`pc__ligne pc__ligne--${ligne.ton}`}>
              <span className="pc__heure">{ligne.heure}</span> {SIGNES[ligne.ton]} {ligne.titre}
              {ligne.detail && <span className="pc__detail">{ligne.detail}</span>}
            </li>
          ))}
        </ol>
      </section>

      <p>
        <a href="#">Retour au jeu</a>
      </p>
    </main>
  )
}
