import { useEffect, useState, type MouseEvent } from 'react'
import { adresseAPartager } from '../../domaine/adresse-courte.ts'
import { estTactile, partagerLeLien, type ResultatPartage } from '../../navigateur/partager.ts'

/** Combien de temps le bouton dit « Lien copié », avant de redevenir « Copier le lien ». */
export const DUREE_DE_LA_CONFIRMATION_MS = 3000

/**
 * Le lien de la Séance, à envoyer dans un message : pour qui ne peut pas scanner le QR code (à distance, dans une
 * visioconférence). Sur ordinateur, le bouton copie l'adresse ; sur téléphone, il ouvre le menu de partage.
 */
export function LienDeSeance({ code }: { code: string }) {
  const [resultat, setResultat] = useState<ResultatPartage | null>(null)
  const adresse = adresseAPartager(window.location.origin, code)

  useEffect(() => {
    if (resultat !== 'copie') return
    const minuteur = window.setTimeout(() => setResultat(null), DUREE_DE_LA_CONFIRMATION_MS)
    return () => window.clearTimeout(minuteur)
  }, [resultat])

  const partager = async (evenement: MouseEvent<HTMLButtonElement>) => {
    // Après un clic à la souris, le bouton rend le focus à la page : sinon, l'Animateur qui appuie ensuite sur Espace
    // pour lancer le Duel copierait le lien une seconde fois. Au clavier (detail vaut 0), le focus reste en place.
    if (evenement.detail > 0) evenement.currentTarget.blur()
    setResultat(await partagerLeLien(adresse))
  }

  return (
    <div className="an-lien">
      <button type="button" className="an-bouton-secondaire" onClick={(e) => void partager(e)}>
        {resultat === 'copie' ? '✓ Lien copié' : estTactile() ? 'Partager le lien' : 'Copier le lien'}
      </button>
      {/* role="status" : un lecteur d'écran annonce la copie dès qu'elle est faite. */}
      <div role="status">
        {resultat === 'copie' && <span className="visuellement-cache">Lien copié</span>}
        {resultat === 'echec' && (
          <p className="an-lien__echec">
            La copie n'a pas fonctionné. Le lien : <strong>{adresse}</strong>
          </p>
        )}
      </div>
    </div>
  )
}
