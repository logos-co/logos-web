import type { GatewayCopySection } from '@repo/content/schemas'

import { Copy, SectionHeading } from './shared'

export function Comparison({
  copy,
}: {
  copy: GatewayCopySection['comparison']
}) {
  const featured = copy.approaches.length - 1
  const mobileOrder = [
    copy.approaches[featured],
    ...copy.approaches.slice(0, featured),
  ]

  return (
    <section
      className="gateway-section gateway-dark gateway-comparison"
      data-header-tone="dark"
    >
      <SectionHeading
        id="gateway-comparison-heading"
        title={copy.title}
        body={copy.body}
      />
      <table aria-labelledby="gateway-comparison-heading">
        <thead>
          <tr>
            <td />
            {copy.approaches.map(({ title, examples }, index) => (
              <th
                key={index}
                scope="col"
                data-featured={index === featured || undefined}
              >
                <Copy value={title} />
                <span>
                  <Copy value={examples} />
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {copy.labels.map((label, row) => (
            <tr key={row}>
              <th scope="row">
                <Copy value={label} />
              </th>
              {copy.approaches.map(({ values }, column) => (
                <td
                  key={column}
                  data-featured={column === featured || undefined}
                >
                  <Copy value={values[row]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div
        className="gateway-comparison-rail"
        role="region"
        aria-labelledby="gateway-comparison-heading"
        tabIndex={0}
      >
        {mobileOrder.map(({ title, examples, values }, index) => (
          <article key={index} data-featured={index === 0 || undefined}>
            <h3>
              <Copy value={title} />
            </h3>
            <p>
              <Copy value={examples} />
            </p>
            <dl>
              {copy.labels.map((label, row) => (
                <div key={row}>
                  <dt>
                    <Copy value={label} />
                  </dt>
                  <dd>
                    <Copy value={values[row]} />
                  </dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </div>
    </section>
  )
}
