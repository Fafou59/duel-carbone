/**
 * La fin de la Survie (PRD docs/prd-survie.md, section 5), avec les priorités de la fin d'une Partie : le score (les
 * Duels d'affilée, sans le Palier, pour rester léger), un message, le record ; « Le Duel qui t'a eu », qui rouvre son explication ; « Rejouer une Survie »,
 * « Défier mes proches » (un texte seul, « J'ai survécu 17 duels d'affilée 👑 », avec un lien ?ref=survie), le Conseil
 * (choisi d'après les Gestes du Duel raté), puis le Récapitulatif, réduit aux 10 derniers Duels au-delà de 10 (ceux
 * qui mènent à l'erreur), avec « Voir les 17 Duels ».
 */
import { useEffect, useRef, useState } from 'react'
import { AnnonceDeFin } from '../../composants/AnnonceDeFin.tsx'
import { NouveauxGestes, type EtatDuCarnet } from '../../composants/CartesDuCarnet.tsx'
import { CommeToi } from '../../composants/CommeToi.tsx'
import { Conseil } from '../../composants/Conseil.tsx'
import { Icone } from '../../composants/Icone.tsx'
import { InvitationCompte } from '../../composants/InvitationCompte.tsx'
import { PanneauDuel } from '../../composants/PanneauDuel.tsx'
import { Recapitulatif } from '../../composants/Recapitulatif.tsx'
import type { ConseilAffiche } from '../../domaine/conseils.ts'
import { formaterMultiple, queDevant } from '../../domaine/format.ts'
import type { DuelDePartie } from '../../domaine/partie.ts'
import { texteDePartageDeSurvie } from '../../domaine/partage.ts'
import type { LigneRecapitulatif } from '../../domaine/recapitulatif.ts'
import { estBoss } from '../../domaine/survie.ts'
import { enDuels, messageDeFinDeSurvie, texteDuRecord } from '../../domaine/survie-phrases.ts'
import { useInvitationAuCompte } from '../../navigateur/invitation-compte.ts'
import { partager, type ResultatPartage } from '../../navigateur/partager.ts'
import '../EcranFin.css'

/** Au-delà, le Récapitulatif ne montre d'abord que les derniers Duels. */
const DUELS_VISIBLES = 10

export type PropsFinSurvie = {
  refTitre: (element: HTMLElement | null) => void
  /** Une ligne par Duel joué ; la dernière est le Duel raté. */
  lignes: LigneRecapitulatif[]
  /** Le record d'avant cette Survie (null : première Survie, ou pas de mémoire locale). */
  ancienRecord: number | null
  onRejouer: () => void
  /** Le Conseil de fin, comme à la fin d'une Partie (choisi une fois, puis noté comme vu). */
  conseil?: { choisir: (lignes: LigneRecapitulatif[]) => ConseilAffiche; onVu: (id: string) => void }
  tauxDErreur?: (duel: DuelDePartie) => number | null
  /**
   * Les Gestes que cette Survie a fait découvrir pour la première fois, et où en est le Carnet (issue 208) : une carte
   * après le Conseil et les invitations. Rien si la Partie n'en a fait découvrir aucun.
   */
  nouveauxGestes?: { gestes: readonly string[]; carnet: EtatDuCarnet }
  /** Le partage du texte (remplaçable dans les tests) : le menu du téléphone, ou la copie sur ordinateur. */
  onPartager?: (texte: string) => Promise<ResultatPartage>
}

export function FinSurvie({
  refTitre,
  lignes,
  ancienRecord,
  onRejouer,
  conseil,
  nouveauxGestes,
  tauxDErreur: tauxDe = () => null,
  onPartager = partager,
}: PropsFinSurvie) {
  const score = lignes.length - 1
  const rate = lignes[lignes.length - 1]
  const [deplie, setDeplie] = useState(false)
  const [rateOuvert, setRateOuvert] = useState(false)
  const caseRatee = useRef<HTMLButtonElement>(null)
  const replie = lignes.length > DUELS_VISIBLES && !deplie
  // Un record battu, sur un appareil sans Compte (le Compte ouvert) : l'invitation à le garder, à chaque nouveau
  // record, jusqu'à « Non merci » (ADR 0009, « Les droits et les invitations »).
  const recordBattu = ancienRecord !== null && score > ancienRecord
  const invitationAuCompte = useInvitationAuCompte('survie', recordBattu)

  // Le texte partagé, et le résultat du dernier partage : une confirmation, ou le texte si la copie a échoué.
  const texte = texteDePartageDeSurvie(score)
  const [partage, setPartage] = useState<ResultatPartage | null>(null)
  const defier = async () => {
    setPartage(null)
    setPartage(await onPartager(texte))
  }

  // Le Conseil, choisi au premier affichage seulement ; les Gestes ratés sont ceux du dernier Duel.
  const [conseilAffiche] = useState(() => conseil?.choisir(lignes) ?? null)
  const onConseilVu = useRef(conseil?.onVu)
  useEffect(() => {
    if (conseilAffiche) onConseilVu.current?.(conseilAffiche.id)
  }, [conseilAffiche])

  let record = ''
  if (ancienRecord !== null) record = recordBattu ? ` Nouveau record ! L'ancien : ${enDuels(ancienRecord)}.` : ` Ton record : ${enDuels(ancienRecord)}.`

  return (
    <section className="fin" aria-labelledby="fin-titre">
      <AnnonceDeFin
        texte={`${enDuels(score)} d'affilée. ${messageDeFinDeSurvie(score)}${record} Plus bas : revoir le duel qui t'a eu, puis partager ton score.`}
      />
      <h2 id="fin-titre" ref={refTitre} tabIndex={-1}>
        Survie terminée
      </h2>
      <p className="fin__score">
        {score}
        <span className="fin__total"> {score > 1 ? 'duels' : 'duel'} d'affilée</span>
      </p>
      <p className="fin__message">{messageDeFinDeSurvie(score)}</p>
      {ancienRecord !== null &&
        (score > ancienRecord ? (
          <p className="fin__record fin__record--nouveau">🏆 Nouveau record ! (ancien : {texteDuRecord(ancienRecord)})</p>
        ) : (
          <p className="fin__record">Ton record : {texteDuRecord(ancienRecord)}</p>
        ))}

      <h3 className="survie__fin-sous-titre">Le duel qui t'a eu</h3>
      <button
        ref={caseRatee}
        type="button"
        className="recap__case recap__case--mauvais survie__fin-rate"
        aria-haspopup="dialog"
        onClick={() => setRateOuvert(true)}
      >
        <span className="recap__numero">
          <span aria-hidden="true">✗ </span>Duel {rate.numero}
          {estBoss(rate.numero - 1) && ' · Boss'}
        </span>
        <span className="recap__equivalence" aria-hidden="true">
          1 <Icone id={rate.plus.id} /> = {formaterMultiple(rate.rapport)} <Icone id={rate.moins.id} />
        </span>
        {/* L'équation seule à l'écran, pour alléger ; la phrase reste pour les lecteurs d'écran, qui ne lisent pas les icônes. */}
        <span className="visuellement-cache">
          {' '}
          : {rate.plus.titre} émet {formaterMultiple(rate.rapport)} fois plus {queDevant(rate.moins.titre)}. Revoir
          l'explication.
        </span>
      </button>
      {rateOuvert && (
        <PanneauDuel
          ligne={rate}
          onFermer={() => {
            setRateOuvert(false)
            caseRatee.current?.focus()
          }}
        />
      )}

      <div className="fin__actions" role="group" aria-label="Et maintenant ?">
        <button type="button" className="bouton bouton--survie fin__gros" onClick={onRejouer}>
          Rejouer une Survie
        </button>
        <button type="button" className="bouton bouton--survie bouton--secondaire" onClick={defier}>
          Défier mes proches
        </button>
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
      </div>

      {invitationAuCompte.visible && <InvitationCompte ou="survie" onEcarter={invitationAuCompte.ecarter} />}

      {conseilAffiche && <Conseil conseil={conseilAffiche} />}
      {nouveauxGestes && <NouveauxGestes {...nouveauxGestes} />}

      <Recapitulatif
        key={replie ? 'replie' : 'deplie'}
        lignes={replie ? lignes.slice(-DUELS_VISIBLES) : lignes}
        complement={(ligne) => {
          const taux = tauxDe(ligne.duel)
          return taux === null ? null : <CommeToi bon={ligne.bonne} taux={taux} petite />
        }}
      />
      {lignes.length > DUELS_VISIBLES && (
        <button type="button" className="bouton bouton--secondaire survie__fin-deplier" onClick={() => setDeplie(!deplie)}>
          {deplie ? `Ne voir que les ${DUELS_VISIBLES} derniers` : `Voir les ${enDuels(lignes.length)}`}
        </button>
      )}
    </section>
  )
}
