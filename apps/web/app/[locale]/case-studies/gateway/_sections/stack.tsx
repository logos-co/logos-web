import { Fragment } from 'react'
import type { GatewayCopySection } from '@repo/content/schemas'

import { Copy, FigureAsset, SectionHeading } from './shared'

export function Stack({ copy }: { copy: GatewayCopySection['stack'] }) {
  return (
    <section className="gateway-section gateway-gray gateway-stack-section">
      <SectionHeading title={copy.title} body={copy.body} />
      <div className="gateway-stack" data-muster-connections>
        <div className="gateway-stack-nodes">
          {copy.nodes.map(({ title, badge, items }, index) => (
            <Fragment key={index}>
              {index > 0 && (
                <FigureAsset
                  desktop="stack-arrow"
                  mobile="stack-arrow-mobile"
                  width={35}
                  height={9}
                  className="gateway-stack-arrow"
                />
              )}
              <article className="gateway-card">
                <div>
                  <h3>
                    <Copy value={title} />
                  </h3>
                  {badge && <span className="gateway-badge">{badge}</span>}
                </div>
                <ul>
                  {items.map((item, itemIndex) => (
                    <li key={itemIndex}>
                      <Copy value={item} />
                    </li>
                  ))}
                </ul>
              </article>
            </Fragment>
          ))}
        </div>
        <div className="gateway-settles gateway-dark">
          <h3>{copy.settles}</h3>
          <ul>
            {copy.chains.map((chain, index) => (
              <li key={index}>
                <Copy value={chain} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
