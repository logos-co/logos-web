import type { GatewayCopySection } from '@repo/content/schemas'

import { Copy, SectionHeading } from './shared'

export function Cryptography({
  copy,
}: {
  copy: GatewayCopySection['cryptography']
}) {
  return (
    <section className="gateway-section">
      <SectionHeading title={copy.title} body={copy.body} />
      <div className="gateway-secret gateway-dark">
        <h3>
          <Copy value={copy.secret} />
        </h3>
        <dl>
          {copy.formulas.map(({ label, body }, index) => (
            <div key={index}>
              <dt>
                <Copy value={label} />
              </dt>
              <dd>
                <Copy value={body} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="gateway-phases">
        {copy.phases.map(({ title, body, steps }, index) => (
          <article className="gateway-card" key={index}>
            <h3>
              <Copy value={title} />
            </h3>
            <p>
              <Copy value={body} />
            </p>
            <ol>
              {steps.map(({ number, body, badge }) => (
                <li key={number}>
                  <span className="gateway-mono">{number}</span>
                  <p>
                    <Copy value={body} />
                  </p>
                  <span className="gateway-badge" data-chain={badge}>
                    {badge}
                  </span>
                </li>
              ))}
            </ol>
          </article>
        ))}
      </div>
    </section>
  )
}
