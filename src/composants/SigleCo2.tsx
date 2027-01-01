/** Ce qu'entend un lecteur d'écran. « C O 2 », en lettres séparées : voir ci-dessous. */
const A_LA_VOIX = { CO2: 'C O 2', CO2e: 'C O 2 équivalent' } as const

/**
 * « CO2 » et « CO2e », tels qu'ils s'affichent et tels qu'ils se disent (#236). Les voix françaises de Windows prennent
 * « CO » pour l'abréviation de « Compagnie » et lisent « CO2e » « Compagnie deuxième » (entendu par Fabien avec NVDA).
 * L'écran ne change pas ; le lecteur d'écran reçoit un autre texte, que ni Google (data-nosnippet) ni une copie
 * (index.css) ne reprennent.
 */
export function Sigle({ sigle, infobulle }: { sigle: keyof typeof A_LA_VOIX; infobulle?: string }) {
  return (
    <>
      {/* L'infobulle est cachée à la voix avec le sigle : elle aussi contient « CO2 ». */}
      <span aria-hidden="true">{infobulle ? <abbr title={infobulle}>{sigle}</abbr> : sigle}</span>
      <span className="visuellement-cache a-la-voix" data-nosnippet="">
        {A_LA_VOIX[sigle]}
      </span>
    </>
  )
}

export const CO2 = () => <Sigle sigle="CO2" />
export const CO2e = () => <Sigle sigle="CO2e" />
