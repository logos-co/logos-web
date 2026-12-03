import { appendFile, readFile } from 'node:fs/promises'
import { publicationInput } from './input.mts'

const required = (key: string): string => {
  const value = process.env[key]
  if (!value) throw new Error(`${key} is required`)
  return value
}

const github = async <T,>(path: string): Promise<T> => {
  const response = await fetch(
    `https://api.github.com/repos/${required('GITHUB_REPOSITORY')}/${path}`,
    {
      headers: {
        Authorization: `Bearer ${required('GITHUB_TOKEN')}`,
        Accept: 'application/vnd.github+json',
      },
      signal: AbortSignal.timeout(15_000),
    }
  )
  if (!response.ok)
    throw new Error(`GitHub request failed (${response.status})`)
  return (await response.json()) as T
}

const input = publicationInput(
  JSON.parse(await readFile(required('GITHUB_EVENT_PATH'), 'utf8'))
)
const live = input.environment === 'production'
const deployBranch = live ? 'deploy-master' : 'deploy-develop'
const baseline = await github<{ object: { sha: string } }>(
  `git/ref/heads/${deployBranch}`
)
await appendFile(
  required('GITHUB_OUTPUT'),
  [
    `source_ref=${live ? 'master' : 'develop'}`,
    `deploy_branch=${deployBranch}`,
    `deploy_baseline=${baseline.object.sha}`,
    `site_url=https://${live ? 'logos.co' : 'dev.logos.co'}`,
    `api_mode=${live ? 'production' : 'staging'}`,
    `api_url=${live ? 'https://logos-web-api.vercel.app' : 'https://logos-web-api-git-develop-status-im-web.vercel.app'}`,
  ].join('\n') + '\n'
)
