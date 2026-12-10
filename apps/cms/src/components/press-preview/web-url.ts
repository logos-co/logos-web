export const pressPreviewWebUrl = (): string =>
  (process.env.NEXT_PUBLIC_WEB_URL || 'https://logos.co').replace(/\/+$/, '')
