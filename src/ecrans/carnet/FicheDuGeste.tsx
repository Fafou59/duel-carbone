import { direCo2 } from '../../composants/dire-co2.tsx'
import { Icone } from '../../composants/Icone.tsx'
import { INSTANTANE } from '../../donnees/index.ts'
import { THEMATIQUES } from '../../donnees/referentiel.ts'
import { formaterEmpreinte } from '../../domaine/format.ts'
import { lignesRepartition, type GesteCalcule } from '../../domaine/geste.ts'

/** La Thématique ADEME d'un Geste. L'Easter Egg, hors ADEME, est rangé avec le Numérique. */
function thematiqueDe(geste: GesteCalcule): string {
  const slug = INSTANTANE.equivalents.find((e) => e.slug === geste.equivalent.slug)?.thematique ?? 'numerique'
  return THEMATIQUES.find((t) => t.slug === slug)?.nom ?? 'Numérique'
}

type Props = {
  geste: GesteCalcule
  /** Découvert depuis la dernière visite du Carnet : la fiche le dit, comme le point vert de la grille. */
  nouveau: boolean
  /** L'identifiant du titre, qui nomme la fenêtre. */
  idTitre: string
}

/**
 * La fiche d'un Geste découvert (issues 109 et 165) : icône, Thématique, libellé, Empreinte carbone, Répartition et
 * lien vers la page de l'ADEME. Pas de Conseil : il chargeait la fiche, et l'on ne comprenait pas pourquoi certains
 * Gestes en ont un et d'autres non (prototype du 05/12).
 */
export function FicheDuGeste({ geste, nouveau, idTitre }: Props) {
  const lignes = lignesRepartition(geste)
  const plusGrande = Math.max(...lignes.map((l) => Math.abs(l.valeur)), 0)

  return (
    <div className="fiche">
      <div className="fiche__tete">
        <span className="fiche__icone" aria-hidden="true">
          <Icone id={geste.id} />
        </span>
        <div>
          <p className="fiche__thematique">
            {thematiqueDe(geste)}
            {nouveau && <span className="fiche__nouveau">Nouveau</span>}
          </p>
          <h3 id={idTitre} className="fiche__titre" tabIndex={-1}>
            {geste.titre}
          </h3>
          <p className="fiche__sous-titre">{geste.sousTitre}</p>
        </div>
      </div>
      <p className="fiche__empreinte">
        <span>Empreinte carbone</span>
        <b>{direCo2(formaterEmpreinte(geste.empreinte))}</b>
      </p>
      <section className="fiche__repartition" aria-labelledby={`${idTitre}-repartition`}>
        <h4 id={`${idTitre}-repartition`}>D'où viennent ces émissions ?</h4>
        {lignes.length > 0 ? (
          <table>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.libelle}>
                  <th scope="row">{l.libelle}</th>
                  <td className="fiche__jauge">
                    <span
                      className={l.valeur < 0 ? 'fiche__barre fiche__barre--evitee' : 'fiche__barre'}
                      style={{
                        width: `${plusGrande ? Math.max(2, (Math.abs(l.valeur) / plusGrande) * 100) : 0}%`,
                      }}
                    />
                  </td>
                  <td className="fiche__valeur">{formaterEmpreinte(l.valeur, { co2e: false })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="fiche__discret">
            {geste.horsAdeme
              ? "C'est une estimation, sans détail par étape."
              : "L'ADEME ne détaille pas ce geste par étape."}
          </p>
        )}
      </section>
      <p className="fiche__source">
        <a href={geste.equivalent.url} target="_blank" rel="noopener noreferrer">
          {geste.horsAdeme
            ? "Lire la méthode de l'estimation"
            : direCo2(`Voir « ${geste.equivalent.nom} » sur Impact CO2 (ADEME)`)}
        </a>
      </p>
    </div>
  )
}
