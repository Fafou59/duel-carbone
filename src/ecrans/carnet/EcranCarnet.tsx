import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Icone } from '../../composants/Icone.tsx'
import { GESTES_CALCULES } from '../../donnees/index.ts'
import { silhouetteDe } from '../../donnees/icones.ts'
import type { GesteCalcule } from '../../domaine/geste.ts'
import { ADRESSES, adresseDeFiche, useFicheOuverte } from '../../navigateur/adresse.ts'
import { gestesNouveaux, noterLaVisite } from '../../navigateur/carnet-visite.ts'
import { useGlisserLaFiche } from '../../navigateur/glisser-fiche.ts'
import { sansCompte, useEtatDuCompte } from '../../navigateur/invitation-compte.ts'
import { mesurer } from '../../navigateur/mesure.ts'
import type { Stockage } from '../../navigateur/memoire.ts'
import { FicheDuGeste } from './FicheDuGeste.tsx'
import './EcranCarnet.css'

type Props = {
  /** Les Gestes découverts (la Progression) ; ceux qui ne sont plus au catalogue ne sont pas comptés. */
  carnet: readonly string[]
  /** Où l'appareil retient la dernière visite (le point vert) : remplaçable dans les tests. */
  stockage?: Stockage | null
}

/** Le libellé lu d'un Geste : « Manger un steak de bœuf, 150 g ». */
const libelle = (g: GesteCalcule) => `${g.titre}, ${g.sousTitre}`

/** Remplace l'adresse sans ajouter d'étape à l'historique, et prévient la page (comme un lien l'aurait fait). */
function remplacerLAdresse(ancre: string) {
  window.history.replaceState(window.history.state, '', ancre)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

/**
 * Le Carnet des Gestes (#carnet, issue 208) : tous les Gestes du catalogue en une grille d'icônes, dans l'ordre du
 * catalogue. Ceux qui sont découverts ouvrent leur fiche ; les autres restent en ombre, sans dire lesquels sont réservés
 * aux Duels thématiques. Un point vert marque ceux découverts depuis la dernière visite sur cet appareil.
 *
 * La fiche s'ouvre en fenêtre, à l'adresse #carnet/<Geste> : le bouton « Retour » du téléphone la referme. On passe
 * d'une fiche à l'autre en glissant le doigt, avec les boutons ou avec les flèches du clavier (prototype de l'issue 165).
 */
export function EcranCarnet({ carnet, stockage }: Props) {
  const id = useId()
  const titre = useRef<HTMLHeadingElement>(null)
  const fenetre = useRef<HTMLDialogElement>(null)
  const compte = useEtatDuCompte()

  // Le point vert : lu une fois, à l'ouverture de la page, puis la visite est notée pour la prochaine fois. Un Geste
  // arrivé pendant la visite (par la synchronisation) gardera ainsi son point jusqu'à la visite suivante.
  const [visite] = useState(() => ({
    nouveaux: gestesNouveaux(carnet, stockage),
    carnet,
    stockage,
  }))
  const { nouveaux } = visite
  useEffect(() => {
    noterLaVisite(visite.carnet, visite.stockage)
    mesurer('carnet/ouvert')
  }, [visite])

  // Le Carnet est compté sur le catalogue actuel : un Geste retiré du jeu n'est plus compté (CONTEXT.md).
  const decouverts = useMemo(() => {
    const ids = new Set(carnet)
    return GESTES_CALCULES.filter((g) => ids.has(g.id))
  }, [carnet])
  const estDecouvert = new Set(decouverts.map((g) => g.id))

  // La fiche ouverte par l'adresse, seulement pour un Geste découvert (une adresse tapée à la main n'ouvre rien d'autre).
  const demande = useFicheOuverte()
  const rang = decouverts.findIndex((g) => g.id === demande)
  const gesteOuvert = rang >= 0 ? decouverts[rang] : null
  const precedent = rang > 0 ? decouverts[rang - 1].id : null
  const suivant = rang >= 0 && rang < decouverts.length - 1 ? decouverts[rang + 1].id : null
  // La fiche a-t-elle été ouverte depuis la grille (une étape ajoutée à l'historique, que la fermeture retire) ?
  const ouverteIci = useRef(false)

  const ouvrir = (idGeste: string) => {
    ouverteIci.current = true
    window.location.hash = adresseDeFiche(idGeste)
  }
  const aller = (idGeste: string | null) => {
    if (idGeste) remplacerLAdresse(adresseDeFiche(idGeste))
  }
  const fermer = () => {
    const tuile = demande
    if (ouverteIci.current) window.history.back()
    else remplacerLAdresse(ADRESSES.carnet)
    ouverteIci.current = false
    // Le focus revient sur l'icône du Geste qu'on regardait.
    requestAnimationFrame(() => document.getElementById(`${id}-${tuile}`)?.focus())
  }

  useGlisserLaFiche(fenetre, {
    precedent: precedent ? () => aller(precedent) : null,
    suivant: suivant ? () => aller(suivant) : null,
    fermer,
  })

  // À l'ouverture de la page, le lecteur d'écran (et le clavier) partent de son titre, sauf si l'adresse ouvre une fiche.
  const [ficheDesLOuverture] = useState(() => gesteOuvert !== null)
  useEffect(() => {
    if (!ficheDesLOuverture) titre.current?.focus()
  }, [ficheDesLOuverture])

  // La fenêtre suit l'adresse : ouverte quand elle nomme un Geste découvert, fermée sinon.
  useEffect(() => {
    const d = fenetre.current
    if (!d) return
    if (gesteOuvert && !d.open) d.showModal()
    if (!gesteOuvert && d.open) d.close()
    if (gesteOuvert) {
      d.scrollTop = 0
      document.getElementById(`${id}-fiche`)?.focus()
    }
  }, [gesteOuvert, id])

  return (
    <article className="carnet" aria-labelledby={`${id}-titre`}>
      <div className="carnet__tete">
        <h2 id={`${id}-titre`} ref={titre} tabIndex={-1}>
          Carnet des gestes
        </h2>
        <p className="carnet__total">
          <b>{decouverts.length}</b>/{GESTES_CALCULES.length}
          <span className="visuellement-cache"> gestes découverts</span>
        </p>
      </div>
      <p className="carnet__chapo">
        {decouverts.length === 0
          ? 'Ton carnet est encore vide. Chaque duel joué y range ses deux gestes, que tu aies trouvé ou non.'
          : 'Chaque duel joué y range ses deux gestes, que tu aies trouvé ou non. Touche une icône pour revoir sa fiche.'}
      </p>
      {sansCompte(compte) && (
        <p className="carnet__compte">
          Pour l'instant, ton carnet ne vit que dans ce navigateur. <a href={ADRESSES.compte}>Crée un compte</a> pour le
          garder sur tous tes appareils.
        </p>
      )}

      <ul className="carnet__grille" aria-label="Les gestes du jeu">
        {GESTES_CALCULES.map((g) =>
          estDecouvert.has(g.id) ? (
            <li key={g.id}>
              <button
                type="button"
                id={`${id}-${g.id}`}
                className="carnet__tuile"
                aria-label={nouveaux.has(g.id) ? `${libelle(g)}, nouveau` : libelle(g)}
                onClick={() => ouvrir(g.id)}
              >
                <Icone id={g.id} />
                {nouveaux.has(g.id) && <span className="carnet__point" aria-hidden="true" />}
              </button>
            </li>
          ) : (
            // Un Geste à découvrir : son ombre seulement, que le lecteur d'écran passe (le total dit combien il en reste).
            <li key={g.id} className="carnet__tuile carnet__tuile--ombre" aria-hidden="true">
              <img
                className="icone"
                src={silhouetteDe(g.id)}
                alt=""
                width={32}
                height={32}
                decoding="async"
                draggable={false}
              />
            </li>
          ),
        )}
      </ul>

      <p className="carnet__retour">
        <a href={ADRESSES.jeu}>← Retour au jeu</a>
      </p>

      <dialog
        ref={fenetre}
        className="fenetre carnet__fenetre"
        aria-labelledby={`${id}-fiche`}
        // Échap ferme la fenêtre : on remet alors l'adresse. L'événement arrive parfois en retard, après qu'une autre
        // fiche s'est ouverte : on l'ignore si la fenêtre est de nouveau ouverte (prototype de l'issue 165).
        onClose={(e) => !e.currentTarget.open && gesteOuvert && fermer()}
        onKeyDown={(e) => {
          const vers = e.key === 'ArrowLeft' ? precedent : e.key === 'ArrowRight' ? suivant : null
          if (vers) {
            e.preventDefault()
            aller(vers)
          }
        }}
      >
        {gesteOuvert && (
          <>
            <button type="button" className="carnet__fermer" aria-label="Fermer la fiche" onClick={fermer}>
              ✕
            </button>
            <FicheDuGeste geste={gesteOuvert} nouveau={nouveaux.has(gesteOuvert.id)} idTitre={`${id}-fiche`} />
            <nav className="carnet__navigation" aria-label="Passer d'un geste à l'autre">
              <button type="button" className="lien-bouton" disabled={!precedent} onClick={() => aller(precedent)}>
                ‹ Précédent
              </button>
              <span className="carnet__rang">
                {rang + 1} / {decouverts.length}
              </span>
              <button type="button" className="lien-bouton" disabled={!suivant} onClick={() => aller(suivant)}>
                Suivant ›
              </button>
            </nav>
            <p className="carnet__astuce" aria-hidden="true">
              Glisse sur le côté pour changer de geste, vers le haut ou le bas pour fermer.
            </p>
          </>
        )}
      </dialog>
    </article>
  )
}
