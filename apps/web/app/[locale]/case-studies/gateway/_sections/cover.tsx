import Image from 'next/image'
import { LogosMark, LogosWordmark } from '@acid-info/logos-ui'
import type { GatewayCopySection } from '@repo/content/schemas'

import { Copy, FigureAsset, imagePath } from './shared'

export function Cover({ copy }: { copy: GatewayCopySection['cover'] }) {
  return (
    <header
      className="gateway-cover gateway-dark"
      data-case-study-poster
      data-header-tone="dark"
    >
      <div className="gateway-cover-brand">
        <span className="gateway-logos-lockup">
          <span className="sr-only">Logos</span>
          <LogosMark />
          <LogosWordmark />
        </span>
        <span aria-hidden="true">×</span>
        <span className="gateway-project-lockup">
          <FigureAsset
            desktop="gateway-mark"
            mobile="gateway-mark-mobile"
            width={26}
            height={28}
          />
          {copy.project}
        </span>
      </div>
      <div className="gateway-cover-photo">
        <Image
          src={`${imagePath}/misty-gorge.png`}
          alt=""
          width={2172}
          height={724}
          preload
        />
      </div>
      <div className="gateway-cover-copy">
        <h1>
          <Copy value={copy.title} />
        </h1>
        <p className="gateway-cover-note">
          <Copy value={copy.note} />
        </p>
      </div>
    </header>
  )
}
