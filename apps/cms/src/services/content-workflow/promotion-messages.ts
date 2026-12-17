import type { BranchPromotion } from '@repo/content/github'

export const PROMOTION_NOT_ENABLED_MESSAGE =
  'Content promotion is not enabled yet, so the CMS opened a release PR instead. Ask an admin to enable content promotion.'
export const RELEASE_PR_MESSAGE =
  'The changes include more than content, so the CMS opened a release PR. Once a maintainer approves it, click Sync production again to release it.'
export const RELEASE_PR_PENDING_MESSAGE =
  'The release PR is waiting for an approval of its latest commit. Once a maintainer approves it, click Sync production again.'
export const RELEASE_PR_REFUSED_MESSAGE =
  'The release PR is approved, but the CMS could not fast-forward production. Ask an admin to enable content promotion.'

export const RELEASE_PR_BLOCKED_MESSAGE =
  'The changes include more than content, and an open develop to master PR that the CMS did not open blocks the release. Ask a maintainer to close it, then click Sync production again.'

export const getPromotionMessage = (
  promotion: BranchPromotion | undefined
): string | undefined => {
  switch (promotion?.kind) {
    case 'release-pr':
      return promotion.reason === 'fast-forward-refused'
        ? PROMOTION_NOT_ENABLED_MESSAGE
        : RELEASE_PR_MESSAGE
    case 'release-pr-pending':
      return RELEASE_PR_PENDING_MESSAGE
    case 'release-pr-refused':
      return RELEASE_PR_REFUSED_MESSAGE
    case 'release-pr-blocked':
      return RELEASE_PR_BLOCKED_MESSAGE
    default:
      return undefined
  }
}
