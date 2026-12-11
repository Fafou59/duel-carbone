import { describe, expect, it } from 'vitest'
import { CALIBRAGE, GESTES_CALCULES } from '../donnees/index.ts'
import { DUELS_THEMATIQUES } from '../donnees/duels-thematiques.ts'
import { genererPartie } from './generateur.ts'
import { hasardReproductible } from './hasard.ts'
import { plusEmetteur, moinsEmetteur, type Duel } from './duel.ts'
import { REGLES } from './regles.ts'
import { codeDuDuel, envoiDeSurvie, tirerDuelDeSurvie, type DuelDeSurvie, type TourDesBoss } from './survie.ts'
import { cleDuDuel, partCommeToi, phraseCommeToi, reponsesDeLaPartie, reponsesEnvoyees, sontDesComptes, tauxDErreur } from './taux-d-erreur.ts'

const geste = (id: string) => {
  const trouve = GESTES_CALCULES.find((g) => g.id === id)
  if (!trouve) throw new Error(`Geste inconnu : ${id}`)
  return trouve
}

describe("le Taux d'erreur", () => {
  it("ne s'affiche qu'à partir du nombre minimum de réponses", () => {
    const minimum = REGLES.tauxDErreur.reponsesMinimum
    expect(tauxDErreur(undefined)).toBeNull()
    expect(tauxDErreur({ reponses: minimum - 1, fausses: 1 })).toBeNull()
    expect(tauxDErreur({ reponses: minimum, fausses: 1 })).toBe(Math.round((1 / minimum) * 100))
  })

  it("n'affiche 0 % ou 100 % que si c'est vrai", () => {
    expect(tauxDErreur({ reponses: 1000, fausses: 0 })).toBe(0)
    expect(tauxDErreur({ reponses: 1000, fausses: 1 })).toBe(1)
    expect(tauxDErreur({ reponses: 1000, fausses: 999 })).toBe(99)
    expect(tauxDErreur({ reponses: 1000, fausses: 1000 })).toBe(100)
  })

  it('se montre au joueur comme la part des réponses qui vont dans le même sens que la sienne', () => {
    // 72 % de réponses fausses : 72 % comme toi si tu t'es trompé, 28 % si tu as trouvé.
    expect(partCommeToi(false, 72)).toBe(72)
    expect(partCommeToi(true, 72)).toBe(28)
    // Les arrondis prudents du Taux d'erreur restent justes : 0 % et 100 % seulement s'ils sont vrais.
    expect(partCommeToi(true, 99)).toBe(1)
    expect(partCommeToi(true, 0)).toBe(100)
    expect(phraseCommeToi(72)).toBe('72 % comme toi')
  })
})

describe("la paire d'un Duel", () => {
  it("a la même clé quel que soit l'ordre des deux Gestes", () => {
    const [premier, second] = [geste(GESTES_CALCULES[0].id), geste(GESTES_CALCULES[1].id)]
    expect(cleDuDuel({ a: premier, b: second })).toBe(cleDuDuel({ a: second, b: premier }))
  })
})

describe('les comptes renvoyés par le serveur', () => {
  it.each([
    ['des comptes bien formés', { 'avion|steak': { reponses: 5, fausses: 2 } }, true],
    ['aucun compte', {}, true],
    ['plus de fausses que de réponses', { 'avion|steak': { reponses: 2, fausses: 3 } }, false],
    ['une clé mal formée', { avion: { reponses: 2, fausses: 1 } }, false],
    ['un nombre à virgule', { 'avion|steak': { reponses: 2.5, fausses: 1 } }, false],
    ['un tableau', [], false],
    ['rien', null, false],
  ])('%s', (_, brut, attendu) => {
    expect(sontDesComptes(brut)).toBe(attendu)
  })
})

describe("les réponses d'une Partie, telles que le serveur les compte", () => {
  const duels: Duel[] = Array.from({ length: 10 }, (_, i) => ({ a: GESTES_CALCULES[2 * i], b: GESTES_CALCULES[2 * i + 1] }))

  it('donnent la clé de chaque paire et si la réponse était fausse', () => {
    const choix = duels.map((d, i) => (i < 6 ? plusEmetteur(d).id : moinsEmetteur(d).id))
    const reponses = reponsesDeLaPartie(duels, choix)
    expect(reponses).toHaveLength(10)
    expect(reponses?.map((r) => r.fausse)).toEqual([false, false, false, false, false, false, true, true, true, true])
    expect(reponses?.[0].cle).toBe(cleDuDuel(duels[0]))
  })

  it("sont refusées si un choix n'est aucun des deux Gestes du Duel", () => {
    const choix = duels.map((d) => plusEmetteur(d).id)
    choix[4] = 'geste-inconnu'
    expect(reponsesDeLaPartie(duels, choix)).toBeNull()
    expect(reponsesDeLaPartie(duels, choix.slice(0, 9))).toBeNull()
  })
})

describe('les Parties libres, telles que le serveur les vérifie (issue 122, étape 2)', () => {
  it('accepte toutes les Parties que le jeu peut tirer : un refus à tort ferait perdre des réponses sans bruit', () => {
    // 200 Parties tirées comme dans le jeu, avec des paires récentes qui poussent le tirage à s'assouplir.
    let recentes = new Set<string>()
    for (let graine = 1; graine <= 200; graine++) {
      const duels = genererPartie({
        gestes: GESTES_CALCULES,
        thematiques: DUELS_THEMATIQUES,
        pairesRecentes: recentes,
        coefficients: CALIBRAGE.coefficients,
        hasard: hasardReproductible(graine),
      })
      const codes = duels.map((d) => `${d.a.id}>${d.b.id}`)
      const choix = duels.map((d, i) => (i % 2 ? plusEmetteur(d).id : moinsEmetteur(d).id))
      expect(reponsesEnvoyees(codes, choix, GESTES_CALCULES, DUELS_THEMATIQUES), `graine ${graine}`).not.toBeNull()
      recentes = new Set([...recentes, ...duels.map(cleDuDuel)].slice(-60))
    }
  })
})

describe("les réponses d'une Survie, telles que le serveur les vérifie (issue 169)", () => {
  it('accepte chaque envoi des Survies que le jeu peut tirer, par 10 puis le reste', () => {
    for (let graine = 1; graine <= 40; graine++) {
      const hasard = hasardReproductible(graine)
      const duels: DuelDeSurvie[] = []
      let tourDesBoss: TourDesBoss = {}
      // Une Survie de 13 à 52 Duels : jusqu'au Palier 9, où le dernier Palier se répète.
      const longueur = 13 + graine
      for (let index = 0; index < longueur; index++) {
        const tire = tirerDuelDeSurvie({
          index,
          precedents: duels,
          gestes: GESTES_CALCULES,
          thematiques: DUELS_THEMATIQUES,
          coefficients: CALIBRAGE.coefficients,
          tourDesBoss,
          hasard,
        })
        duels.push(tire.duel)
        tourDesBoss = tire.tourDesBoss
      }
      const codes = duels.map(codeDuDuel)
      // Le joueur trouve tout, sauf le dernier Duel : la fin de sa Survie.
      const choix = duels.map((d, i) => (i < longueur - 1 ? plusEmetteur(d).id : moinsEmetteur(d).id))
      for (let repondus = 1; repondus <= longueur; repondus++) {
        const envoi = envoiDeSurvie(codes, choix.slice(0, repondus), repondus === longueur)
        if (!envoi) continue
        const reponses = reponsesEnvoyees(envoi.duels, envoi.choix, GESTES_CALCULES, DUELS_THEMATIQUES)
        expect(reponses, `graine ${graine}, ${repondus} Duels`).not.toBeNull()
        expect(reponses?.at(-1)?.fausse).toBe(repondus === longueur)
      }
    }
  })

  it('refuse un envoi vide, ou de plus de 10 Duels', () => {
    expect(reponsesEnvoyees([], [], GESTES_CALCULES, DUELS_THEMATIQUES)).toBeNull()
    const partie = genererPartie({ gestes: GESTES_CALCULES, thematiques: DUELS_THEMATIQUES, hasard: hasardReproductible(3) })
    const autre = genererPartie({ gestes: GESTES_CALCULES, thematiques: DUELS_THEMATIQUES, hasard: hasardReproductible(4) })
    const codes = [...partie, autre.find((d) => !partie.some((p) => cleDuDuel(p) === cleDuDuel(d)))!].map(codeDuDuel)
    const choix = codes.map((c) => c.split('>')[0])
    expect(codes).toHaveLength(11)
    expect(reponsesEnvoyees(codes, choix, GESTES_CALCULES, DUELS_THEMATIQUES)).toBeNull()
    expect(reponsesEnvoyees(codes.slice(0, 3), choix.slice(0, 3), GESTES_CALCULES, DUELS_THEMATIQUES)).not.toBeNull()
  })
})
