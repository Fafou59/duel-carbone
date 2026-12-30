import { describe, expect, it } from 'vitest'
import { codeChargeDEmblee, verdict } from './verifier-budget.ts'

describe('Le code chargé d’emblée', () => {
  it('compte le script de la page et les fichiers demandés en avance, une seule fois chacun', () => {
    const html = `
      <script type="module" crossorigin src="/assets/index-a1.js"></script>
      <link rel="modulepreload" crossorigin href="/assets/partage-b2.js">
      <link crossorigin href="/assets/partage-b2.js" rel="modulepreload">`
    expect(codeChargeDEmblee(html)).toEqual(['/assets/index-a1.js', '/assets/partage-b2.js'])
  })

  it('laisse de côté les styles, les icônes, les scripts écrits dans la page et ceux d’un autre site', () => {
    const html = `
      <link rel="stylesheet" crossorigin href="/assets/index-a1.css">
      <link rel="icon" href="/favicon.svg">
      <script>document.title = 'x'</script>
      <script async src="//exemple.fr/compteur.js"></script>
      <script async src="https://exemple.fr/compteur.js"></script>`
    expect(codeChargeDEmblee(html)).toEqual([])
  })
})

describe('Le verdict', () => {
  it('accepte un poids sous la limite, ou juste à la limite', () => {
    expect(verdict(138, 150).accepte).toBe(true)
    expect(verdict(150, 150).accepte).toBe(true)
  })

  it('refuse au-dessus, et dit de combien, comment chercher et où relever la limite', () => {
    const { accepte, message } = verdict(156.7, 150)
    expect(accepte).toBe(false)
    expect(message).toContain('6,7 Ko de trop')
    expect(message).toContain('npm run carte')
    expect(message).toContain('LIMITE_KO')
  })
})
