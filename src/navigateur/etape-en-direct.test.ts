import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAnimation, useEtapeEnDirect } from './etape-en-direct.ts'

describe('une étape vue en direct', () => {
  const suivre = () => {
    const { result } = renderHook(() => useEtapeEnDirect())
    return {
      enDirect: () => result.current.enDirect,
      etat: (etat: 'connexion' | 'connecte' | 'reconnexion') => act(() => result.current.surEtat(etat)),
      etape: (cle: string) => act(() => result.current.surEtape(cle)),
    }
  }

  it('est celle qui change sous les yeux de l’écran, jamais la première reçue', () => {
    const suivi = suivre()
    suivi.etat('connecte')
    suivi.etape('revelation-2')
    expect(suivi.enDirect()).toBeNull()
    suivi.etape('classement-2')
    expect(suivi.enDirect()).toBe('classement-2')
    // Un pseudo retiré, une réponse reçue : la même étape, renvoyée, ne coupe pas l'animation.
    suivi.etape('classement-2')
    expect(suivi.enDirect()).toBe('classement-2')
  })

  it('ne l’est plus après une reconnexion, même si l’étape a changé entre-temps', () => {
    const suivi = suivre()
    suivi.etat('connecte')
    suivi.etape('duel-0')
    suivi.etat('reconnexion')
    suivi.etat('connecte')
    suivi.etape('revelation-0')
    expect(suivi.enDirect()).toBeNull()
    suivi.etape('classement-0')
    expect(suivi.enDirect()).toBe('classement-0')
  })
})

describe('une animation', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())
  const jouer = (cle: string | null, duree: number) =>
    renderHook((p: { cle: string | null; duree: number }) => useAnimation(p.cle, p.duree), { initialProps: { cle, duree } })

  it('s’arrête toute seule au bout de sa durée', () => {
    const { result } = jouer('revelation-0', 2500)
    expect(result.current.enCours).toBe(true)
    act(() => vi.advanceTimersByTime(2499))
    expect(result.current.enCours).toBe(true)
    act(() => vi.advanceTimersByTime(1))
    expect(result.current.enCours).toBe(false)
  })

  it('s’arrête dès qu’on le demande, et l’étape suivante a la sienne', () => {
    const { result, rerender } = jouer('revelation-0', 2500)
    act(() => result.current.finir())
    expect(result.current.enCours).toBe(false)
    rerender({ cle: 'classement-0', duree: 2000 })
    expect(result.current.enCours).toBe(true)
  })

  it('ne commence pas sans étape vue en direct, ni quand sa durée est nulle', () => {
    expect(jouer(null, 2500).result.current.enCours).toBe(false)
    expect(jouer('duel-0', 0).result.current.enCours).toBe(false)
  })
})
