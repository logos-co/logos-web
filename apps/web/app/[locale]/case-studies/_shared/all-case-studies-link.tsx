import { ButtonArrowIcon } from '@/components/ui'
import { ROUTES } from '@/constants/routes'
import { Link } from '@/i18n/navigation'

import './all-case-studies-link.css'

interface AllCaseStudiesLinkProps {
  label: string
}

/** Back to the case studies index, at the right of a case study cover's logo row. */
export function AllCaseStudiesLink({ label }: AllCaseStudiesLinkProps) {
  return (
    <Link
      href={ROUTES.caseStudies}
      className="case-study-index-link cursor-pointer"
    >
      {label}
      <ButtonArrowIcon />
    </Link>
  )
}
