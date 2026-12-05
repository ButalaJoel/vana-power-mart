import type { SyntheticEvent } from 'react'
import { BRAND_NAME } from '../config/brand'

// Shown when a product has no photo yet or its photo file is missing.
// Inline SVG, so it works even without internet access to another site.
export const FALLBACK_IMAGE =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="400" viewBox="0 0 500 400">' +
      '<rect width="500" height="400" fill="#f4f7f5"/>' +
      '<text x="250" y="195" text-anchor="middle" font-family="Arial, sans-serif" font-size="26" font-weight="700" fill="#0b6843">' + BRAND_NAME + '</text>' +
      '<text x="250" y="230" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#718078">Photo coming soon</text>' +
      '</svg>',
  )

// Swap a broken product photo for the placeholder (only once, so a broken
// placeholder can never cause a loop).
export function showFallbackImage(event: SyntheticEvent<HTMLImageElement>) {
  const image = event.currentTarget
  if (image.dataset.fallback) return
  image.dataset.fallback = '1'
  image.src = FALLBACK_IMAGE
}
