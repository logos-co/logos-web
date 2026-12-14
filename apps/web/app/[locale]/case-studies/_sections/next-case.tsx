import Image from 'next/image'
import { LogosMark } from '@acid-info/logos-ui'
import type { CaseStudiesIndexCopySection } from '@repo/content/schemas'

import type { CopyRenderer } from './copy'
import { CtaLabel, PageLink } from './page-link'

interface NextCaseProps {
  copy: CaseStudiesIndexCopySection['next']
  t: CopyRenderer
}

export function NextCase({ copy, t }: NextCaseProps) {
  return (
    <section className="csi-section csi-next">
      <h2 className="csi-next-title">{copy.title}</h2>
      <div className="csi-panels">
        {copy.panels.map((panel, index) => (
          <PageLink
            key={panel.title}
            href={panel.cta.href}
            className="csi-panel"
          >
            <div className="csi-media csi-panel-media">
              <Image
                src={panel.image.src}
                alt={panel.image.alt}
                fill
                sizes="(min-width: 1024px) 33vw, 100vw"
              />
            </div>
            <h3 className="csi-panel-title">
              {panel.logosMark && (
                <LogosMark
                  className="csi-panel-mark"
                  width="var(--mark-w)"
                  height="var(--mark-h)"
                />
              )}
              <span>{t(`next.panels.${index}.title`, panel.title)}</span>
            </h3>
            <p className="csi-panel-body">
              {t(`next.panels.${index}.body`, panel.body)}
            </p>
            <span className="csi-cta">
              <CtaLabel label={panel.cta.label} />
            </span>
          </PageLink>
        ))}
      </div>
    </section>
  )
}
