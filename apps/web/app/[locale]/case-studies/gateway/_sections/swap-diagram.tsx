import type { GatewayCopySection, GatewayText } from '@repo/content/schemas'

import { Copy, FigureAsset } from './shared'

interface ParticipantProps {
  role: string
  asset: string
}

function Participant({ role, asset }: ParticipantProps) {
  return (
    <div className="gateway-participant">
      <div className="gateway-participant-mark">
        <FigureAsset
          desktop="participant"
          mobile="participant-mobile"
          width={26}
          height={26}
        />
        <FigureAsset
          desktop="participant-dot"
          mobile="participant-dot-mobile"
          width={10}
          height={10}
        />
        <span>{role}</span>
      </div>
      <div className="gateway-coin">
        <FigureAsset
          desktop="coin"
          mobile="coin-mobile"
          width={38}
          height={38}
        />
        <span>{asset}</span>
      </div>
    </div>
  )
}

export function SwapDiagram({
  copy,
  active,
  caption,
}: {
  copy: GatewayCopySection['swap']
  active: number
  caption: GatewayText
}) {
  const { bitcoin, executionZone, empty, taker, maker, btc, lez } = copy.diagram
  const lockedBitcoin = active >= 1 && active <= 3
  const lockedLez = active === 2

  return (
    <figure className="gateway-swap-diagram">
      <div className="gateway-swap-art gateway-mono" aria-hidden="true">
        <div className="gateway-lockbox">
          <span>{bitcoin}</span>
          <div data-locked={lockedBitcoin || undefined}>
            {lockedBitcoin ? btc : empty}
          </div>
        </div>
        <div className="gateway-swap-path">
          <Participant role={taker} asset={btc} />
          <div className="gateway-message">
            <span>
              <Copy
                value={active === 0 ? copy.first.message : copy.steps[active]}
              />
            </span>
            <FigureAsset
              desktop="offer-arrow"
              mobile="offer-arrow-mobile"
              width={431}
              height={9}
            />
            {active === 0 && (
              <span>
                <Copy value={copy.first.transport} />
              </span>
            )}
          </div>
          <Participant role={maker} asset={lez} />
        </div>
        <div className="gateway-lockbox gateway-lockbox-bottom">
          <div data-locked={lockedLez || undefined}>
            {lockedLez ? lez : empty}
          </div>
          <span>{executionZone}</span>
        </div>
      </div>
      <figcaption>
        <Copy value={caption} />
      </figcaption>
    </figure>
  )
}
