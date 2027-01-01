import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnnonceDeFin } from '../composants/AnnonceDeFin.tsx'
import { CompteARebours } from '../composants/CompteARebours.tsx'
import { Conseil } from '../composants/Conseil.tsx'
import { lancerEclat } from '../composants/eclat.ts'
import { NouveauxGestes, type EtatDuCarnet } from '../composants/CartesDuCarnet.tsx'
import { InvitationCompte } from '../composants/InvitationCompte.tsx'
import { InvitationInstallation } from '../composants/InvitationInstallation.tsx'
import { InvitationRappel } from '../composants/InvitationRappel.tsx'
import { NombreQuiDefile } from '../composants/NombreQuiDefile.tsx'
import { Recapitulatif } from '../composants/Recapitulatif.tsx'
import { RangDuJour } from '../composants/RangDuJour.tsx'
import { COMPTE } from '../domaine/compte.ts'
import type { ConseilAffiche } from '../domaine/conseils.ts'
import { texteDePartage, texteDePartageDuJour } from '../domaine/partage.ts'
import { messageDeScore, type LigneRecapitulatif } from '../domaine/recapitulatif.ts'
import type { DonneesImage } from '../domaine/image-de-partage.ts'
import type { DuelDePartie } from '../domaine/partie.ts'
import type { RangDuJour as Rang } from '../domaine/rang-du-jour.ts'
import { REGLES } from '../domaine/regles.ts'
import { texteDuRecord } from '../domaine/survie-phrases.ts'
import { CommeToi } from '../composants/CommeToi.tsx'
import { fabriquerImageDePartage } from '../navigateur/image-de-partage.ts'
import { useInvitationAuCompte } from '../navigateur/invitation-compte.ts'
import { mouvementReduit } from '../navigateur/mouvement.ts'
import { DEPART_DU_SCORE_MS, MONTEE_DU_SCORE_MS, SCORE_FETE } from './animations-partie.ts'
import {
  partager,
  partagerImage,
  peutPartagerUnFichier,
  type ResultatPartage,
  type ResultatPartageImage,
} from '../navigateur/partager.ts'
import './EcranFin.css'

export type PropsFin = {
  /** Reçoit le titre, pour que la Partie puisse y placer le focus. */
  refTitre?: (element: HTMLElement | null) => void
  lignes: LigneRecapitulatif[]
  score: number
  total: number
  /** Le record d'avant cette Partie (null : première Partie, ou pas de mémoire locale). */
  ancienRecord?: number | null
  /** « Rejouer » (Partie libre), ou « S’entraîner » après le Duel du jour. */
  onRejouer: () => void
  /**
   * La fin du Duel du jour : son numéro, la série et le Rang du jour (null tant que le serveur n'a pas répondu,
   * ou s'il ne répond pas). Sans elle, c'est la fin d'une Partie libre, qui n'a pas de Rang.
   * `joker` : la série vient d'atteindre un palier (7, 14, 21… jours) ; un Joker est gagné (expliqué la première
   * fois), ou rien, car le joueur en a déjà le maximum. Jamais dans le texte ni l'image de partage.
   */
  partieDuJour?: {
    numero: number
    /** Fini après minuit (issue 223) : le nouveau Duel du jour est déjà là, il n'y a pas de temps à annoncer. */
    passe?: boolean
    serie: number
    /** Les Jokers du joueur : l'invitation au Compte ne promet le Joker offert que s'il en a moins que le maximum. */
    jokers?: number
    rang?: Rang | null
    joker?: { palier: 'gagne' | 'maximum'; expliquer: boolean }
  }
  /** À la fin d'une Partie libre : où en est le Duel du jour, pour y inviter s'il n'est pas encore joué. */
  duJour?: { numero: number; situation: 'aJouer' | 'enCours' | 'joue'; onJouer: () => void }
  /**
   * Le Conseil de fin de Partie (issue 88) : choisi une seule fois, à l'affichage de l'écran, d'après les Duels de la
   * Partie, puis noté comme vu (pour ne pas le remontrer dans les Parties suivantes). Sans lui, pas de Conseil.
   */
  conseil?: { choisir: (lignes: LigneRecapitulatif[]) => ConseilAffiche; onVu: (id: string) => void }
  /** Le Taux d'erreur d'un Duel, en pour cent, ou null (ADR 0006) : sa case du Récapitulatif en tire « 72 % comme toi ». */
  tauxDErreur?: (duel: DuelDePartie) => number | null
  /**
   * La Survie, mise en avant à la fin du Duel du jour (PRD de la Survie, section 5) : une Survie restée en cours se
   * reprend. Sans elle, l'Entraînement seul.
   */
  survie?: PropositionDeSurvie
  /**
   * Les Gestes que cette Partie a fait découvrir pour la première fois, et où en est le Carnet (issue 208) : une carte
   * après le Conseil et les invitations. Rien si la Partie n'en a fait découvrir aucun.
   */
  nouveauxGestes?: { gestes: readonly string[]; carnet: EtatDuCarnet }
  /** Comment partager (remplaçable dans les tests) : par défaut, avec les outils du navigateur. */
  onPartager?: (texte: string) => Promise<ResultatPartage>
  /** Comment partager le score en image (remplaçable dans les tests) : par défaut, avec les outils du navigateur. */
  partageImage?: PartageImage
  /** PROTOTYPE du Tournoi : ce qui s'ajoute sous les boutons de partage. */
  tournoi?: ReactNode
}

/** Le partage en image, pour les Stories (#79). */
export type PartageImage = {
  /** Le menu de partage acceptera-t-il le fichier ? Sinon, le bouton enregistre l'image. */
  fichierPartageable: () => boolean
  /** Dessine l'image. */
  fabriquer: (donnees: DonneesImage) => Promise<Blob>
  /** Partage l'image, ou l'enregistre. */
  partager: (image: Promise<Blob>, nom: string) => Promise<ResultatPartageImage>
}

const PARTAGE_IMAGE_DU_NAVIGATEUR: PartageImage = {
  fichierPartageable: () => peutPartagerUnFichier(),
  fabriquer: fabriquerImageDePartage,
  partager: (image, nom) => partagerImage(image, nom),
}

/** Les emojis du message ne se lisent pas bien à voix haute (« trophée »). */
const sansEmoji = (texte: string) => texte.replace(/\p{Extended_Pictographic}/gu, '').trim()

const jours = (n: number) => `${n} jour${n > 1 ? 's' : ''}`

/** Ce qu'il faut pour proposer la Survie : en reprendre une, ou en lancer une nouvelle. */
export type PropositionDeSurvie = { enCours: boolean; record: number | null; onLancer: () => void }

/**
 * Fin de Partie : le score, un message, puis ce qu'on fait ensuite, et enfin le Récapitulatif des 10 Duels.
 * - Fin du Duel du jour : on pousse au partage (« Défier mes proches »), puis à la Partie libre pour s'entraîner.
 * - Fin de Partie libre : on pousse au Duel du jour s'il n'est pas encore joué, sinon à « Rejouer ».
 */
export function EcranFin({
  refTitre,
  lignes,
  score,
  total,
  ancienRecord = null,
  onRejouer,
  partieDuJour,
  duJour,
  conseil,
  tauxDErreur: tauxDe = () => null,
  survie,
  nouveauxGestes,
  onPartager = partager,
  partageImage = PARTAGE_IMAGE_DU_NAVIGATEUR,
  tournoi,
}: PropsFin) {
  // Le texte partagé : celui du jour (accroche, score, grille) ou celui de la Partie libre.
  const texte = partieDuJour
    ? texteDePartageDuJour({
        numero: partieDuJour.numero,
        score,
        bonnes: lignes.map((ligne) => ligne.bonne),
      })
    : texteDePartage(score, total)
  // Résultat du dernier partage, pour afficher une confirmation (ou le texte, si la copie a échoué).
  const [partage, setPartage] = useState<ResultatPartage | null>(null)
  const partagerLeScore = async () => {
    setPartage(null)
    setPartageImage(null)
    setPartage(await onPartager(texte))
  }

  // L'image de partage, pour les Stories. Elle est dessinée dès l'affichage de l'écran : Safari n'ouvre le menu
  // de partage que juste après le toucher du bouton, on ne peut pas attendre qu'elle soit prête à ce moment-là.
  const donneesImage: DonneesImage = {
    numero: partieDuJour?.numero,
    score,
    bonnes: lignes.map((ligne) => ligne.bonne),
    serie: partieDuJour?.serie,
  }
  const nomImage = partieDuJour ? `duel-carbone-du-jour-${partieDuJour.numero}.png` : 'duel-carbone-partie-libre.png'
  const cleImage = JSON.stringify(donneesImage)
  const image = useRef<Promise<Blob> | null>(null)
  useEffect(() => {
    const promesse = partageImage.fabriquer(JSON.parse(cleImage) as DonneesImage)
    // Une panne de dessin n'est signalée qu'au toucher du bouton (partagerImage la rattrape).
    promesse.catch(() => {})
    image.current = promesse
  }, [cleImage, partageImage])
  const [fichierPartageable] = useState(partageImage.fichierPartageable)
  const [resultatImage, setPartageImage] = useState<ResultatPartageImage | null>(null)
  const partagerEnImage = async () => {
    setPartage(null)
    setPartageImage(null)
    setPartageImage(await partageImage.partager(image.current ?? partageImage.fabriquer(donneesImage), nomImage))
  }
  const boutonImage = (
    <button type="button" className="bouton bouton--secondaire" onClick={partagerEnImage}>
      <span aria-hidden="true">📸 </span>
      {fichierPartageable ? 'Partager en image' : "Enregistrer l'image"}
    </button>
  )

  // Le Conseil, choisi au premier affichage seulement : il ne change plus tant que l'écran reste affiché.
  const [conseilAffiche] = useState(() => conseil?.choisir(lignes) ?? null)
  // Noté comme vu une seule fois (la fonction, recréée à chaque affichage, est lue au premier).
  const onConseilVu = useRef(conseil?.onVu)
  useEffect(() => {
    if (conseilAffiche) onConseilVu.current?.(conseilAffiche.id)
  }, [conseilAffiche])

  // La série atteint 3 jours, et le Compte est ouvert sans que cet appareil y soit connecté : une invitation, une
  // seule fois, qui passe devant le Rappel du matin (ADR 0009, question D). Le Rappel attendra le lendemain.
  const invitationAuCompte = useInvitationAuCompte('duJour', (partieDuJour?.serie ?? 0) >= COMPTE.serieDInvitation)

  // Le score monte de 0 à sa valeur (NombreQuiDefile), puis le reste arrive (EcranFin.css). Un beau score ou un
  // nouveau record : des confettis partent du score quand il arrive (rien si les animations sont réduites).
  const [anime] = useState(() => !mouvementReduit())
  const blocScore = useRef<HTMLParagraphElement>(null)
  const fete = score >= SCORE_FETE || (!partieDuJour && ancienRecord !== null && score > ancienRecord)
  useEffect(() => {
    if (!fete) return
    let arreter = () => {}
    const minuteur = window.setTimeout(() => {
      if (blocScore.current) arreter = lancerEclat(blocScore.current.getBoundingClientRect(), 'salle')
    }, DEPART_DU_SCORE_MS + MONTEE_DU_SCORE_MS)
    return () => {
      window.clearTimeout(minuteur)
      arreter()
    }
  }, [fete])

  // Le Duel du jour reste à jouer (ou à finir) : il passe devant « Rejouer ».
  const inviterAuDuJour = !partieDuJour && duJour && duJour.situation !== 'joue' ? duJour : null

  const serie = partieDuJour && partieDuJour.serie > 0 ? ` Série : ${jours(partieDuJour.serie)} d'affilée.` : ''
  let record = ''
  if (!partieDuJour && ancienRecord !== null) {
    record = score > ancienRecord ? ` Nouveau record ! L'ancien : ${ancienRecord} sur ${total}.` : ` Ton record : ${ancienRecord} sur ${total}.`
  }

  return (
    <section className={anime ? 'fin fin--anime' : 'fin'} aria-labelledby="fin-titre">
      <AnnonceDeFin
        texte={`${score} sur ${total}. ${sansEmoji(messageDeScore(score, total))}${serie}${record} Plus bas : partager ton score, puis revoir les ${total} duels.`}
      />
      <h2 id="fin-titre" ref={refTitre} tabIndex={-1}>
        {partieDuJour ? `Duel du jour n° ${partieDuJour.numero}` : 'Partie terminée !'}
      </h2>
      <p ref={blocScore} className="fin__score">
        <NombreQuiDefile
          final={String(score)}
          enCours={(avancement) => String(Math.round(score * avancement))}
          actif={anime}
          delai={DEPART_DU_SCORE_MS}
          duree={MONTEE_DU_SCORE_MS}
        />
        <span className="fin__total">/{total}</span>
      </p>
      <p className="fin__message">{messageDeScore(score, total)}</p>
      {/* Sous le score, le Rang seulement quand il donne un chiffre : son encouragement redirait le message du score
          (décision de Fabien du 12/12, #157). L'accueil, lui, l'affiche. */}
      {partieDuJour && <RangDuJour rang={partieDuJour.rang?.type === 'encouragement' ? null : (partieDuJour.rang ?? null)} />}
      {partieDuJour && (partieDuJour.serie > 0 || !partieDuJour.passe) && (
        <p className="fin__complement">
          {partieDuJour.serie > 0 && <>🔥 Série : {jours(partieDuJour.serie)} d'affilée</>}
          {partieDuJour.serie > 0 && !partieDuJour.passe && ' · '}
          {!partieDuJour.passe && (
            <>
              Prochain Duel du jour dans <CompteARebours />
            </>
          )}
        </p>
      )}
      {partieDuJour?.joker && <JokerDuPalier {...partieDuJour.joker} />}
      {!partieDuJour &&
        ancienRecord !== null &&
        (score > ancienRecord ? (
          <p className="fin__record fin__record--nouveau">
            🏆 Nouveau record ! (ancien : {ancienRecord}/{total})
          </p>
        ) : (
          <p className="fin__record">
            Ton record : {ancienRecord}/{total}
          </p>
        ))}
      {inviterAuDuJour && <p className="fin__invitation">Échauffement terminé. Le Duel du jour t'attend !</p>}

      <div className="fin__actions" role="group" aria-label="Et maintenant ?">
        {partieDuJour ? (
          <>
            <button type="button" className="bouton fin__gros" onClick={partagerLeScore}>
              Défier mes proches
            </button>
            {boutonImage}
          </>
        ) : (
          <>
            {inviterAuDuJour && (
              <button type="button" className="bouton fin__gros" onClick={inviterAuDuJour.onJouer}>
                {inviterAuDuJour.situation === 'enCours' ? 'Reprendre' : 'Jouer'} le Duel du jour n° {inviterAuDuJour.numero}
              </button>
            )}
            <button type="button" className={inviterAuDuJour ? 'bouton bouton--secondaire' : 'bouton'} onClick={onRejouer}>
              Rejouer
            </button>
            <button type="button" className="bouton bouton--secondaire" onClick={partagerLeScore}>
              Partager mon score
            </button>
            {boutonImage}
          </>
        )}
      </div>
      {/* role="status" : un lecteur d'écran annonce la confirmation de copie dès qu'elle apparaît. */}
      <div role="status" className="fin__partage">
        {partage === 'copie' && <p>✓ Score copié ! Colle-le dans un message pour défier tes proches.</p>}
        {partage === 'echec' && (
          <>
            <p>La copie automatique n'a pas fonctionné. Voici le texte à copier :</p>
            <p className="fin__texte-partage">{texte}</p>
          </>
        )}
        {(resultatImage === 'partage' || resultatImage === 'enregistre') && (
          <p>
            {resultatImage === 'enregistre' && '✓ Image enregistrée ! Ajoute-la à ta Story depuis ta galerie. '}
            Astuce : dans ta Story, l'autocollant « Lien » rend duelcarbone.fr cliquable.
          </p>
        )}
        {resultatImage === 'echec' && (
          <p>L'image n'a pas pu être créée sur cet appareil : partage plutôt ton score en texte.</p>
        )}
      </div>
      {tournoi}
      {/* Le Conseil, sous les boutons de partage (prototype du 22/11, variante A : le Rang reste sous le score,
          le partage à portée de pouce). */}
      {conseilAffiche && <Conseil conseil={conseilAffiche} />}
      {!partieDuJour && duJour?.situation === 'joue' && (
        <p className="fin__complement">
          Prochain Duel du jour dans <CompteARebours />
        </p>
      )}
      {/* À la fin du Duel du jour, « Ne rate pas le Duel de demain » : le Rappel du matin (ADR 0008), ou l'invitation
          à installer sans lui, sauf le jour où l'invitation au Compte passe devant. À la fin d'une Partie libre, seulement la ligne de l'ordinateur et son QR code (#103) :
          un joueur qui ne fait que des Parties libres sur PC le découvre aussi ; sur téléphone, rien. */}
      {partieDuJour ? (
        invitationAuCompte.visible ? (
          <InvitationCompte
            ou="duJour"
            serie={partieDuJour.serie}
            jokers={partieDuJour.jokers}
            onEcarter={invitationAuCompte.ecarter}
          />
        ) : (
          <InvitationRappel />
        )
      ) : (
        <InvitationInstallation surOrdinateurSeulement />
      )}
      {nouveauxGestes && <NouveauxGestes {...nouveauxGestes} />}
      {partieDuJour && survie && (
        <div className="fin__entrainement fin__survie">
          <p>
            <b>Envie de continuer ?</b> Joue au mode Survie et vois jusqu'où tu peux aller.
          </p>
          <button type="button" className="bouton bouton--survie" onClick={survie.onLancer}>
            <span aria-hidden="true">👑 </span>
            {survie.enCours ? 'Reprendre ma Survie' : 'Lancer une Survie'}
          </button>
          {survie.record !== null && <p className="fin__survie-record">Ton record de Survie : {texteDuRecord(survie.record)}</p>}
          <p>
            ou{' '}
            <button type="button" className="lien-bouton" onClick={onRejouer}>
              entraîne-toi
            </button>{' '}
            pour le duel de demain
          </p>
        </div>
      )}
      {partieDuJour && !survie && (
        <div className="fin__entrainement">
          <p>Envie de t'entraîner pour le duel de demain ?</p>
          <button type="button" className="bouton bouton--secondaire" onClick={onRejouer}>
            S'entraîner
          </button>
        </div>
      )}

      <Recapitulatif
        lignes={lignes}
        complement={(ligne) => {
          const taux = tauxDe(ligne.duel)
          return taux === null ? null : <CommeToi bon={ligne.bonne} taux={taux} petite />
        }}
      />
    </section>
  )
}

/**
 * Le Joker du palier, sous la série : « Tu gagnes un Joker ! », avec, la première fois, ce qu'il fait ; ou « Tu as
 * déjà 3 Jokers, le maximum ».
 */
function JokerDuPalier({ palier, expliquer }: { palier: 'gagne' | 'maximum'; expliquer: boolean }) {
  const { jokersMaximum } = REGLES.serie
  return (
    <p className="fin__joker">
      <span aria-hidden="true">🃏 </span>
      {palier === 'gagne' ? (
        <>
          <b>Tu gagnes un joker !</b>
          {expliquer && (
            <>
              {' '}
              Si tu manques un jour, il protégera ta série tout seul : un joker par jour manqué, et tu peux en garder{' '}
              {jokersMaximum}.
            </>
          )}
        </>
      ) : (
        <>Tu as déjà {jokersMaximum} jokers, le maximum.</>
      )}
    </p>
  )
}
