import Image from 'next/image'
import type { GatewayText } from '@repo/content/schemas'

import { Button, type ButtonProps } from '@/components/ui'

export const imagePath = '/images/gateway'

export function Copy({ value }: { value: GatewayText }) {
  if (typeof value === 'string') return value

  const { desktop, mobile = desktop, desktopLines, mobileLines } = value

  return (
    <>
      <span className="gateway-copy-desktop">
        {desktopLines ? (
          <>
            <span className="gateway-copy-fluid">{desktop}</span>
            <span className="gateway-copy-lines">{desktopLines}</span>
          </>
        ) : (
          desktop
        )}
      </span>
      <span className="gateway-copy-mobile">
        {mobileLines ? (
          <>
            <span className="gateway-copy-fluid">{mobile}</span>
            <span className="gateway-copy-lines">{mobileLines}</span>
          </>
        ) : (
          mobile
        )}
      </span>
    </>
  )
}

export function SectionHeading({
  title,
  body,
  id,
}: {
  title: GatewayText
  body: GatewayText
  id?: string
}) {
  return (
    <div className="gateway-section-heading gateway-split">
      <h2 id={id}>
        <Copy value={title} />
      </h2>
      <p>
        <Copy value={body} />
      </p>
    </div>
  )
}

export function CaseStudyButton({ className = '', ...props }: ButtonProps) {
  return (
    <Button
      {...props}
      className={`gateway-button gateway-button-${props.variant ?? 'primary'} cursor-pointer ${className}`}
    />
  )
}

export function FigureAsset({
  desktop,
  mobile,
  width,
  height,
  className,
}: {
  desktop: string
  mobile?: string
  width: number
  height: number
  className?: string
}) {
  return (
    <picture className={className}>
      {mobile && (
        <source media="(width < 768px)" srcSet={`${imagePath}/${mobile}.svg`} />
      )}
      <Image
        src={`${imagePath}/${desktop}.svg`}
        width={width}
        height={height}
        unoptimized
        alt=""
      />
    </picture>
  )
}
