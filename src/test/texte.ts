/**
 * Une expression régulière qui cherche ce texte tel quel, où qu'il soit dans un nom accessible.
 * Les caractères spéciaux sont échappés : certains titres de Gestes contiennent des parenthèses
 * (« Acheter un ordinateur fixe (sans écran) »).
 */
export const contenant = (texte: string): RegExp => new RegExp(texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))

/**
 * Le texte tel qu'il se voit : sans ce qui n'est écrit que pour les lecteurs d'écran (dans « C O 2 équivalent », les
 * espaces et « équivalent » : SigleCo2.tsx). Comme toHaveTextContent, les espaces de toute sorte deviennent de simples espaces.
 */
export function texteVu(element: Element): string {
  const copie = element.cloneNode(true) as Element
  for (const cache of copie.querySelectorAll('.visuellement-cache, .a-la-voix')) cache.remove()
  return (copie.textContent ?? '').replace(/\s+/g, ' ').trim()
}

/**
 * Le texte tel qu'un lecteur d'écran le reçoit : sans ce qui lui est caché (aria-hidden). À préférer au nom accessible
 * pour un « CO2 » : Testing Library y perd les espaces invisibles entre les lettres, que les navigateurs gardent.
 */
export function texteDit(element: Element): string {
  const copie = element.cloneNode(true) as Element
  for (const cache of copie.querySelectorAll('[aria-hidden="true"]')) cache.remove()
  return (copie.textContent ?? '').replace(/\s+/g, ' ').trim()
}
