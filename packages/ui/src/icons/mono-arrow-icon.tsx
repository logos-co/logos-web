import type { SVGProps } from 'react'

/** The Fira Code SemiBold "→" that ends mono CTA labels in Figma, outlined. Its ink is 0.586 × 0.65 em. */
export function MonoArrowIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 5.86 6.5" {...props}>
      <path
        d="M2.945 0L5.86 3.25L2.945 6.5L2.055 5.735L3.01 4.69C3.173 4.51 3.335 4.347 3.495 4.2C3.658 4.05 3.828 3.917 4.005 3.8H0V2.7H4.01C3.887 2.62 3.772 2.537 3.665 2.45C3.558 2.363 3.453 2.268 3.35 2.165C3.247 2.058 3.133 1.94 3.01 1.81L2.055 0.765L2.945 0Z"
        fill="currentColor"
      />
    </svg>
  )
}
