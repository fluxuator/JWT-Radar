import { syncScrollEdges } from '@fluxuator/plugwright/ui'

/** Minimal stand-in for a scroll container and its frame: only the properties syncScrollEdges reads. */
function list(scrollTop: number, clientHeight: number, scrollHeight: number) {
  const frame = {
    attributes: new Set<string>(),
    toggleAttribute(name: string, force: boolean) {
      if (force) {
        this.attributes.add(name)
      } else {
        this.attributes.delete(name)
      }
    },
  }

  return {
    element: {
      parentElement: frame,
      scrollTop,
      clientHeight,
      scrollHeight,
    } as unknown as HTMLElement,
    frame,
  }
}

describe('syncScrollEdges', () => {
  it('shows no fade when the list does not overflow', () => {
    const { element, frame } = list(0, 300, 300)

    syncScrollEdges(element)
    expect([...frame.attributes]).toEqual([])
  })

  it('shows only the bottom fade at the top of an overflowing list', () => {
    const { element, frame } = list(0, 300, 900)

    syncScrollEdges(element)
    expect([...frame.attributes]).toEqual(['data-fade-bottom'])
  })

  it('shows both fades in the middle', () => {
    const { element, frame } = list(200, 300, 900)

    syncScrollEdges(element)
    expect([...frame.attributes].sort()).toEqual(['data-fade-bottom', 'data-fade-top'])
  })

  it('shows only the top fade at the end', () => {
    const { element, frame } = list(600, 300, 900)

    syncScrollEdges(element)
    expect([...frame.attributes]).toEqual(['data-fade-top'])
  })

  it('ignores a sub-pixel offset at either edge', () => {
    const top = list(0.5, 300, 900)
    const bottom = list(599.5, 300, 900)

    syncScrollEdges(top.element)
    syncScrollEdges(bottom.element)
    expect([...top.frame.attributes]).toEqual(['data-fade-bottom'])
    expect([...bottom.frame.attributes]).toEqual(['data-fade-top'])
  })
})
