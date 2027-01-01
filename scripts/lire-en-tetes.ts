/**
 * Lit le format de public/_headers, celui de Cloudflare (ticket 116) : à quelle adresse, quels en-têtes. Des fonctions
 * pures, partagées par le build et « vite preview » (en-tetes.ts) et le test des en-têtes (src/en-tetes-de-securite.test.ts).
 */

/** Un groupe de _headers : une adresse (« /assets/* » vaut pour tout ce qui suit la barre) et ses en-têtes. */
export type Regle = { adresse: string; entetes: [nom: string, valeur: string][] }

/** Lit le contenu de _headers. Ne connaît que ce que le projet utilise : le reste est une erreur, pas un oubli. */
export function lireLesRegles(texte: string): Regle[] {
  const regles: Regle[] = []
  for (const ligne of texte.split(/\r?\n/)) {
    if (ligne.trim() === '' || ligne.trimStart().startsWith('#')) continue
    if (!/^\s/.test(ligne)) {
      if (!/^\/[^*:]*\*?$/.test(ligne)) throw new Error(`_headers : adresse non prise en charge, « ${ligne} »`)
      regles.push({ adresse: ligne, entetes: [] })
      continue
    }
    const [, nom, valeur] = /^\s+([\w-]+):\s*(.+?)\s*$/.exec(ligne) ?? []
    const regle = regles.at(-1)
    if (!nom || !regle) throw new Error(`_headers : ligne illisible, « ${ligne} »`)
    regle.entetes.push([nom, valeur])
  }
  return regles
}

/** Les en-têtes d'une adresse du site, toutes règles réunies (en minuscules, comme les lit un navigateur). */
export function entetesPour(regles: Regle[], chemin: string): Record<string, string> {
  const entetes: Record<string, string> = {}
  for (const { adresse, entetes: ajouts } of regles) {
    const concerne = adresse.endsWith('*') ? chemin.startsWith(adresse.slice(0, -1)) : chemin === adresse
    if (!concerne) continue
    for (const [nom, valeur] of ajouts) {
      const cle = nom.toLowerCase()
      // Comme Cloudflare : un en-tête donné par deux règles est réuni, séparé par une virgule.
      entetes[cle] = cle in entetes ? `${entetes[cle]}, ${valeur}` : valeur
    }
  }
  return entetes
}

/** Cloudflare lit au plus 100 règles dans _headers, et ignore les suivantes. */
const REGLES_AU_PLUS = 100

/**
 * Remplace la règle du dossier `dossier` (« /assets/* ») par la même règle pour chacun de ses fichiers, et rend le texte
 * de _headers, sans ses commentaires. La raison est en tête de en-tetes.ts.
 */
export function detaillerLesFichiers(texte: string, dossier: string, adresses: string[]): string {
  const concernees = adresses.filter((adresse) => adresse.startsWith(dossier.slice(0, -1))).sort()
  const regles = lireLesRegles(texte).flatMap((regle) =>
    regle.adresse === dossier ? concernees.map((adresse) => ({ ...regle, adresse })) : [regle],
  )
  if (regles.length > REGLES_AU_PLUS) throw new Error(`_headers : ${regles.length} règles, Cloudflare en lit ${REGLES_AU_PLUS} au plus.`)
  return regles.map(({ adresse, entetes }) => [adresse, ...entetes.map(([nom, valeur]) => `  ${nom}: ${valeur}`), ''].join('\n')).join('\n')
}
