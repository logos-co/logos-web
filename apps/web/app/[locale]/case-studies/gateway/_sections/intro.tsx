import type { GatewayCopySection } from '@repo/content/schemas'
import { useTranslations } from 'next-intl'

import { EXTERNAL_URLS, ROUTES } from '@/constants/routes'
import { CaseStudyButton, Copy } from './shared'

export function Intro({ copy }: { copy: GatewayCopySection['intro'] }) {
  const localeNames = useTranslations('locale')

  return (
    <section
      className="gateway-section gateway-intro gateway-dark"
      data-header-tone="dark"
    >
      <div className="gateway-split gateway-intro-copy">
        <h2>
          <Copy value={copy.title} />
        </h2>
        <div>
          <p className="gateway-lead">
            <Copy value={copy.body} />
          </p>
          <div className="gateway-actions">
            <CaseStudyButton href={ROUTES.atomicSwapsRfp}>
              {copy.rfpLabel}
            </CaseStudyButton>
            <CaseStudyButton
              href={EXTERNAL_URLS.gatewayAtomicSwapsRepository}
              variant="secondary"
            >
              {copy.repositoryLabel}
            </CaseStudyButton>
          </div>
        </div>
      </div>
      <figure className="gateway-recording">
        <video
          src="/videos/gateway/lez-btc-ui-swap-demo.mp4"
          poster="/videos/gateway/lez-btc-ui-swap-demo.jpg"
          width={1920}
          height={1080}
          aria-labelledby="gateway-recording-caption"
          controls
          playsInline
          preload="none"
        >
          <track
            kind="captions"
            src="/videos/gateway/lez-btc-ui-swap-demo.en.vtt"
            srcLang="en"
            label={localeNames('en')}
          />
        </video>
        <figcaption id="gateway-recording-caption" className="sr-only">
          <Copy value={copy.recording} />
        </figcaption>
      </figure>
      <dl className="gateway-stats">
        {copy.stats.map(({ label, body }, index) => {
          const count =
            index >= 2 && typeof label === 'string' ? label : undefined
          return (
            <div key={index}>
              <dt>
                {count ? (
                  <>
                    <span className="sr-only">{count}</span>
                    <span aria-hidden="true" data-muster-count={count}>
                      {count}
                    </span>
                  </>
                ) : (
                  <Copy value={label} />
                )}
              </dt>
              <dd>
                <Copy value={body} />
              </dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}
