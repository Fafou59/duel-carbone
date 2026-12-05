/**
 * PROTOTYPE (jetable) : le contenu de la fiche d'un Geste découvert, le même dans les trois variantes. Seul ce qui
 * l'entoure change (une fenêtre, une page, un panneau ouvert au-dessus de la grille).
 *
 * Ce qu'elle montre (issue 109) : icône, libellé, Empreinte carbone, Répartition, lien vers la page ADEME. Le Conseil
 * lié est retiré au deuxième tour : il chargeait la fiche, et l'on ne comprenait pas pourquoi certains Gestes en ont
 * un et d'autres non.
 */
import { Icone } from '../../composants/Icone.tsx'
import { formaterEmpreinte } from '../../domaine/format.ts'
import { lignesRepartition, type GesteCalcule } from '../../domaine/geste.ts'
import { thematiqueDe } from './etat.ts'

type Props = {
  geste: GesteCalcule
  nouveau: boolean
  /** L'identifiant du titre, pour nommer la fenêtre ou la page qui l'entoure. */
  idTitre: string
  /** Le niveau du titre (h2 dans une page, h3 dans un panneau). */
  niveau?: 'h2' | 'h3'
}

export function ContenuFiche({ geste, nouveau, idTitre, niveau = 'h2' }: Props) {
  const Titre = niveau
  const lignes = lignesRepartition(geste)
  const max = Math.max(...lignes.map((l) => Math.abs(l.valeur)), 0)

  const repartition =
    lignes.length > 0 ? (
      <table className="pc-repartition">
        <caption className="visuellement-cache">D’où viennent ces émissions</caption>
        <tbody>
          {lignes.map((l) => (
            <tr key={l.libelle}>
              <th scope="row">{l.libelle}</th>
              <td>
                <span
                  className={`pc-repartition__jauge${l.valeur < 0 ? ' pc-repartition__jauge--recyclage' : ''}`}
                  style={{ width: `${max ? Math.max(2, (Math.abs(l.valeur) / max) * 100) : 0}%` }}
                  aria-hidden="true"
                />
              </td>
              <td className="pc-repartition__valeur">{formaterEmpreinte(l.valeur, { co2e: false })}</td>
            </tr>
          ))}
        </tbody>
      </table>
    ) : (
      <p className="pc-discret">
        {geste.horsAdeme ? 'Une estimation, sans Répartition.' : 'L’ADEME ne détaille pas la Répartition de ce Geste.'}
      </p>
    )

  return (
    <div className="pc-fiche">
      <div className="pc-fiche__tete">
        <span className="pc-fiche__icone" aria-hidden="true">
          <Icone id={geste.id} />
        </span>
        <div>
          <p className="pc-fiche__thematique">
            {thematiqueDe(geste)}
            {nouveau && <span className="pc-nouveau">Nouveau</span>}
          </p>
          <Titre id={idTitre} className="pc-fiche__titre" tabIndex={-1}>
            {geste.titre}
          </Titre>
          <p className="pc-fiche__sous-titre">{geste.sousTitre}</p>
        </div>
      </div>
      <p className="pc-fiche__empreinte">
        <span className="pc-discret">Empreinte carbone</span>
        <b>{formaterEmpreinte(geste.empreinte)}</b>
      </p>
      <section aria-label="D’où viennent ces émissions ?">
        <p className="pc-fiche__intertitre">D’où viennent ces émissions ?</p>
        {repartition}
      </section>
      <p className="pc-fiche__ademe">
        <a href={geste.equivalent.url} target="_blank" rel="noopener noreferrer">
          {geste.horsAdeme ? 'Lire la méthode de l’estimation' : `Voir « ${geste.equivalent.nom} » sur Impact CO2 (ADEME)`}
        </a>
      </p>
    </div>
  )
}
