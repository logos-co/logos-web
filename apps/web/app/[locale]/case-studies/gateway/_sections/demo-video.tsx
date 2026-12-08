'use client'

import type { GatewayText } from '@repo/content/schemas'
import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'

import { CaseStudyButton, Copy, imagePath } from './shared'

export function DemoVideo({ caption }: { caption: GatewayText }) {
  const t = useTranslations()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [hasPlayed, setHasPlayed] = useState(false)

  function play() {
    const video = videoRef.current
    if (!video) return

    video.focus({ preventScroll: true })
    void video.play().catch(() => {})
  }

  return (
    <figure className="gateway-recording">
      <video
        ref={videoRef}
        src="/videos/gateway/lez-btc-ui-swap-demo-silent.mp4"
        poster={`${imagePath}/maker-desk.png`}
        width={1920}
        height={1080}
        aria-labelledby="gateway-recording-caption"
        controls
        playsInline
        preload="none"
        onPlaying={() => setHasPlayed(true)}
      >
        <track
          kind="captions"
          src="/videos/gateway/lez-btc-ui-swap-demo.en.vtt"
          srcLang="en"
          label={t('locale.en')}
        />
      </video>
      {!hasPlayed && (
        <CaseStudyButton
          className="gateway-recording-play"
          icon={false}
          onClick={play}
          type="button"
        >
          {t('common.playDemo')}
        </CaseStudyButton>
      )}
      <figcaption id="gateway-recording-caption" className="sr-only">
        <Copy value={caption} />
      </figcaption>
    </figure>
  )
}
