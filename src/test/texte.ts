/**
 * Une expression régulière qui cherche ce texte tel quel, où qu'il soit dans un nom accessible.
 * Les caractères spéciaux sont échappés : certains titres de Gestes contiennent des parenthèses
 * (« Acheter un ordinateur fixe (sans écran) »).
 */
export const contenant = (texte: string): RegExp => new RegExp(texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))

/**
 * Le texte tel qu'il se voit : sans ce qui n'est écrit que pour les lecteurs d'écran (« C O 2 équivalent », à côté du
 * « CO2e » affiché, SigleCo2.tsx). Comme toHaveTextContent, les espaces de toute sorte deviennent de simples espaces.
 */
export function texteVu(element: Element): string {
  const copie = element.cloneNode(true) as Element
  for (const cache of copie.querySelectorAll('.visuellement-cache')) cache.remove()
  return (copie.textContent ?? '').replace(/\s+/g, ' ').trim()
}
