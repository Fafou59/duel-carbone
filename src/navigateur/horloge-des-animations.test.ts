import { afterEach, describe, expect, it, vi } from 'vitest'
import { lancerHorloge } from './horloge-des-animations.ts'

describe("L'horloge partagée avec les animations CSS", () => {
  afterEach(() => vi.useRealTimers())

  it("donne l'heure de l'animation du navigateur : 0 tant que l'écran n'est pas dessiné", () => {
    const animation = { currentTime: null as number | null, onfinish: null as (() => void) | null, cancel: vi.fn() }
    const element = Object.assign(document.createElement('p'), { animate: vi.fn(() => animation as unknown as Animation) })
    const aLaFin = vi.fn()
    const horloge = lancerHorloge(element, 900, aLaFin)
    expect(horloge.temps()).toBe(0)
    animation.currentTime = 450
    expect(horloge.temps()).toBe(450)
    animation.onfinish?.()
    expect(aLaFin).toHaveBeenCalledOnce()
    horloge.arreter()
    expect(animation.cancel).toHaveBeenCalledOnce()
  })

  it("sans animations dans le navigateur, suit l'heure ordinaire, et n'appelle rien une fois arrêtée", () => {
    vi.useFakeTimers()
    const aLaFin = vi.fn()
    const horloge = lancerHorloge(document.createElement('p'), 900, aLaFin)
    vi.advanceTimersByTime(450)
    expect(horloge.temps()).toBe(450)
    vi.advanceTimersByTime(450)
    expect(aLaFin).toHaveBeenCalledOnce()
    lancerHorloge(document.createElement('p'), 900, aLaFin).arreter()
    vi.advanceTimersByTime(900)
    expect(aLaFin).toHaveBeenCalledOnce()
  })
})
