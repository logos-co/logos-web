import Image from 'next/image'

const GRAPH_WIDTHS = [803, 1606, 2400]
const GRAPH_SIZES = '(min-width: 1440px) 803px, 100vw'

const responsiveGraphs = new Set(
  [
    'discovery',
    'diligence',
    'negotiation',
    'contracting',
    'ordering',
    'settlement',
    'enforcement',
  ].map((link) => `/images/prifi/supply-chain-${link}.webp`)
)

export default function GraphImage({ src, alt }: { src: string; alt: string }) {
  const optimised = responsiveGraphs.has(src)
  const stem = src.replace(/\.webp$/, '')

  return (
    <picture>
      {optimised && (
        <source
          type="image/webp"
          sizes={GRAPH_SIZES}
          srcSet={GRAPH_WIDTHS.map(
            (width) => `${stem}-${width}.webp ${width}w`
          ).join(', ')}
        />
      )}
      <Image
        src={src}
        alt={alt}
        fill
        loading="lazy"
        sizes={GRAPH_SIZES}
        className={optimised ? 'object-cover' : 'object-cover object-top'}
      />
    </picture>
  )
}
