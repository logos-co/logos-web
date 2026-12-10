import type { ReactNode } from 'react'
import 'katex/dist/katex.min.css'

import { MediaRendererProvider } from '@/components/media-renderer-provider'

export default function MediaLayout({ children }: { children: ReactNode }) {
  return <MediaRendererProvider>{children}</MediaRendererProvider>
}
