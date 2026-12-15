import '../../../../../web/css/tailwind.css'
import '@repo/media/media-detail.css'
import 'katex/dist/katex.min.css'

import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { fontVariables } from '../../../../../web/app/fonts'

export const metadata: Metadata = {
  title: 'Press preview | Logos CMS',
  robots: { index: false, follow: false },
}

export default function PreviewLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`scroll-smooth ${fontVariables}`}>
      <body>{children}</body>
    </html>
  )
}
