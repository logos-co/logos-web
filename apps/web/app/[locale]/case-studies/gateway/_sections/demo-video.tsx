import type { GatewayText } from '@repo/content/schemas'
import { useTranslations } from 'next-intl'

import { Copy, imagePath } from './shared'

export function DemoVideo({ caption }: { caption: GatewayText }) {
  const localeNames = useTranslations('locale')

  return (
    <figure className="gateway-recording">
      <video
        src="/videos/gateway/lez-btc-ui-swap-demo-silent.mp4"
        poster={`${imagePath}/maker-desk.png`}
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
        <Copy value={caption} />
      </figcaption>
    </figure>
  )
}
