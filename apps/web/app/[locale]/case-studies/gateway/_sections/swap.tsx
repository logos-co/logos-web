'use client'

import { useRef, useState, type KeyboardEvent } from 'react'
import type { GatewayCopySection } from '@repo/content/schemas'

import { CaseStudyButton, Copy, SectionHeading } from './shared'
import { SwapDiagram } from './swap-diagram'

export function Swap({
  copy,
  phases,
}: {
  copy: GatewayCopySection['swap']
  phases: GatewayCopySection['cryptography']['phases']
}) {
  const [active, setActive] = useState(0)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const { steps, first } = copy
  const lock = phases[1]
  const claim = phases[2]
  const refund = phases[3]
  const details = [
    { body: first.body, caption: first.caption, outcome: first.outcome },
    { body: lock.steps[0].body, caption: lock.body },
    { body: lock.steps[1].body, caption: lock.body },
    { body: claim.steps[0].body, caption: claim.body },
    { body: claim.steps[1].body, caption: claim.body },
    {
      body: refund.steps[0].body,
      outcome: refund.steps[1].body,
      caption: refund.body,
    },
  ]
  const { body, outcome, caption } = details[active]

  function select(index: number, focus = false) {
    setActive(index)
    const tab = tabs.current[index]
    const list = tab?.parentElement
    if (tab && list) {
      const bounds = tab.getBoundingClientRect()
      const rail = list.getBoundingClientRect()
      if (bounds.left < rail.left) list.scrollLeft -= rail.left - bounds.left
      if (bounds.right > rail.right)
        list.scrollLeft += bounds.right - rail.right
    }
    if (focus) tab?.focus({ preventScroll: true })
  }

  function handleKey(event: KeyboardEvent<HTMLButtonElement>) {
    let target: number
    switch (event.key) {
      case 'ArrowRight':
        target = (active + 1) % steps.length
        break
      case 'ArrowLeft':
        target = (active - 1 + steps.length) % steps.length
        break
      case 'Home':
        target = 0
        break
      case 'End':
        target = steps.length - 1
        break
      default:
        return
    }
    event.preventDefault()
    select(target, true)
  }

  const next = (active + 1) % steps.length

  return (
    <section className="gateway-section gateway-dark" data-header-tone="dark">
      <SectionHeading
        title={copy.title}
        body={copy.body}
        id="gateway-swap-title"
      />
      <div className="gateway-split gateway-swap">
        <SwapDiagram copy={copy} active={active} caption={caption} />
        <div className="gateway-swap-controls">
          <div
            className="gateway-tabs"
            role="tablist"
            aria-labelledby="gateway-swap-title"
          >
            {steps.map((step, index) => (
              <button
                ref={(element) => {
                  tabs.current[index] = element
                }}
                id={`gateway-step-${index}`}
                key={step}
                className="cursor-pointer"
                type="button"
                role="tab"
                aria-controls="gateway-swap-panel"
                aria-selected={active === index}
                tabIndex={active === index ? 0 : -1}
                onClick={() => select(index)}
                onKeyDown={handleKey}
              >
                {step}
              </button>
            ))}
          </div>
          <div
            id="gateway-swap-panel"
            role="tabpanel"
            aria-labelledby={`gateway-step-${active}`}
            aria-live="polite"
          >
            <div key={active} className="gateway-step-copy">
              <h3>{active === 0 ? first.title : steps[active]}</h3>
              <p>
                <Copy value={body} />
              </p>
              {outcome && (
                <p>
                  <Copy value={outcome} />
                </p>
              )}
            </div>
          </div>
          <CaseStudyButton
            type="button"
            variant="secondary"
            onClick={() => select(next)}
          >
            {active === 0
              ? copy.firstNext
              : next === 0
                ? copy.restart
                : copy.next.replace('{step}', steps[next])}
          </CaseStudyButton>
        </div>
      </div>
    </section>
  )
}
