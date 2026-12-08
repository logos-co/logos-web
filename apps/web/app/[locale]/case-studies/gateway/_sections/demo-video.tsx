'use client'

import type { GatewayText } from '@repo/content/schemas'
import { useTranslations } from 'next-intl'
import type { MouseEvent, PointerEvent } from 'react'

import { Copy, imagePath } from './shared'

export function DemoVideo({ caption }: { caption: GatewayText }) {
  const localeNames = useTranslations('locale')

  function playFromPicture(event: MouseEvent<HTMLVideoElement>) {
    const video = event.currentTarget
    if (!video.paused || event.nativeEvent.composedPath()[0] !== video) return

    // Let the native media action finish before requesting playback.
    requestAnimationFrame(() => {
      if (video.paused) void video.play().catch(() => {})
    })
  }

  function playFromTouch(event: PointerEvent<HTMLVideoElement>) {
    if (event.pointerType === 'touch') playFromPicture(event)
  }

  return (
    <figure className="gateway-recording">
      <video
        className="cursor-pointer"
        src="/videos/gateway/lez-btc-ui-swap-demo-silent.mp4"
        poster={`${imagePath}/maker-desk.png`}
        width={1920}
        height={1080}
        aria-labelledby="gateway-recording-caption"
        controls
        playsInline
        preload="none"
        onClick={playFromPicture}
        onPointerUp={playFromTouch}
      >
        <track
          kind="captions"
          src="/videos/gateway/lez-btc-ui-swap-demo.en.vtt"
          srcLang="en"
          label={localeNames('en')}
        />
      </video>
      <figcaption id="gateway-recording-caption" className="sr-only">
        <Copy value={caption} />
      </figcaption>
    </figure>
  )
}
