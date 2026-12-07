import type { GatewayCopySection } from '@repo/content/schemas'

import { Copy, SectionHeading } from './shared'

export function Apps({ copy }: { copy: GatewayCopySection['apps'] }) {
  return (
    <section className="gateway-section">
      <SectionHeading title={copy.title} body={copy.body} />
      <div className="gateway-app-cards">
        {copy.cards.map(({ title, body }, index) => (
          <article className="gateway-card" key={index}>
            <h3>
              <Copy value={title} />
            </h3>
            <p>
              <Copy value={body} />
            </p>
          </article>
        ))}
      </div>
      <SectionHeading title={copy.funding.title} body={copy.funding.body} />
      <ol className="gateway-milestones">
        {copy.milestones.map(({ number, title, status }) => (
          <li key={number}>
            <span className="gateway-mono">{number}</span>
            <span>
              <Copy value={title} />
            </span>
            <span className="gateway-mono">
              <Copy value={status} />
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
