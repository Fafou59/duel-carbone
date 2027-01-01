/**
 * Les empreintes que la CSP demande pour un <script> ou un <style> écrit dans une page (ticket 116) : « sha256 », un
 * résumé du texte. Un caractère changé, et le navigateur refuse le bloc.
 */
import { createHash } from 'node:crypto'

/** Les empreintes des blocs `balise` écrits dans la page `html`, dans l'ordre, telles que la CSP les écrit. */
export function empreintesDesBlocs(html: string, balise: 'script' | 'style'): string[] {
  // Le navigateur ramène les fins de ligne de Windows à celles de Linux avant de calculer.
  const page = html.replaceAll('\r\n', '\n').replace(/<!--[\s\S]*?-->/g, '')
  return [...page.matchAll(new RegExp(`<${balise}\\b(?![^>]*\\ssrc=)[^>]*>([\\s\\S]*?)</${balise}>`, 'g'))].map(
    ([, texte]) => `'sha256-${createHash('sha256').update(texte).digest('base64')}'`,
  )
}

/** Ce qui est admis par la directive `<balise>-src` de la CSP. */
export function empreintesAdmises(csp: string, balise: 'script' | 'style'): string[] {
  const directive = csp.split(';').find((d) => d.trim().startsWith(`${balise}-src `)) ?? ''
  return directive.match(/'sha256-[^']+'/g) ?? []
}

/** Arrête tout si la page `nom` contient un bloc que la CSP bloquerait, et donne l'empreinte à ajouter. */
export function verifierLesBlocs(nom: string, html: string, csp: string): void {
  for (const balise of ['script', 'style'] as const) {
    for (const empreinte of empreintesDesBlocs(html, balise)) {
      if (empreintesAdmises(csp, balise).includes(empreinte)) continue
      throw new Error(`${nom} : la CSP bloquerait un <${balise}> écrit dans la page. Ajouter ${empreinte} à ${balise}-src dans public/_headers.`)
    }
  }
}
