export const publicationState = (
  status: unknown
): { hasPublishedDoc: boolean; unpublishedVersionCount: number } =>
  status === 'draft'
    ? { hasPublishedDoc: false, unpublishedVersionCount: 1 }
    : { hasPublishedDoc: true, unpublishedVersionCount: 0 }

export const openPullRequestsOnly = <T extends { status?: string | null }>(
  pullRequests: readonly T[]
): T[] => pullRequests.filter((pr) => !pr.status || pr.status === 'open')
