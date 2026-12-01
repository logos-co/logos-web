import { readFile } from 'node:fs/promises'
import { sourceResults } from './check.mjs'

const marker = '<!-- logos-content-sync-pr '

export async function readReport(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch {
    return null
  }
}

export function contentWarnings(report, conclusion) {
  const warnings = []
  if (conclusion !== 'success')
    warnings.push('The release test did not finish successfully.')
  if (report?.version !== 1 || !Array.isArray(report.sources)) {
    warnings.push('CI could not verify the content report.')
    return warnings
  }
  for (const row of sourceResults(report)) {
    if (row.healthy) continue
    const status = ['fallback', 'incomplete', 'missing'].includes(row.status)
      ? row.status
      : 'invalid status'
    const reason =
      typeof row.detail === 'string' &&
      row.detail.match(
        /\b(Timeout|HTTP [45]\d\d|Invalid response|Request failed)\b/i
      )
    warnings.push(
      `${row.source}: ${status}${reason ? ' (' + reason[0] + ')' : ''}`
    )
  }
  return warnings
}

export async function commentOnPullRequest(github, context, report) {
  const run = context.payload.workflow_run
  if (!run.head_repository?.owner || !run.head_branch) return
  const { issues, pulls } = github.rest
  const { data: candidates } = await pulls.list({
    ...context.repo,
    head: `${run.head_repository.owner.login}:${run.head_branch}`,
    state: 'open',
    per_page: 100,
  })
  const associated = run.pull_requests.map((pr) => pr.number)
  const matches = candidates.filter(
    (pr) =>
      pr.head.repo?.id === run.head_repository.id &&
      pr.head.sha === run.head_sha &&
      (!associated.length || associated.includes(pr.number))
  )
  // A fork run can omit PR associations. Only act on an unambiguous match.
  if (matches.length !== 1) return
  const number = matches[0].number
  const target = { ...context.repo, issue_number: number }
  const comments = await github.paginate(issues.listComments, {
    ...target,
    per_page: 100,
  })
  const previous = comments.find(
    (c) => c.user?.login === 'github-actions[bot]' && c.body?.startsWith(marker)
  )
  const previousRun = previous?.body.match(
    /^<!-- logos-content-sync-pr (\d+) (\d+) -->/
  )
  if (
    previousRun &&
    (+previousRun[1] > run.id ||
      (+previousRun[1] === run.id && +previousRun[2] > run.run_attempt))
  )
    return

  const warnings = contentWarnings(report, run.conclusion)
  if (!previous && !warnings.length) return
  const summary = warnings.length
    ? '### Content sync warnings\n\n' + warnings.map((w) => '- ' + w).join('\n')
    : '### Content sync\n\nAll five sources passed in PR CI.'
  const body = `${marker}${run.id} ${run.run_attempt} -->\n${summary}\n\n[PR CI run](${run.html_url}/attempts/${run.run_attempt})`
  if (body === previous?.body) return
  const { data: current } = await pulls.get({
    ...context.repo,
    pull_number: number,
  })
  if (current.state !== 'open' || current.head.sha !== run.head_sha) return
  if (previous)
    await issues.updateComment({
      ...context.repo,
      comment_id: previous.id,
      body,
    })
  else await issues.createComment({ ...target, body })
}
