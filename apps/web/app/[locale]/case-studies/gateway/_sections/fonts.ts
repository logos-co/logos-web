import localFont from 'next/font/local'

export const rhymesText = localFont({
  src: '../../../../../../past-present-future/static/fonts/rhymes-text.woff2',
  weight: '400',
  style: 'normal',
  display: 'swap',
  variable: '--gateway-rhymes-text',
  fallback: ['Times New Roman', 'Georgia', 'serif'],
})
