import { Fragment } from 'react'
import Image from 'next/image'
import type { PublicStackPolicyCopySection } from '@repo/content/schemas'

import { Lines } from './atoms'

export function Hero({ copy }: { copy: PublicStackPolicyCopySection['hero'] }) {
  return (
    <section className="psp-hero">
      <div className="psp-hero-photo">
        <Image
          src={copy.image.src}
          alt={copy.image.alt}
          fill
          priority
          sizes="calc(100vw - 24px)"
          className="psp-hero-image"
        />
        <h1 className="psp-hero-title">
          {copy.title.split('\n').map((line, index) => (
            <Fragment key={index}>
              {index > 0 && ' '}
              <span className="psp-hero-title-line">{line}</span>
            </Fragment>
          ))}
        </h1>
      </div>
      <p className="psp-hero-intro">
        <Lines>{copy.intro}</Lines>
      </p>
    </section>
  )
}
