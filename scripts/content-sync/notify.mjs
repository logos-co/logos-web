import {
  deploymentHostname,
  deploymentOrigin,
  sourceResults,
} from './check.mjs'

async function alertDecision(deploymentUrl, checkResult) {
  const { hostname } = deploymentOrigin(deploymentUrl)
  let report
  try {
    const response = await fetch('https://logos.co/content-sync.json', {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    report = await response.json()
    if (
      report?.version !== 1 ||
      typeof report.deployment !== 'string' ||
      !deploymentHostname.test(report.deployment) ||
      !Array.isArray(report.sources)
    )
      throw new Error('Invalid production report')
  } catch (error) {
    const reason = error instanceof SyntaxError ? 'Invalid JSON' : error.message
    return {
      state: 'open',
      message: `Could not verify production content sync (${reason}).`,
    }
  }

  if (report.deployment !== hostname)
    return {
      state: null,
      message:
        'Skipped this run because logos.co serves a different deployment.',
    }

  const failed = sourceResults(report).filter((row) => !row.healthy)
  if (failed.length)
    return {
      state: 'open',
      message: `Content sync failed for ${failed.map((row) => row.source).join(', ')}.`,
    }
  if (checkResult !== 'success')
    return {
      state: 'open',
      message:
        'The deployment check failed for the current production release.',
    }
  return {
    state: 'closed',
    message: 'Content sync recovered. All five sources passed.',
  }
}

export async function notifyIssue({
  deploymentUrl,
  checkResult,
  issues,
  target,
  runUrl,
}) {
  const { state, message } = await alertDecision(deploymentUrl, checkResult)
  if (!state) return message
  const { data: issue } = await issues.get(target)
  if (issue.pull_request)
    throw new Error('Configure a dedicated issue for Content sync')
  if (issue.state !== state) {
    await issues.update({ ...target, state })
    await issues.createComment({
      ...target,
      body: `${message} [Deployment check](${runUrl})`,
    })
  }
  return message
}
