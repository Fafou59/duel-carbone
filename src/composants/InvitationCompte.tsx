import { useEffect, useId, useRef, useState } from 'react'
import { REGLES } from '../domaine/regles.ts'
import { ADRESSES } from '../navigateur/adresse.ts'
import type { OuInviter } from '../navigateur/invitation-compte.ts'
import { mesurer as mesurerPourDeVrai, type Evenement } from '../navigateur/mesure.ts'
import './InvitationInstallation.css'

type Props = {
  ou: OuInviter
  /** La série du joueur, pour le titre de l'invitation du Duel du jour. */
  serie?: number
  /** Ses Jokers : le Joker offert à la création du Compte n'est promis que s'il en a moins que le maximum. */
  jokers?: number
  onEcarter: () => void
  mesurer?: (evenement: Evenement) => void
}

/**
 * La carte « Ne perds pas ta série » (fin du Duel du jour) ou « Garde ton record » (fin d'une Survie record). Jamais
 * au lancement ni pendant une Partie : seulement sur l'écran de fin, à la place du Rappel du matin, qui attendra un
 * jour. « Créer mon compte » ouvre la page « Retrouver ma progression » ; « Non merci » arrête les invitations.
 */
export function InvitationCompte({ ou, serie = 0, jokers = 0, onEcarter, mesurer = mesurerPourDeVrai }: Props) {
  const [fermee, setFermee] = useState(false)
  const idTitre = useId()
  const comptee = useRef(false)

  useEffect(() => {
    if (comptee.current) return
    comptee.current = true
    mesurer('compte/invitation/vue')
  }, [mesurer])

  if (fermee) return null
  const nonMerci = () => {
    mesurer('compte/invitation/ecartee')
    onEcarter()
    setFermee(true)
  }
  const pasDeMotDePasse = 'Pas de mot de passe : un code par mail suffit.'

  return (
    <section className="installation" aria-labelledby={idTitre}>
      {ou === 'duJour' ? (
        <>
          <h3 id={idTitre}>Ne perds pas ta série</h3>
          <p>
            {serie} jours d'affilée, bravo ! Ta série n'est gardée que dans ce navigateur. Avec un compte, tu la
            retrouves sur tous tes appareils, et rien n'est perdu si ce navigateur s'efface. {pasDeMotDePasse}
          </p>
          {jokers < REGLES.serie.jokersMaximum && <p>🃏 Un joker t'est offert à la création de ton compte.</p>}
        </>
      ) : (
        <>
          <h3 id={idTitre}>Garde ton record</h3>
          <p>
            Ton record de Survie n'est gardé que dans ce navigateur. Avec un compte, tu le retrouves sur tous tes
            appareils, et rien n'est perdu si ce navigateur s'efface. {pasDeMotDePasse}
          </p>
        </>
      )}
      <div className="installation__actions">
        <a className="bouton" href={ADRESSES.compte} onClick={() => mesurer('compte/invitation/acceptee')}>
          Créer mon compte
        </a>
        <button type="button" className="bouton bouton--secondaire" onClick={nonMerci}>
          Non merci
        </button>
      </div>
    </section>
  )
}
