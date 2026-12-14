import type { CSSProperties } from 'react'
import type { GatewayCopySection } from '@repo/content/schemas'

import { Copy, SectionHeading } from './shared'

export function Witness({ copy }: { copy: GatewayCopySection['witness'] }) {
  const max = Math.max(...copy.bars.map(({ value }) => value))
  return (
    <section className="gateway-section gateway-witness">
      <SectionHeading title={copy.title} body={copy.body} />
      <div className="gateway-split gateway-witness-cards">
        {copy.cards.map(({ title, witness, body }, index) => (
          <article className="gateway-card" key={index}>
            <h3>
              <Copy value={title} />
            </h3>
            <pre>
              <Copy value={witness} />
            </pre>
            <p>
              <Copy value={body} />
            </p>
          </article>
        ))}
      </div>
      <dl className="gateway-witness-bars" data-muster-connections>
        {copy.bars.map(({ label, size, value }) => (
          <div key={value}>
            <dt>
              <Copy value={label} />
            </dt>
            <dd className="gateway-mono">
              <Copy value={size} />
            </dd>
            <span
              className="gateway-bar"
              aria-hidden="true"
              style={
                { '--bar-size': `${(value / max) * 100}%` } as CSSProperties
              }
            />
          </div>
        ))}
      </dl>
    </section>
  )
}
