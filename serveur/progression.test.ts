// @vitest-environment node
// (Comme compte.test.ts : node:sqlite n'existe que dans Node.)
//
// La synchronisation de bout en bout, sans réseau : de vraies mémoires d'appareils (navigateur/memoire.ts), le vrai
// code du serveur et une vraie base SQLite avec les vraies migrations. Seul le trajet HTTP est remplacé par un appel
// direct ; il est testé à part (compte.test.ts).
import { afterEach, describe, expect, it, vi } from 'vitest'
import { decalerJour } from '../src/domaine/jour.ts'
import { PROGRESSION_VIDE, type Progression } from '../src/domaine/progression.ts'
import { creerMemoire } from '../src/navigateur/memoire.ts'
import { creerSynchronisation } from '../src/navigateur/synchronisation.ts'
import type { BaseD1 } from './base.ts'
import { baseDeTest } from './base-de-test.ts'
import { deposer, EFFACER_LES_REPONSES_PASSEES, type Depot } from './progression.ts'

const LUNDI = '2026-12-07'
const MARDI = '2026-12-08'
const MERCREDI = '2026-12-09'

/** 10 Duels, et une réponse à chacun : la première de chaque paire (« a ») ou la seconde (« b »). */
const DUELS = Array.from({ length: 10 }, (_, i) => `a${i}>b${i}`)
const choix = (camp: 'a' | 'b') => DUELS.map((_, i) => `${camp}${i}`)

/** Le serveur (une base et deux Comptes : 1 et 2), le jour qu'il est, et de quoi lui brancher des appareils. */
function monde() {
  const base = baseDeTest()
  for (const n of [1, 2]) base.sqlite.prepare('INSERT INTO comptes (numero, adresse, cree_le, derniere_connexion) VALUES (?, ?, ?, ?)').run(n, `joueur${n}@exemple.fr`, LUNDI, LUNDI)
  const m = { base, jour: MARDI, enLigne: true }

  /** Un appareil neuf, relié au Compte donné (null : déconnecté). */
  const appareil = (compte: number | null = 1) => {
    const donnees = new Map<string, string>()
    const memoire = creerMemoire({ getItem: (c) => donnees.get(c) ?? null, setItem: (c, v) => void donnees.set(c, v) }, () => m.jour)
    const connexion = { compte }
    const serveur = {
      deposer: async (progression: Progression, repere: string | null) => {
        if (!m.enLigne) return null
        if (connexion.compte === null) return 'deconnecte' as const
        // Aller et retour en JSON, comme par le réseau.
        const rendu = await deposer(base, connexion.compte, JSON.parse(JSON.stringify({ progression, repere })), m.jour)
        return JSON.parse(JSON.stringify(rendu)) as typeof rendu
      },
      seDeconnecter: async () => {
        if (!m.enLigne) return false
        connexion.compte = null
        return true
      },
      supprimer: async () => {
        if (!m.enLigne) return null
        if (connexion.compte === null) return 'deconnecte' as const
        const numero = connexion.compte
        await base.batch(['progressions WHERE compte', 'connexions WHERE compte', 'comptes WHERE numero'].map((t) => base.prepare(`DELETE FROM ${t} = ?`).bind(numero)))
        connexion.compte = null
        return 'fait' as const
      },
    }
    const jouer = (jour: string, score: number, camp: 'a' | 'b' = 'a') => {
      memoire.commencerPartieDuJour(jour, DUELS)
      choix(camp).forEach((id, position) => memoire.enregistrerReponseDuJour(jour, id, position))
      memoire.terminerPartieDuJour(jour, score)
    }
    return { memoire, connexion, jouer, ...creerSynchronisation(serveur, memoire) }
  }
  return Object.assign(m, { appareil })
}

/** Ce que la base garde pour un Compte. */
const ligne = (base: ReturnType<typeof baseDeTest>, compte = 1) =>
  base.sqlite.prepare('SELECT * FROM progressions WHERE compte = ?').get(compte) as
    | { repere: string; faits: string; jour_des_reponses: string | null; reponses: string | null; version: number }
    | undefined

const avec = (p: Partial<Progression>): Progression => ({ ...PROGRESSION_VIDE, ...p })
const partie = (jour: string, score: number | null, compteAuRang = false) => ({ jour, score, compteAuRang })

afterEach(() => vi.restoreAllMocks())

describe("deux appareils d'un même joueur", () => {
  it("la première Connexion d'un appareil qui a déjà joué : sa Progression rejoint celle du Compte", async () => {
    const m = monde()
    const telephone = m.appareil()
    telephone.jouer(LUNDI, 7)
    telephone.memoire.decouvrirGestes(['pates', 'steak-boeuf'])
    telephone.memoire.enregistrerScore(6)
    expect(await telephone.synchroniser()).toEqual({ joker: 'gagne' })

    const ordinateur = m.appareil()
    ordinateur.jouer(MARDI, 9)
    ordinateur.memoire.decouvrirGestes(['tgv-100km'])
    ordinateur.memoire.terminerSurvie(12)
    expect(await ordinateur.synchroniser()).toEqual({ joker: null })

    expect(ordinateur.memoire.serie(MARDI).actuelle).toBe(2)
    expect(ordinateur.memoire.carnet()).toEqual(['pates', 'steak-boeuf', 'tgv-100km'])
    expect(ordinateur.memoire.meilleurScore()).toBe(6)
    // Et le téléphone retrouve tout à son tour.
    await telephone.synchroniser()
    expect(telephone.memoire.progression()).toEqual(ordinateur.memoire.progression())
    expect(telephone.memoire.recordSurvie()).toBe(12)
  })

  it("hors ligne chacun de son côté, puis réunis : rien n'est perdu, et leurs Séries se touchent", async () => {
    const m = monde()
    const [telephone, ordinateur] = [m.appareil(), m.appareil()]
    await telephone.synchroniser()
    await ordinateur.synchroniser()
    m.enLigne = false
    telephone.jouer(LUNDI, 5)
    ordinateur.jouer(MARDI, 8)
    m.jour = MERCREDI
    telephone.jouer(MERCREDI, 6)
    // Un échange raté rend null, et ne change rien sur l'appareil.
    const avant = telephone.memoire.progression()
    expect(await telephone.synchroniser()).toBeNull()
    expect(telephone.memoire.progression()).toEqual(avant)

    m.enLigne = true
    await telephone.synchroniser()
    await ordinateur.synchroniser()
    await telephone.synchroniser()
    for (const { memoire } of [telephone, ordinateur]) {
      expect(memoire.progression().partiesDuJour.map((p) => [p.jour, p.score])).toEqual([[LUNDI, 5], [MARDI, 8], [MERCREDI, 6]])
      expect(memoire.serie(MERCREDI).actuelle).toBe(3)
    }
  })

  it("un dépôt répété (la réponse s'est perdue en route) ne compte rien deux fois, et n'écrit plus rien", async () => {
    const m = monde()
    const telephone = m.appareil()
    telephone.jouer(MARDI, 8)
    const progression = telephone.memoire.progression()
    // L'appareil n'a jamais reçu la réponse : il renvoie la même chose, toujours sans repère.
    const premier = (await deposer(m.base, 1, { progression, repere: null }, MARDI)) as Depot
    const second = (await deposer(m.base, 1, { progression, repere: null }, MARDI)) as Depot
    expect(premier.joker).toBe('gagne')
    expect(second).toEqual({ ...premier, joker: null })
    expect(second.progression.jokers).toBe(1)
    expect(ligne(m.base)!.version).toBe(1)
  })

  it("le joueur finit une Partie pendant l'échange : elle n'est pas écrasée par la réponse", async () => {
    const m = monde()
    const telephone = m.appareil()
    const echange = telephone.synchroniser()
    telephone.jouer(MARDI, 8)
    await echange
    expect(telephone.memoire.partieDuJour(MARDI)).toMatchObject({ score: 8 })
  })
})

describe('le Duel du jour terminé sur un autre appareil', () => {
  it('arrive avec son score, ses réponses et « compté au Rang du jour »', async () => {
    const m = monde()
    const [telephone, ordinateur] = [m.appareil(), m.appareil()]
    telephone.jouer(MARDI, 8, 'b')
    telephone.memoire.noterScoreCompte(MARDI)
    await telephone.synchroniser()
    await ordinateur.synchroniser()
    expect(ordinateur.memoire.partieDuJour(MARDI)).toEqual({ duels: DUELS, reponses: choix('b'), score: 8, compteAuRang: true })
  })

  it('remplace la Partie commencée ici', async () => {
    const m = monde()
    const [telephone, ordinateur] = [m.appareil(), m.appareil()]
    ordinateur.memoire.commencerPartieDuJour(MARDI, DUELS)
    ordinateur.memoire.enregistrerReponseDuJour(MARDI, 'a0', 0)
    telephone.jouer(MARDI, 8, 'b')
    await telephone.synchroniser()
    await ordinateur.synchroniser()
    expect(ordinateur.memoire.partieDuJour(MARDI)).toMatchObject({ reponses: choix('b'), score: 8 })
    // Et le terminer quand même n'y change plus rien.
    ordinateur.memoire.terminerPartieDuJour(MARDI, 2)
    expect(ordinateur.memoire.partieDuJour(MARDI)).toMatchObject({ score: 8 })
  })

  it('terminé des deux côtés hors ligne : le même résultat partout, la grille du score affiché', async () => {
    const m = monde()
    const [telephone, ordinateur] = [m.appareil(), m.appareil()]
    telephone.jouer(MARDI, 5, 'a')
    telephone.memoire.noterScoreCompte(MARDI)
    ordinateur.jouer(MARDI, 9, 'b')
    await ordinateur.synchroniser()
    await telephone.synchroniser()
    await ordinateur.synchroniser()
    for (const { memoire } of [telephone, ordinateur]) expect(memoire.partieDuJour(MARDI)).toMatchObject({ score: 5, reponses: choix('a') })
  })

  it("une Partie du jour en cours n'est jamais déposée", async () => {
    const m = monde()
    const telephone = m.appareil()
    telephone.memoire.commencerPartieDuJour(MARDI, DUELS)
    telephone.memoire.enregistrerReponseDuJour(MARDI, 'a0', 0)
    await telephone.synchroniser()
    // Le repère est tiré au hasard en hexadécimal : il contient « a0 » environ une fois sur neuf. On le retire avant
    // de chercher la réponse, sinon le test échoue par hasard.
    expect(JSON.stringify({ ...ligne(m.base), repere: null })).not.toContain('a0')
    expect(telephone.memoire.partieDuJour(MARDI)).toMatchObject({ reponses: ['a0'], score: null })
  })

  it("les réponses ne durent qu'un jour : le ménage du matin les efface, le score reste", async () => {
    const m = monde()
    const telephone = m.appareil()
    telephone.jouer(MARDI, 8)
    await telephone.synchroniser()
    expect(ligne(m.base)).toMatchObject({ jour_des_reponses: MARDI, reponses: expect.stringContaining('a0>b0') })
    expect(ligne(m.base)!.faits).not.toContain('a0')

    await m.base.prepare(EFFACER_LES_REPONSES_PASSEES).bind(MARDI).all()
    expect(ligne(m.base)!.reponses).not.toBeNull() // le jour même, on les garde
    await m.base.prepare(EFFACER_LES_REPONSES_PASSEES).bind(MERCREDI).all()
    expect(ligne(m.base)).toMatchObject({ jour_des_reponses: null, reponses: null, faits: expect.stringContaining('"score":8') })
    // Le lendemain, l'appareil qui les a encore ne les remet pas sur le serveur, et les garde pour lui.
    m.jour = MERCREDI
    await telephone.synchroniser()
    expect(ligne(m.base)!.reponses).toBeNull()
    expect(telephone.memoire.partieDuJour(MARDI)).toMatchObject({ score: 8, reponses: choix('a') })
    // Un autre appareil connaît quand même le score d'hier (l'accueil l'affiche).
    const ordinateur = m.appareil()
    await ordinateur.synchroniser()
    expect(ordinateur.memoire.partieDuJour(MARDI)).toEqual({ reponses: [], score: 8 })
  })
})

describe('dépôts simultanés', () => {
  it('quatre appareils déposent en même temps : chaque jour et chaque Geste est là, et un seul Joker est offert', async () => {
    const m = monde()
    const depots = Array.from({ length: 4 }, (_, i) => avec({ partiesDuJour: [partie(decalerJour(MARDI, -i), i)], carnet: [`geste-${i}`] }))
    const rendus = await Promise.all(depots.map((progression) => deposer(m.base, 1, { progression, repere: null }, MARDI)))
    expect(rendus.filter((r) => (r as Depot).joker === 'gagne')).toHaveLength(1)
    const final = (await deposer(m.base, 1, { progression: PROGRESSION_VIDE, repere: null }, MARDI)) as Depot
    expect(final.progression.partiesDuJour).toHaveLength(4)
    expect(final.progression.carnet).toEqual(['geste-0', 'geste-1', 'geste-2', 'geste-3'])
    expect(final.progression.jokers).toBe(1)
  })

  it('un autre appareil écrit entre notre lecture et notre écriture : on recommence, sans rien effacer', async () => {
    const m = monde()
    await deposer(m.base, 1, { progression: PROGRESSION_VIDE, repere: null }, MARDI)
    let intrus = true
    const base: BaseD1 = {
      ...m.base,
      prepare: (sql) => {
        const requete = m.base.prepare(sql)
        if (!sql.startsWith('UPDATE') || !intrus) return requete
        return {
          ...requete,
          bind: (...valeurs) => ({
            ...requete,
            all: async () => {
              intrus = false
              await deposer(m.base, 1, { progression: avec({ carnet: ['de-l-intrus'] }), repere: null }, MARDI)
              return requete.bind(...valeurs).all()
            },
          }),
        }
      },
    }
    const rendu = (await deposer(base, 1, { progression: avec({ carnet: ['le-mien'] }), repere: null }, MARDI)) as Depot
    expect(intrus).toBe(false)
    expect(rendu.progression.carnet).toEqual(['de-l-intrus', 'le-mien'])
    expect(JSON.parse(ligne(m.base)!.faits).carnet).toEqual(['de-l-intrus', 'le-mien'])
  })

  it("le Compte est supprimé (depuis un autre appareil) entre notre lecture et notre écriture : il ne renaît pas", async () => {
    const m = monde()
    const supprimer = () =>
      m.base.batch(['progressions WHERE compte', 'connexions WHERE compte', 'comptes WHERE numero'].map((t) => m.base.prepare(`DELETE FROM ${t} = 1`)))
    // Pour une première fusion (création de la ligne), puis pour une écriture ordinaire (mise à jour).
    for (const premiere of [true, false]) {
      if (!premiere) {
        m.base.sqlite.prepare("INSERT INTO comptes (numero, adresse, cree_le, derniere_connexion) VALUES (1, 'joueur1@exemple.fr', ?, ?)").run(LUNDI, LUNDI)
        await deposer(m.base, 1, { progression: PROGRESSION_VIDE, repere: null }, MARDI)
      }
      let intrus = true
      const base: BaseD1 = {
        ...m.base,
        prepare: (sql) => {
          const requete = m.base.prepare(sql)
          if (!/^(INSERT|UPDATE)/.test(sql) || !intrus) return requete
          return {
            ...requete,
            bind: (...valeurs) => ({
              ...requete,
              all: async () => {
                intrus = false
                await supprimer()
                return requete.bind(...valeurs).all()
              },
            }),
          }
        },
      }
      expect(await deposer(base, 1, { progression: avec({ carnet: ['le-mien'] }), repere: null }, MARDI)).toBeNull()
      expect(intrus).toBe(false)
      expect(ligne(m.base)).toBeUndefined()
      // Le second Compte n'a rien perdu.
      expect(m.base.sqlite.prepare('SELECT numero FROM comptes').all()).toEqual([{ numero: 2 }])
    }
  })

  it("si la place n'est jamais libre, rend null plutôt que d'écraser", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const m = monde()
    await deposer(m.base, 1, { progression: PROGRESSION_VIDE, repere: null }, MARDI)
    const occupee: BaseD1 = {
      ...m.base,
      prepare: (sql) => (sql.startsWith('UPDATE') ? m.base.prepare('SELECT 1 WHERE ? || ? || ? || ? || ? IS NULL AND 0') : m.base.prepare(sql)),
    }
    expect(await deposer(occupee, 1, { progression: avec({ carnet: ['le-mien'] }), repere: null }, MARDI)).toBeNull()
    expect(JSON.parse(ligne(m.base)!.faits).carnet).toEqual([])
  })
})

describe('le Joker offert', () => {
  it("s'ajoute après la première fusion : un joueur qui en a déjà un en a deux, puis plus jamais", async () => {
    const m = monde()
    const [telephone, ordinateur] = [m.appareil(), m.appareil()]
    for (let i = 6; i >= 0; i--) telephone.jouer(decalerJour(MARDI, -i), 5) // une Série de 7 : un Joker
    expect(telephone.memoire.serie(MARDI).jokers).toBe(1)
    expect(await telephone.synchroniser()).toEqual({ joker: 'gagne' })
    expect(telephone.memoire.serie(MARDI).jokers).toBe(2)
    expect(await telephone.synchroniser()).toEqual({ joker: null })
    expect(await ordinateur.synchroniser()).toEqual({ joker: null })
    expect(ordinateur.memoire.serie(MARDI).jokers).toBe(2)
  })

  it("jamais plus de 3, et il n'est pas mis de côté pour plus tard", async () => {
    const m = monde()
    const plein = (await deposer(m.base, 1, { progression: avec({ jokers: 3 }), repere: null }, MARDI)) as Depot
    expect(plein).toMatchObject({ joker: 'maximum', progression: { jokers: 3 } })
    expect(await deposer(m.base, 1, { progression: PROGRESSION_VIDE, repere: plein.repere }, MARDI)).toMatchObject({ joker: null })
  })
})

describe('deux Comptes ne se mélangent jamais', () => {
  it("la Connexion s'est fermée toute seule, un autre joueur se connecte : refusé, rien n'est lu ni écrit", async () => {
    const m = monde()
    const tablette = m.appareil(1)
    tablette.jouer(MARDI, 8)
    await tablette.synchroniser()
    tablette.connexion.compte = null // « Déconnecter mes autres appareils », fait d'ailleurs
    expect(await tablette.synchroniser()).toBe('deconnecte')
    expect(tablette.memoire.partieDuJour(MARDI)).toMatchObject({ score: 8 }) // la Progression reste

    tablette.connexion.compte = 2
    expect(await tablette.synchroniser()).toBe('autre-compte')
    expect(ligne(m.base, 2)).toBeUndefined()

    // Le second joueur choisit de la remplacer par la sienne.
    expect(await tablette.remplacer()).toEqual({ joker: 'gagne' })
    expect(tablette.memoire.progression()).toEqual(avec({ jokers: 1 }))
    expect(tablette.memoire.partieDuJour(MARDI)).toBeNull()
    expect(await tablette.synchroniser()).toEqual({ joker: null })
    expect(JSON.parse(ligne(m.base, 1)!.faits).partiesDuJour).toHaveLength(1) // le premier Compte n'a pas bougé
  })

  it("le même joueur se reconnecte : tout se réunit, y compris ce qu'il a joué entre-temps", async () => {
    const m = monde()
    const tablette = m.appareil(1)
    tablette.jouer(LUNDI, 8)
    await tablette.synchroniser()
    tablette.connexion.compte = null
    tablette.jouer(MARDI, 6)
    tablette.connexion.compte = 1
    expect(await tablette.synchroniser()).toEqual({ joker: null })
    expect(JSON.parse(ligne(m.base)!.faits).partiesDuJour).toHaveLength(2)
  })
})

describe('se déconnecter', () => {
  it("dépose une dernière fois, puis l'appareil oublie la Progression ; elle revient à la reconnexion", async () => {
    const m = monde()
    const telephone = m.appareil()
    await telephone.synchroniser()
    telephone.jouer(MARDI, 8)
    telephone.memoire.enregistrerPartie(['a|b'])
    expect(await telephone.seDeconnecter()).toBe('fait')
    expect(telephone.memoire.progression()).toEqual(PROGRESSION_VIDE)
    expect(telephone.memoire.repereDuCompte()).toBeNull()
    expect(telephone.memoire.partieDuJour(MARDI)).toBeNull()
    expect(telephone.memoire.partiesRecentes()).toEqual([['a|b']]) // reste sur l'appareil

    telephone.connexion.compte = 1
    await telephone.synchroniser()
    expect(telephone.memoire.partieDuJour(MARDI)).toMatchObject({ score: 8 })
  })

  it("si le dernier dépôt échoue, l'appareil n'oublie rien et reste connecté", async () => {
    const m = monde()
    const telephone = m.appareil()
    telephone.jouer(MARDI, 8)
    m.enLigne = false
    expect(await telephone.seDeconnecter()).toBeNull()
    expect(telephone.connexion.compte).toBe(1)
    expect(telephone.memoire.partieDuJour(MARDI)).toMatchObject({ score: 8 })
    m.enLigne = true
    telephone.connexion.compte = null
    expect(await telephone.seDeconnecter()).toBe('deconnecte')
    expect(telephone.memoire.partieDuJour(MARDI)).toMatchObject({ score: 8 })
  })

  it("un échange parti avant la déconnexion et revenu après ne remet pas la Progression sur l'appareil", async () => {
    const depots: ((d: Depot) => void)[] = []
    const memoire = monde().appareil().memoire
    const serveur = { deposer: vi.fn(() => new Promise<Depot>((r) => void depots.push(r))), seDeconnecter: vi.fn(async () => true) }
    const { synchroniser, seDeconnecter } = creerSynchronisation(serveur, memoire)
    const rendu: Depot = { repere: 'f'.repeat(32), progression: avec({ carnet: ['pates'] }), joker: null }
    const enRetard = synchroniser()
    const deconnexion = seDeconnecter()
    depots[1](rendu)
    expect(await deconnexion).toBe('fait')
    depots[0](rendu)
    expect(await enRetard).toBeNull()
    expect(memoire.carnet()).toEqual([])
  })
})

describe('les réponses en retard, pour les autres actions du Compte', () => {
  const REPERE_AVANT = 'a'.repeat(32)
  const REPERE_APRES = 'b'.repeat(32)
  const rendu = (repere: string, geste: string): Depot => ({ repere, progression: avec({ carnet: [geste] }), joker: null })

  /** Un appareil dont chaque dépôt attend qu'on lui réponde : `depots[n]` répond au n-ième, dans l'ordre qu'on veut. */
  function appareilQuiAttend() {
    const depots: ((d: Depot) => void)[] = []
    const memoire = monde().appareil().memoire
    const serveur = {
      deposer: () => new Promise<Depot>((r) => void depots.push(r)),
      seDeconnecter: async () => true,
      supprimer: async () => 'fait' as const,
    }
    return { depots, memoire, ...creerSynchronisation(serveur, memoire) }
  }

  it("ajouter : la réponse revenue après la déconnexion ne remet pas la Progression sur l'appareil", async () => {
    const { depots, memoire, ajouter, seDeconnecter } = appareilQuiAttend()
    const enRetard = ajouter()
    const deconnexion = seDeconnecter()
    depots[1](rendu(REPERE_APRES, 'pates'))
    expect(await deconnexion).toBe('fait')
    depots[0](rendu(REPERE_APRES, 'pates'))
    expect(await enRetard).toBeNull()
    expect(memoire.carnet()).toEqual([])
    expect(memoire.repereDuCompte()).toBeNull()
  })

  it("remplacer : un échange parti avant et revenu après ne mélange pas l'ancienne Progression à la nouvelle", async () => {
    const { depots, memoire, synchroniser, remplacer } = appareilQuiAttend()
    const enRetard = synchroniser()
    const remplacement = remplacer()
    depots[1](rendu(REPERE_APRES, 'tgv-100km'))
    expect(await remplacement).toEqual({ joker: null })
    depots[0](rendu(REPERE_AVANT, 'pates'))
    expect(await enRetard).toBeNull()
    expect(memoire.carnet()).toEqual(['tgv-100km'])
    expect(memoire.repereDuCompte()).toBe(REPERE_APRES)
  })

  it("supprimer : un échange parti avant et revenu après ne rend pas à l'appareil le repère du Compte supprimé", async () => {
    const { depots, memoire, synchroniser, supprimer } = appareilQuiAttend()
    const premier = synchroniser()
    depots[0](rendu(REPERE_AVANT, 'pates'))
    await premier
    expect(memoire.repereDuCompte()).toBe(REPERE_AVANT)
    const enRetard = synchroniser()
    expect(await supprimer()).toBe('fait')
    depots[1](rendu(REPERE_AVANT, 'tgv-100km'))
    expect(await enRetard).toBeNull()
    expect(memoire.repereDuCompte()).toBeNull()
    expect(memoire.carnet()).toEqual(['pates']) // l'appareil garde sa Progression
  })
})

describe('ce que le serveur accepte', () => {
  it("écarte les jours impossibles (avant le premier Duel du jour, ou demain) et tout ce qui n'a pas la bonne forme", async () => {
    const m = monde()
    const brut = {
      partiesDuJour: [partie('2020-01-01', 10), partie(MARDI, 99), partie(MERCREDI, 10), { jour: '<script>' }, null],
      joursProteges: ['2020-01-02', LUNDI, 12],
      jokers: 50,
      recordSurvie: 'beaucoup',
      carnet: ['pates', 'DROP TABLE comptes;', 7],
      intrus: 'x',
    }
    const { progression } = (await deposer(m.base, 1, { progression: brut, repere: null }, MARDI)) as Depot
    expect(progression).toEqual(avec({ partiesDuJour: [partie(MARDI, 10)], joursProteges: [LUNDI], jokers: 3, carnet: ['pates'] }))
    expect(ligne(m.base)!.faits).not.toContain('intrus')
  })

  it("une ligne abîmée dans la base ne bloque pas le joueur : l'appareil la répare", async () => {
    const m = monde()
    const telephone = m.appareil()
    telephone.jouer(MARDI, 8)
    await telephone.synchroniser()
    m.base.sqlite.exec(`UPDATE progressions SET faits = '{pas du json', reponses = 'non plus'`)
    expect(await telephone.synchroniser()).toEqual({ joker: null })
    expect(JSON.parse(ligne(m.base)!.faits).partiesDuJour).toHaveLength(1)
  })
})

describe('supprimer son Compte, puis le recréer (question A du lot 4)', () => {
  it("l'appareil qui supprime garde sa Progression, oublie le repère, et rejoindra le prochain Compte", async () => {
    const m = monde()
    const telephone = m.appareil()
    telephone.jouer(MARDI, 7)
    await telephone.synchroniser()
    expect(telephone.memoire.repereDuCompte()).not.toBeNull()
    expect(await telephone.supprimer()).toBe('fait')
    expect(telephone.memoire.repereDuCompte()).toBeNull()
    expect(telephone.memoire.progression().partiesDuJour.map((p) => p.score)).toEqual([7])
    expect(ligne(m.base)).toBeUndefined()
  })

  it("serveur injoignable : rien n'est supprimé, et l'appareil garde tout, repère compris", async () => {
    const m = monde()
    const telephone = m.appareil()
    await telephone.synchroniser()
    const repere = telephone.memoire.repereDuCompte()
    m.enLigne = false
    expect(await telephone.supprimer()).toBeNull()
    expect(telephone.memoire.repereDuCompte()).toBe(repere)
    expect(ligne(m.base)).toBeDefined()
  })

  it("l'autre appareil, resté sur l'ancien repère : « autre-compte », puis « L'ajouter à mon compte » ne perd rien", async () => {
    const m = monde()
    const telephone = m.appareil()
    const ordinateur = m.appareil()
    telephone.jouer(LUNDI, 5)
    ordinateur.jouer(MARDI, 9)
    await telephone.synchroniser()
    await ordinateur.synchroniser()
    await telephone.supprimer()
    // Le joueur recrée un Compte depuis l'ordinateur (un nouveau numéro : 3).
    m.base.sqlite.prepare("INSERT INTO comptes (numero, adresse, cree_le, derniere_connexion) VALUES (3, 'joueur1@exemple.fr', ?, ?)").run(MARDI, MARDI)
    ordinateur.connexion.compte = 3
    expect(await ordinateur.synchroniser()).toBe('autre-compte')
    // Rien n'a été écrit pour le nouveau Compte, rien n'a été oublié sur l'ordinateur.
    expect(ligne(m.base, 3)).toBeUndefined()
    expect(await ordinateur.ajouter()).toEqual({ joker: 'gagne' })
    const progression = ordinateur.memoire.progression()
    expect(progression.partiesDuJour.map((p) => [p.jour, p.score])).toEqual([
      [LUNDI, 5],
      [MARDI, 9],
    ])
    expect(JSON.parse(ligne(m.base, 3)!.faits).partiesDuJour).toHaveLength(2)
    // Désormais relié au nouveau Compte : les échanges suivants se passent comme d'habitude.
    expect(ordinateur.memoire.repereDuCompte()).toBe(ligne(m.base, 3)!.repere)
    expect(await ordinateur.synchroniser()).toEqual({ joker: null })
  })
})
