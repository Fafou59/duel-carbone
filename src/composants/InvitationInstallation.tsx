import { useEffect, useId, useRef, useState, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { ADRESSE_DU_JEU } from '../domaine/partage.ts'
import { useGlisserPourFermer } from '../navigateur/glisser.ts'
import {
  ecarterInvitation,
  invitationEcartee,
  useInstallation,
  type Situation,
} from '../navigateur/installation.ts'
import { ETAPES } from './etapes-installation.ts'
import { ADRESSES } from '../navigateur/adresse.ts'
import { sansCompte, useEtatDuCompte } from '../navigateur/invitation-compte.ts'
import { stockageDuNavigateur } from '../navigateur/memoire.ts'
import { mesurer as mesurerPourDeVrai, type Evenement } from '../navigateur/mesure.ts'
import './InvitationInstallation.css'

/**
 * Sur iPhone et iPad, le jeu installé ne partage pas la mémoire du navigateur : il repart d'une progression vide.
 * Quand le Compte est ouvert et que cet appareil n'y est pas connecté, on le dit avant d'installer, pour que le
 * joueur se connecte d'abord et retrouve sa progression dans le jeu installé. Rien sinon (Compte fermé, Android, PC).
 */
export function AvertissementIphone({ situation }: { situation: Situation }) {
  const etat = useEtatDuCompte()
  if (!sansCompte(etat) || (situation !== 'safari-ios' && situation !== 'ios-autre')) return null
  return (
    <p className="installation__avertissement">
      Installer le jeu le sépare de {situation === 'safari-ios' ? 'Safari' : 'ton navigateur'} :{' '}
      <a href={ADRESSES.compte}>connecte-toi d'abord</a> pour garder ta progression.
    </p>
  )
}

type PropsVue = {
  situation: Situation
  /** Ouvre la fenêtre d'installation du navigateur ; vrai si le joueur a installé. */
  installer?: () => Promise<boolean>
  onEcarter: () => void
  mesurer: (evenement: Evenement) => void
  /**
   * Seulement la ligne de l'ordinateur, jamais la carte du téléphone : pour la fin d'une Partie libre (#103).
   * Sur ordinateur, la ligne est discrète et n'a rien à refuser, elle peut revenir à chaque Partie ; sur téléphone,
   * la carte « Installer » / « Non merci » reste réservée à la fin du Duel du jour, pour ne pas insister.
   */
  surOrdinateurSeulement?: boolean
}

/**
 * L'invitation à installer le jeu (#68), à la fin du Duel du jour : un bouton quand le navigateur le permet,
 * les étapes à suivre sur les autres mobiles (repliées sous « Comment l'installer ? »), et sur ordinateur une
 * simple ligne pour les favoris. « Non merci » ferme la carte pour de bon. La ligne de l'ordinateur revient aussi
 * à la fin d'une Partie libre (#103).
 */
export function InvitationInstallationVue({ situation, installer, onEcarter, mesurer, surOrdinateurSeulement = false }: PropsVue) {
  const [fermee, setFermee] = useState(false)
  const [deplie, setDeplie] = useState(false)
  const [qrOuvert, setQrOuvert] = useState(false)
  const idEtapes = useId()
  const ordinateur = situation === 'ordinateur' || situation === 'mac'
  // « visible » ne concerne que la carte du téléphone : elle n'est ni affichée ni comptée en fin de Partie libre.
  const visible = situation !== 'installe' && !ordinateur && !fermee && !surOrdinateurSeulement
  const comptee = useRef(false)
  const guideCompte = useRef(false)

  useEffect(() => {
    if (visible && !comptee.current) {
      comptee.current = true
      mesurer('installation/proposee')
    }
  }, [visible, mesurer])

  // Sur ordinateur, le jeu installé sert peu : pas de carte, juste un rappel discret (ni compté, ni à refuser),
  // dont « joue sur ton téléphone » ouvre le QR code du jeu (#98).
  if (ordinateur) {
    const ouvrirQr = () => {
      mesurer('installation/qr')
      setQrOuvert(true)
    }
    return (
      <>
        <p className="installation-ligne">
          Pour revenir demain : ajoute Duel Carbone à tes favoris ({situation === 'mac' ? '⌘' : 'Ctrl'} + D), ou{' '}
          <button
            type="button"
            className="lien-bouton installation-ligne__qr"
            aria-label="Joue sur ton téléphone : afficher un QR code"
            aria-haspopup="dialog"
            onClick={ouvrirQr}
          >
            joue sur ton téléphone
          </button>
          .
        </p>
        {/* Hors de la phrase : une <dialog> n'a pas sa place dans un paragraphe. */}
        {qrOuvert && createPortal(<FenetreQrCode onFermer={() => setQrOuvert(false)} />, document.body)}
      </>
    )
  }
  if (!visible) return null

  const etapes = situation === 'bouton' ? null : ETAPES[situation]
  const installerMaintenant = async () => {
    const accepte = (await installer?.()) ?? false
    mesurer(accepte ? 'installation/acceptee' : 'installation/refusee')
    if (accepte) setFermee(true)
  }
  const basculerEtapes = () => {
    if (!deplie && !guideCompte.current) {
      guideCompte.current = true
      mesurer('installation/guide')
    }
    setDeplie(!deplie)
  }
  const nonMerci = () => {
    mesurer('installation/refusee')
    onEcarter()
    setFermee(true)
  }

  return (
    <section className="installation" aria-labelledby="installation-titre">
      <h3 id="installation-titre">Reviens demain en une touche</h3>
      <p>Installe Duel Carbone sur ton écran d'accueil : le Duel du jour t'y attendra, même hors ligne.</p>
      <AvertissementIphone situation={situation} />
      <div className="installation__actions">
        {etapes ? (
          <button
            type="button"
            className="bouton"
            aria-expanded={deplie}
            aria-controls={idEtapes}
            onClick={basculerEtapes}
          >
            Comment l'installer ?
          </button>
        ) : (
          <button type="button" className="bouton" onClick={() => void installerMaintenant()}>
            Installer Duel Carbone
          </button>
        )}
        <button type="button" className="bouton bouton--secondaire" onClick={nonMerci}>
          Non merci
        </button>
      </div>
      {/* Toujours là, mais masquée tant qu'elle est repliée : aria-controls désigne ainsi une liste qui existe. */}
      {etapes && (
        <ol id={idEtapes} className="installation__etapes" hidden={!deplie}>
          {etapes.map((etape) => (
            <li key={etape}>{etape}</li>
          ))}
        </ol>
      )}
    </section>
  )
}

/**
 * Le QR code du jeu, à scanner avec l'appareil photo du téléphone (#98). L'image est fabriquée d'avance par
 * npm run qr-code (public/qr-code-pc.svg) ; l'adresse est écrite en clair dessous, pour qui ne peut pas scanner.
 *
 * Comme le détail d'un Duel du Récapitulatif, c'est une balise <dialog> ouverte avec showModal() : le navigateur
 * fournit le fond sombre et la touche Échap, et rend le reste de la page inaccessible tant qu'elle est ouverte.
 */
function FenetreQrCode({ onFermer }: { onFermer: () => void }) {
  const boite = useRef<HTMLDialogElement>(null)
  const croix = useRef<HTMLButtonElement>(null)
  const idTitre = useId()

  useEffect(() => {
    const dialogue = boite.current
    if (dialogue && !dialogue.open) dialogue.showModal()
    croix.current?.focus()
  }, [])

  const fermer = () => boite.current?.close()
  useGlisserPourFermer(boite, fermer)
  // Le fond sombre fait partie de la balise <dialog> : un clic dont la cible est la balise elle-même est un clic
  // sur le fond.
  const surClic = (evenement: MouseEvent<HTMLDialogElement>) => {
    if (evenement.target === evenement.currentTarget) fermer()
  }

  return (
    // Échap ferme la boîte nativement : l'événement « close » nous prévient dans tous les cas.
    <dialog ref={boite} className="fenetre qr-code" aria-labelledby={idTitre} onClose={onFermer} onClick={surClic}>
      <div className="qr-code__entete">
        <h2 id={idTitre}>Joue sur ton téléphone</h2>
        <button ref={croix} type="button" className="qr-code__fermer" aria-label="Fermer" onClick={fermer}>
          {/* La même croix dessinée que le détail d'un Duel : le caractère « × » n'est pas centré partout. */}
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
            <path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      <p>Scanne ce code avec l'appareil photo de ton téléphone : le jeu s'ouvre, et tu pourras l'installer sur ton écran d'accueil.</p>
      {/* 45 cases de 6 px (marge comprise) : des carrés entiers restent nets. */}
      <img className="qr-code__image" src="/qr-code-pc.svg" alt="QR code vers duelcarbone.fr" width={270} height={270} />
      <p className="qr-code__adresse">
        Ou tape l'adresse : <strong>{new URL(ADRESSE_DU_JEU).hostname}</strong>
      </p>
    </dialog>
  )
}

/** L'invitation branchée sur le vrai navigateur : rien si le joueur l'a déjà écartée. */
export function InvitationInstallation({ surOrdinateurSeulement = false }: { surOrdinateurSeulement?: boolean }) {
  const { situation, installer } = useInstallation()
  const [stockage] = useState(stockageDuNavigateur)
  const [ecartee] = useState(() => invitationEcartee(stockage))
  if (ecartee) return null
  return (
    <InvitationInstallationVue
      situation={situation}
      installer={installer}
      onEcarter={() => ecarterInvitation(stockage)}
      mesurer={mesurerPourDeVrai}
      surOrdinateurSeulement={surOrdinateurSeulement}
    />
  )
}

/**
 * Comment installer le jeu, pour la page En savoir plus : toujours disponible, même après « Non merci ».
 * Un bouton quand le navigateur a sa fenêtre d'installation, sinon les étapes du navigateur du joueur.
 */
export function GuideInstallation() {
  const { situation, installer } = useInstallation()
  const [installe, setInstalle] = useState(false)
  if (situation === 'installe' || installe) {
    return <p>C'est déjà fait : tu joues dans le jeu installé. Merci !</p>
  }
  if (situation === 'ordinateur' || situation === 'mac') {
    return (
      <p>
        Sur ordinateur, le plus simple est d'ajouter le jeu à tes favoris ({situation === 'mac' ? '⌘' : 'Ctrl'} + D).
        Pour l'installer sur ton téléphone, ouvre cette page depuis celui-ci : les étapes de ton navigateur
        s'afficheront ici.
      </p>
    )
  }
  if (situation === 'bouton') {
    return (
      <p>
        <button type="button" className="bouton" onClick={() => void installer().then((ok) => ok && setInstalle(true))}>
          Installer Duel Carbone
        </button>
      </p>
    )
  }
  return (
    <>
      <AvertissementIphone situation={situation} />
      <ol className="installation__etapes">
        {ETAPES[situation].map((etape) => (
          <li key={etape}>{etape}</li>
        ))}
      </ol>
    </>
  )
}
