/** Mise en forme des nombres pour le joueur : conventions françaises, unités lisibles. */

const nombre = (n: number, decimales: number) =>
  new Intl.NumberFormat('fr-FR', { maximumFractionDigits: decimales, minimumFractionDigits: 0 })
    .format(n)
    // Le vrai signe moins (−), plus lisible que le tiret (-).
    .replace('-', '−')

/**
 * Une empreinte en kg CO2e, dans l'unité la plus parlante :
 * « 311 g CO2e », « 3,4 kg CO2e », « 370 kg CO2e », « 2,1 t CO2e ».
 */
export function formaterEmpreinte(kg: number, { co2e = true }: { co2e?: boolean } = {}): string {
  const suffixe = co2e ? ' CO2e' : ''
  const absolu = Math.abs(kg)
  // Une valeur minuscule mais réelle ne doit jamais s'afficher « 0 g ».
  if (absolu > 0 && absolu < 0.0005) return `${kg < 0 ? '> −1' : '< 1'} g${suffixe}`
  // Les agrégats nationaux (une année d'émissions d'un secteur en France) se comptent en millions de tonnes.
  // Sans « CO2e » (dans un tableau, où la place manque sur téléphone), on abrège en « Mt ».
  if (absolu >= 1e9) {
    const millions = kg / 1e9
    if (!co2e) return `${nombre(millions, 1)} Mt`
    return `${nombre(millions, 1)} ${Math.abs(millions) < 2 ? 'million' : 'millions'} de t${suffixe}`
  }
  // Au-delà de 1 000 t, trois chiffres significatifs suffisent : « 430 000 t » plutôt que « 429 970 t ».
  if (absolu >= 1e6) {
    const tonnes = kg / 1000
    const pas = 10 ** (Math.floor(Math.log10(Math.abs(tonnes))) - 2)
    return `${nombre(Math.round(tonnes / pas) * pas, 0)} t${suffixe}`
  }
  if (absolu >= 1000) return `${nombre(kg / 1000, 1)} t${suffixe}`
  if (absolu >= 100) return `${nombre(kg, 0)} kg${suffixe}`
  // Sous 1 kg, on passe en grammes, sauf si l'arrondi donnerait « 1 000 g ».
  if (absolu < 1 && Math.round(absolu * 1000) < 1000) return `${nombre(kg * 1000, 0)} g${suffixe}`
  return `${nombre(kg, 1)} kg${suffixe}`
}

/** Le Rapport d'un Duel : « ×11 » (sans décimale dès ×10), « ×1,6 ». */
export function formaterRapport(rapport: number): string {
  return `×${nombre(rapport, rapport >= 10 ? 0 : 1)}`
}

/**
 * Le Rapport pendant qu'il défile vers sa valeur finale, à la révélation : avec autant de décimales qu'elle (« ×3,0 »,
 * « ×3,1 »… vers « ×3,4 » ; « ×12 », « ×13 »… vers « ×140 »). Il n'a donc jamais plus de caractères qu'elle, et sa
 * pastille ne change pas de largeur en route.
 */
export function formaterRapportEnCours(valeur: number, final: number): string {
  const decimales = formaterRapport(final).includes(',') ? 1 : 0
  const texte = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimales, maximumFractionDigits: decimales })
  return `×${texte.format(Math.min(valeur, final))}`
}

/**
 * Un titre de Geste en milieu de phrase : seule la première lettre passe en minuscule, les titres et les noms
 * propres gardent leur majuscule (« regarder l'intégrale de Friends », « faire Paris–Marseille en TGV »).
 */
export const enMinuscule = (texte: string): string => texte.charAt(0).toLowerCase() + texte.slice(1)

/**
 * « que » ou « qu' » selon le mot qui suit, avec une minuscule initiale :
 * « que manger un avocat », « qu'acheter un micro-ondes ».
 */
export function queDevant(texte: string): string {
  const minuscule = enMinuscule(texte)
  return /^[aeiouyàâäéèêëîïôöùûüh]/i.test(minuscule) ? `qu'${minuscule}` : `que ${minuscule}`
}

/** Le multiple d'une équivalence « 1 A = 10,8 B ». */
export function formaterMultiple(multiple: number): string {
  return nombre(multiple, 1)
}

/**
 * Une date « AAAA-MM-JJ » (celle de l'Instantané) en toutes lettres : « 9 novembre 2026 », « 1er janvier 2027 ».
 * Le fuseau UTC évite qu'un joueur à l'ouest de Greenwich voie la veille.
 */
export function formaterDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`)
  const texte = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(date)
  // En français, on écrit « 1er » pour le premier jour du mois.
  return date.getUTCDate() === 1 ? texte.replace(/^1 /, '1er ') : texte
}
