import { appendFile } from 'node:fs/promises'

export const deploymentHostname =
  /^logos-co-[a-z0-9]+-status-im-web\.vercel\.app$/

export function deploymentOrigin(deploymentUrl) {
  const url = new URL(deploymentUrl)
  if (
    !deploymentHostname.test(url.hostname) ||
    url.href !== `https://${url.hostname}/`
  )
    throw new Error('Expected an immutable logos-co-web deployment URL')
  return url
}

export function sourceResults(report) {
  return [
    'Calendar',
    'Articles',
    'Contributions',
    'Active Circles',
    'Winnable Issues',
  ].map((source) => {
    const rows = report.sources.filter((row) => row?.source === source)
    const row =
      rows.length === 1
        ? rows[0]
        : { status: 'missing', detail: 'Missing or duplicate result' }
    return {
      ...row,
      source,
      healthy: ['live', 'reviewed'].includes(row.status),
    }
  })
}

export async function checkDeployment(deploymentUrl) {
  const url = deploymentOrigin(deploymentUrl)
  const response = await fetch(new URL('/content-sync.json', url), {
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok)
    throw new Error(
      `Content sync report returned HTTP ${response.status} at ${url.origin}`
    )
  const report = await response.json()
  if (
    report.version !== 1 ||
    report.deployment !== url.hostname ||
    !Array.isArray(report.sources)
  ) {
    throw new Error(
      'Content sync report is missing or belongs to a different deployment'
    )
  }
  const summary = [
    `[Production deployment](${url.origin}) at ${report.builtAt}`,
    '',
    '| Source | Result | Data used | Captured (UTC) |',
    '| --- | --- | --- | --- |',
  ]
  let failed = false
  for (const row of sourceResults(report)) {
    if (!row.healthy) failed = true
    const detail = String(row.detail)
      .replace(/[\r\n|<>]/g, ' ')
      .slice(0, 900)
    summary.push(
      `| ${row.source} | ${row.status} | ${detail} | ${row.capturedAt ?? 'unknown'} |`
    )
  }
  return { summary: summary.join('\n') + '\n', failed }
}

if (import.meta.main) {
  let result
  try {
    result = await checkDeployment(process.env.DEPLOYMENT_URL)
  } catch (error) {
    result = {
      failed: true,
      summary: `Content sync could not verify the deployment report. ${error.message}\n`,
    }
  }
  process.stdout.write(result.summary)
  if (process.env.GITHUB_STEP_SUMMARY)
    await appendFile(process.env.GITHUB_STEP_SUMMARY, result.summary)
  if (result.failed) process.exitCode = 1
}
