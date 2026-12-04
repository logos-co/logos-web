import type { Metadata } from 'next'

import { GatewayScaffold } from './_sections/scaffold'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default function GatewayCaseStudyPage() {
  return <GatewayScaffold />
}
